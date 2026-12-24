import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Sprite } from 'three';
import { palette } from '../rendering/palette.ts';
import { buildPadTexture, dashedRingTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
import { type BuildingDefinition, buildingDefinitions, type BuildingId } from './buildingDefinitions.ts';
import type { PlacedBuilding } from './ColonyState.ts';
import { worldData } from '../world/worldData.ts';
import { buildingYaw, findPad, PAD_SIZE, PAD_THICKNESS, padSlabCenterY, padTopY } from './placement.ts';
import { createPrefab, type Prefab } from './prefabs.ts';
import { createReinforcement } from './reinforcements.ts';

const RISE_DURATION = 1.6;

interface Rising {
  readonly prefab: Prefab;
  readonly height: number;
  readonly targetY: number;
  t: number;
  readonly onDone: () => void;
}

/**
 * Visuals for build pads, the ghost preview and placed buildings.
 * Purely presentational: validity and costs are decided by buildCommands.
 */
export class BuildSiteView {
  readonly root = new Group();
  private readonly placed: Prefab[] = [];
  private readonly slabs: { id: string; slab: Mesh; y: number; t: number }[] = [];
  private readonly rising: Rising[] = [];
  private readonly byKind = new Map<BuildingId, Prefab>();
  private readonly bolting: { part: Group; t: number }[] = [];
  private ghost: { root: Group; padId: string; definitionId: string; rotation: number } | null = null;
  private readonly ghostValid = new MeshBasicMaterial({ color: palette.mustard, transparent: true, opacity: 0.45, depthWrite: false });
  private readonly ghostInvalid = new MeshBasicMaterial({ color: palette.inkSoft, transparent: true, opacity: 0.35, depthWrite: false });
  private readonly ringTexture = dashedRingTexture();
  private readonly footprintValid = new MeshBasicMaterial({ color: palette.mustard, map: this.ringTexture, transparent: true, depthWrite: false });
  private readonly footprintInvalid = new MeshBasicMaterial({ color: palette.orange, map: this.ringTexture, transparent: true, depthWrite: false });
  private ghostValidity = true;

  constructor() {
    this.root.name = 'build-sites';
    const side = toon(palette.regolithShadow);
    worldData.buildPads.forEach((pad, i) => {
      const top = toon(0xffffff, { map: buildPadTexture(i + 1) });
      // Two draws per pad: the slab, and its painted top just above it.
      const slab = new Mesh(new BoxGeometry(PAD_SIZE, PAD_THICKNESS, PAD_SIZE), side);
      slab.position.set(pad.x, padSlabCenterY(pad), pad.z);
      slab.rotation.y = pad.yaw;
      slab.receiveShadow = true;
      slab.name = pad.id;
      slab.visible = false;
      this.slabs.push({ id: pad.id, slab, y: slab.position.y, t: 0 });
      const face = new Mesh(new PlaneGeometry(PAD_SIZE, PAD_SIZE), top);
      face.rotation.x = -Math.PI / 2;
      face.position.y = PAD_THICKNESS / 2 + 0.004;
      face.receiveShadow = true;
      slab.add(face);
      this.root.add(slab);
    });
  }

  /** A slab nobody needs yet is not there; when its building comes up it settles into the dust. */
  showPads(wanted: (id: string) => boolean, dt: number): void {
    for (const s of this.slabs) {
      const on = wanted(s.id);
      s.slab.visible = on;
      s.t = on ? Math.min(1, s.t + dt / 0.9) : 0;
      s.slab.position.y = s.y - 0.14 * (1 - s.t) ** 2;
    }
  }

  /** Shows (or updates) the translucent preview on a pad. Cheap to call every frame. */
  showGhost(padId: string, def: BuildingDefinition, rotation: 0 | 1 | 2 | 3, valid: boolean): void {
    const pad = findPad(padId);
    if (!pad) return;
    if (!this.ghost || this.ghost.padId !== padId || this.ghost.definitionId !== def.id) {
      this.hideGhost();
      const root = new Group();
      const prefab = createPrefab(def.prefab);
      prefab.root.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.castShadow = false;
          obj.material = this.ghostValid;
        }
        if (obj instanceof Sprite) obj.visible = false;
      });
      root.add(prefab.root);
      const ring = new Mesh(new PlaneGeometry(def.footprintRadius * 2.4, def.footprintRadius * 2.4), this.footprintValid);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      ring.name = 'footprint';
      root.add(ring);
      root.position.set(pad.x, padTopY(pad), pad.z);
      this.root.add(root);
      this.ghost = { root, padId, definitionId: def.id, rotation: -1 };
      this.ghostValidity = !valid; // force material refresh below
    }
    if (this.ghost.rotation !== rotation) {
      this.ghost.root.rotation.y = buildingYaw(pad, rotation);
      this.ghost.rotation = rotation;
    }
    if (this.ghostValidity !== valid) {
      this.ghostValidity = valid;
      this.ghost.root.traverse((obj) => {
        if (!(obj instanceof Mesh)) return;
        obj.material = obj.name === 'footprint' ? (valid ? this.footprintValid : this.footprintInvalid) : valid ? this.ghostValid : this.ghostInvalid;
      });
    }
  }

  hideGhost(): void {
    if (!this.ghost) return;
    this.root.remove(this.ghost.root);
    this.ghost = null;
  }

  /** Spawns a building. With `animate`, it rises out of the ground, then calls `onDone`. */
  place(building: PlacedBuilding, animate: boolean, onDone: () => void = () => undefined): void {
    const pad = findPad(building.padId);
    if (!pad) return;
    const def = buildingDefinitions[building.definitionId];
    const prefab = createPrefab(def.prefab);
    prefab.root.position.set(pad.x, padTopY(pad), pad.z);
    prefab.root.rotation.y = buildingYaw(pad, building.rotation);
    prefab.root.name = building.id;
    this.root.add(prefab.root);
    this.placed.push(prefab);
    this.byKind.set(building.definitionId, prefab);
    if (animate) {
      const targetY = prefab.root.position.y;
      prefab.root.position.y = targetY - def.height;
      this.rising.push({ prefab, height: def.height, targetY, t: 0, onDone });
    } else {
      onDone();
    }
  }

  /** Adds the iron piece of a reinforced building. */
  reinforce(id: BuildingId, animate: boolean): void {
    const prefab = this.byKind.get(id);
    if (!prefab || prefab.root.getObjectByName('reinforcement')) return;
    const part = createReinforcement(buildingDefinitions[id].prefab);
    part.name = 'reinforcement';
    prefab.root.add(part);
    if (animate) this.bolting.push({ part, t: 0 });
  }

  update(dt: number, elapsed: number): void {
    for (let i = this.bolting.length - 1; i >= 0; i--) {
      const b = this.bolting[i]!;
      b.t = Math.min(1, b.t + dt / 0.55);
      b.part.scale.setScalar(Math.max(0.01, 1 - (1 - b.t) ** 3 + 0.12 * Math.sin(b.t * Math.PI)));
      if (b.t >= 1) {
        b.part.scale.setScalar(1);
        this.bolting.splice(i, 1);
      }
    }
    for (const p of this.placed) p.update(elapsed);
    if (this.ghost) {
      // Gentle pulse so the preview reads as "not built yet".
      const pulse = 0.35 + Math.sin(elapsed * 4) * 0.1;
      this.ghostValid.opacity = pulse + 0.1;
      this.ghostInvalid.opacity = pulse;
    }
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const r = this.rising[i]!;
      r.t = Math.min(1, r.t + dt / RISE_DURATION);
      // Ease-out with a small overshoot: a heavy module settling into place.
      const eased = 1 - Math.pow(1 - r.t, 3);
      const overshoot = Math.sin(r.t * Math.PI) * 0.05 * r.height;
      r.prefab.root.position.y = r.targetY - r.height * (1 - eased) + overshoot * (r.t > 0.6 ? 1 : 0) * (1 - r.t) * 2.5;
      if (r.t >= 1) {
        this.rising.splice(i, 1);
        r.onDone();
      }
    }
  }

  dispose(): void {
    for (const m of [this.ghostValid, this.ghostInvalid, this.footprintValid, this.footprintInvalid]) m.dispose();
    this.ringTexture.dispose();
  }
}
