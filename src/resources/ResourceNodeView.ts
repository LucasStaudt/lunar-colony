import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
} from 'three';
import { palette } from '../rendering/palette.ts';
import { dashedRingTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
import type { ResourceNode } from './resourceNodes.ts';

interface NodeVisual {
  readonly root: Group;
  readonly model: Group;
  readonly ring: Mesh;
  /** Sample stake the astronaut leaves in a mined regolith deposit. */
  readonly stake: Group | null;
  stakeTime: number;
  /** Pickup animation time (s); < 0 when idle. */
  popTime: number;
  hideAfterPop: boolean;
}

const POP_DURATION = 0.35;
const STAKE_DURATION = 0.55;

/**
 * Visuals for every collectible. A painted dashed mustard ring on the ground
 * is the shared language for "can be collected" (shape cue, not only colour —
 * ART_BIBLE §4); the focused node's ring turns orange and grows.
 * Reads state through method calls; never decides gameplay.
 */
export class ResourceNodeView {
  readonly root = new Group();
  private readonly visuals = new Map<string, NodeVisual>();
  private focusedId: string | null = null;
  private ringRotation = 0;

  private readonly ringGeometry = new PlaneGeometry(2.1, 2.1);
  private readonly ringTexture = dashedRingTexture();
  private readonly ringIdle = new MeshBasicMaterial({ color: palette.mustard, map: this.ringTexture, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly ringFocus = new MeshBasicMaterial({ color: palette.orange, map: this.ringTexture, transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  // Scrap
  private readonly plateGeometry = new BoxGeometry(0.9, 0.06, 0.6);
  private readonly pipeGeometry = new CylinderGeometry(0.07, 0.07, 0.8, 8);
  private readonly hullMaterial = toon(palette.cream);
  private readonly stripeMaterial = toon(palette.orange);
  private readonly pipeMaterial = toon(palette.metal);

  // Regolith
  private readonly crystalGeometry = new OctahedronGeometry(0.3, 0);
  private readonly moundGeometry = new CylinderGeometry(0.55, 0.75, 0.18, 7);
  // Dense mineral nodules: cream-grey with a petrol cast, darker than the dust around them.
  private readonly crystalMaterial = toon(0xbfc4bb);
  private readonly moundMaterial = toon(palette.regolithShadow);

  // Loose soil round the stake, the colour of the ground: a dark slab read as a hole.
  private readonly spoilGeometry = new ConeGeometry(0.34, 0.13, 14);
  private readonly spoilMaterial = toon(palette.regolithMid);

  // Sample stake: thin rod, blank tag, small teal lamp.
  private readonly stakeGeometry = new CylinderGeometry(0.02, 0.026, 0.9, 6);
  private readonly tagGeometry = new BoxGeometry(0.17, 0.12, 0.012);
  private readonly stakeLampGeometry = new OctahedronGeometry(0.05, 0);
  private readonly stakeLamp = new MeshBasicMaterial({ color: 0x6fe3cf });

  constructor(nodes: readonly ResourceNode[]) {
    this.root.name = 'resource-nodes';
    for (const node of nodes) this.createVisual(node);
  }

  setFocused(id: string | null): void {
    if (id !== null && !this.visuals.has(id)) id = null; // not a collectible: no ring to highlight
    if (id === this.focusedId) return;
    if (this.focusedId) {
      const old = this.ringOf(this.focusedId);
      old.material = this.ringIdle;
      old.scale.setScalar(1);
    }
    if (id) {
      const ring = this.ringOf(id);
      ring.material = this.ringFocus;
      ring.scale.setScalar(1.15);
    }
    this.focusedId = id;
  }

  /** Hides a node immediately (e.g. already depleted when loading). */
  hide(id: string): void {
    const v = this.visuals.get(id);
    if (v) this.empty(v, true);
  }

  /** Plays the pickup "pop"; hides the node afterwards if it is now empty. */
  playPickup(id: string, depleted: boolean): void {
    const v = this.visuals.get(id);
    if (!v) return;
    v.popTime = 0;
    v.hideAfterPop = depleted;
  }

  update(dt: number, elapsed: number): void {
    this.ringIdle.opacity = 0.55 + (Math.sin(elapsed * 2.4) * 0.5 + 0.5) * 0.3;
    this.ringRotation = elapsed * 0.25;
    for (const v of this.visuals.values()) v.ring.rotation.z = this.ringRotation;

    for (const v of this.visuals.values()) {
      if (v.stakeTime >= 0) this.driveStake(v, dt);
      if (v.popTime < 0) continue;
      v.popTime += dt;
      const t = Math.min(v.popTime / POP_DURATION, 1);
      if (v.hideAfterPop) {
        v.model.scale.setScalar(Math.max(0, 1 + Math.sin(t * Math.PI) * 0.35 - t));
        v.model.position.y = t * 0.6;
      } else {
        v.model.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.2);
      }
      if (t >= 1) {
        v.popTime = -1;
        v.model.position.y = 0;
        v.model.scale.setScalar(1);
        if (v.hideAfterPop) this.empty(v, false);
      }
    }
  }

  /** The deposit is gone. Regolith keeps the stake, so every one out there was put by the player. */
  private empty(v: NodeVisual, instant: boolean): void {
    v.ring.visible = v.model.visible = false;
    if (!v.stake) {
      v.root.visible = false;
      return;
    }
    v.stake.visible = true;
    v.stakeTime = instant ? STAKE_DURATION : 0;
    this.driveStake(v, 0);
  }

  private driveStake(v: NodeVisual, dt: number): void {
    v.stakeTime += dt;
    const t = Math.min(1, v.stakeTime / STAKE_DURATION);
    v.stake!.position.y = 0.55 * (1 - t) ** 2 * (1 - 0.35 * Math.sin(t * Math.PI * 3));
    if (t >= 1) v.stakeTime = -1;
  }

  dispose(): void {
    // Geometries/materials are disposed by the scene-wide disposeObject3D;
    // the unused focus material may never be attached, so dispose it here.
    this.ringFocus.dispose();
    this.ringIdle.dispose();
    this.ringTexture.dispose();
  }

  private ringOf(id: string): Mesh {
    const v = this.visuals.get(id);
    if (!v) throw new Error(`Unknown resource node ${id}`);
    return v.ring;
  }

  private createVisual(node: ResourceNode): void {
    const root = new Group();
    root.name = node.id;
    root.position.set(node.x, node.y, node.z);
    root.rotation.y = node.yaw;

    const ring = new Mesh(this.ringGeometry, this.ringIdle);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    root.add(ring);

    const model = node.kind === 'resource-scrap' ? this.scrapModel() : this.regolithModel();
    mergeStaticMeshes(model); // US-03: one draw per node, not one per plate and pipe
    root.add(model);
    const stake = node.kind === 'resource-regolith' ? this.stakeModel() : null;
    if (stake) root.add(stake);
    this.root.add(root);
    this.visuals.set(node.id, { root, model, ring, stake, stakeTime: -1, popTime: -1, hideAfterPop: false });
  }

  private stakeModel(): Group {
    const g = new Group();
    this.mesh(this.spoilGeometry, this.spoilMaterial, g).position.y = 0.04;
    this.mesh(this.stakeGeometry, this.pipeMaterial, g).position.y = 0.42;
    this.mesh(this.tagGeometry, this.hullMaterial, g).position.set(0.1, 0.66, 0);
    this.mesh(this.stakeLampGeometry, this.stakeLamp, g).position.y = 0.9;
    g.rotation.z = 0.06;
    mergeStaticMeshes(g);
    g.visible = false;
    return g;
  }

  private scrapModel(): Group {
    const g = new Group();
    const a = this.mesh(this.plateGeometry, this.hullMaterial, g);
    a.position.set(0, 0.12, 0);
    a.rotation.set(0.15, 0, 0.35);
    const b = this.mesh(this.plateGeometry, this.hullMaterial, g);
    b.position.set(0.25, 0.08, 0.2);
    b.rotation.set(-0.2, 0.9, -0.15);
    b.scale.set(0.7, 1, 0.8);
    const stripe = this.mesh(this.plateGeometry, this.stripeMaterial, g);
    stripe.position.set(-0.05, 0.17, -0.05);
    stripe.rotation.set(0.15, 0, 0.35);
    stripe.scale.set(0.9, 1.2, 0.25);
    const pipe = this.mesh(this.pipeGeometry, this.pipeMaterial, g);
    pipe.position.set(-0.3, 0.1, 0.25);
    pipe.rotation.set(Math.PI / 2, 0.6, 0.1);
    return g;
  }

  private regolithModel(): Group {
    const g = new Group();
    this.mesh(this.moundGeometry, this.moundMaterial, g).position.y = 0.05;
    const crystals: readonly [number, number, number, number][] = [
      [0, 0.32, 0, 1.2],
      [0.3, 0.22, 0.12, 0.8],
      [-0.25, 0.2, 0.18, 0.75],
      [0.05, 0.18, -0.3, 0.7],
    ];
    for (const [x, y, z, s] of crystals) {
      const c = this.mesh(this.crystalGeometry, this.crystalMaterial, g);
      c.position.set(x, y, z);
      c.scale.set(s, s * 1.3, s);
      c.rotation.set(x * 2, z * 3, x - z);
    }
    return g;
  }

  private mesh(geometry: BoxGeometry | ConeGeometry | CylinderGeometry | OctahedronGeometry, material: Material, parent: Group): Mesh {
    const m = new Mesh(geometry, material);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
}
