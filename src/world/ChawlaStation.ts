import { AdditiveBlending, BoxGeometry, BufferAttribute, CylinderGeometry, Group, Mesh, MeshBasicMaterial, type MeshToonMaterial, type Sprite } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { type CapsuleCollider, type ColumnCollider, capsuleCollider, sphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/** Layout shared by visuals, colliders and the expedition rules. */
export interface ChawlaLayout {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Door faces the base (atan2 yaw). */
  readonly facing: number;
  readonly radius: number;
  readonly height: number;
  /** Ground point in front of the door (interaction / where the crew steps out). */
  readonly doorX: number;
  readonly doorZ: number;
}

export function chawlaLayout(): ChawlaLayout {
  const c = worldData.chawla;
  const b = worldData.base;
  const facing = Math.atan2(b.x - c.x, b.z - c.z);
  const y = terrainHeight(c.x, c.z);
  return {
    x: c.x,
    y,
    z: c.z,
    facing,
    radius: c.radius,
    height: c.height,
    doorX: c.x + Math.sin(facing) * (c.radius + 1.2),
    doorZ: c.z + Math.cos(facing) * (c.radius + 1.2),
  };
}

/** Where a power cell sits (roof cells on the module's flat top). */
export function cellPosition(cell: (typeof worldData.chawla.cells)[number]): { x: number; y: number; z: number } {
  const l = chawlaLayout();
  if ('onRoof' in cell && cell.onRoof) return { x: cell.x, y: l.y + l.height, z: cell.z };
  let y = terrainHeight(cell.x, cell.z);
  for (const [dx, dz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const) y = Math.min(y, terrainHeight(cell.x + dx, cell.z + dz));
  return { x: cell.x, y, z: cell.z };
}

/** A fixed turn per cell, from its id (same every game). */
function hashAngle(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return (h / 997) * Math.PI * 2;
}

/** Open tube for the light beam, bright at the bottom and fading to nothing at the top. */
function beamCylinder(): CylinderGeometry {
  const geometry = new CylinderGeometry(0.12, 0.22, 3.2, 8, 4, true);
  const pos = geometry.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 1 - (pos.getY(i) + 1.6) / 3.2; // 1 at the bottom, 0 at the top
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = k * k;
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Chawla survey station (M11): a squat round module with a flat roof you can
 * climb onto (it is a column collider), a door that slides open once the
 * power is back, a toppled antenna, a stubby beacon still blinking on battery,
 * and the three loose power cells. Visual + colliders; rules in Expedition.
 */
export class ChawlaStation {
  readonly root = new Group();
  readonly layout = chawlaLayout();
  private readonly door: Mesh;
  private readonly windows: MeshToonMaterial;
  private readonly beacon: Sprite;
  private readonly beamMaterial = new MeshBasicMaterial({ color: palette.mustard, vertexColors: true, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false });
  private readonly cells = new Map<string, Group>();
  private doorT = 0;
  private opening = false;
  private powered = false;

  constructor() {
    const l = this.layout;
    this.root.name = 'chawla-station';
    this.root.position.set(l.x, l.y, l.z);
    this.root.rotation.y = l.facing;
    const hull = toon(palette.cream);
    const band = toon(palette.mustard);
    const metal = toon(palette.metal);
    this.windows = toon(palette.inkSoft, { emissive: palette.mustard, emissiveIntensity: 0 });

    // Module: a short cylinder on a ring footing, mustard band, flat roof rim.
    const body = new Mesh(new CylinderGeometry(l.radius, l.radius * 1.04, l.height, 28), hull);
    body.position.y = l.height / 2;
    body.castShadow = body.receiveShadow = true;
    this.root.add(body);
    const stripe = new Mesh(new CylinderGeometry(l.radius * 1.01, l.radius * 1.01, 0.35, 28, 1, true), band);
    stripe.position.y = l.height * 0.62;
    this.root.add(stripe);
    const rim = new Mesh(new CylinderGeometry(l.radius * 1.03, l.radius * 1.03, 0.18, 28), metal);
    rim.position.y = l.height;
    this.root.add(rim);
    // Portholes all round (dark until the power comes back).
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const holder = new Group();
      holder.rotation.y = a;
      const w = new Mesh(new CylinderGeometry(0.28, 0.28, 0.12, 12), this.windows);
      w.rotation.x = Math.PI / 2;
      w.position.set(0, l.height * 0.42, l.radius);
      holder.add(w);
      this.root.add(holder);
    }
    // Door: frame + sliding panel on the side facing the base (+Z local).
    const frame = new Mesh(new BoxGeometry(1.6, 2.3, 0.3), metal);
    frame.position.set(0, 1.15, l.radius - 0.05);
    this.root.add(frame);
    this.door = new Mesh(new BoxGeometry(1.2, 2.0, 0.2), toon(palette.orange));
    this.door.position.set(0, 1.05, l.radius + 0.08);
    this.root.add(this.door);
    // Keypad next to the door.
    const pad = new Mesh(new BoxGeometry(0.3, 0.4, 0.12), metal);
    pad.position.set(1.05, 1.2, l.radius + 0.05);
    this.root.add(pad);

    // Toppled antenna lying across the ground beside the module.
    const mast = new Mesh(new CylinderGeometry(0.09, 0.13, 7, 8), metal);
    mast.rotation.z = Math.PI / 2;
    mast.rotation.y = 0.6;
    mast.position.set(-l.radius - 3, 0.2, -1.5);
    this.root.add(mast);
    const dish = new Mesh(new CylinderGeometry(0.9, 0.2, 0.3, 16), hull);
    dish.rotation.z = 1.2;
    dish.position.set(-l.radius - 6, 0.5, -3.2);
    this.root.add(dish);

    // Beacon stub on the roof: the "signal" Guga followed, still blinking.
    const stub = new Mesh(new CylinderGeometry(0.06, 0.08, 1.2, 6), metal);
    stub.position.set(1.4, l.height + 0.6, -1);
    this.root.add(stub);
    this.beacon = createGlow(palette.mustard, 1.6);
    this.beacon.position.set(1.4, l.height + 1.3, -1);
    this.root.add(this.beacon);

    // Power cells (playtest 13/12: "não sei direito o que é isso"): a fat
    // battery lying where it landed, half in the dust: metal caps, a glowing
    // charge window with three bars, a dust mound and a pale beam straight
    // up, so it reads as "a thing to pick up" from far away and is clearly
    // on the ground.
    const capMaterial = toon(palette.metal);
    const bodyMaterial = toon(palette.cream);
    const charge = new MeshBasicMaterial({ color: palette.mustard });
    const mound = toon(palette.regolithMid);
    const beamGeometry = beamCylinder();
    for (const cell of worldData.chawla.cells) {
      const g = new Group();
      const onRoof = 'onRoof' in cell && cell.onRoof;
      const battery = new Group();
      const body = new Mesh(new CylinderGeometry(0.2, 0.2, 0.62, 12), bodyMaterial);
      battery.add(body);
      for (const end of [-1, 1]) {
        const cap = new Mesh(new CylinderGeometry(0.21, 0.21, 0.08, 12), capMaterial);
        cap.position.y = end * 0.33;
        battery.add(cap);
      }
      const terminal = new Mesh(new CylinderGeometry(0.07, 0.07, 0.08, 8), capMaterial);
      terminal.position.y = 0.4;
      battery.add(terminal);
      // Charge window: three glowing bars on the side facing up.
      for (let b = 0; b < 3; b++) {
        const bar = new Mesh(new BoxGeometry(0.08, 0.1, 0.05), charge);
        bar.position.set(0, -0.14 + b * 0.14, 0.19);
        battery.add(bar);
      }
      for (const part of battery.children as Mesh[]) part.castShadow = true;
      mergeStaticMeshes(battery); // US-03: one or two draws per battery
      // Lying on its side, nose a little down into the dust.
      battery.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - 0.18);
      battery.position.y = onRoof ? 0.21 : 0.13;
      g.add(battery);
      if (!onRoof) {
        const heap = new Mesh(new CylinderGeometry(0.32, 0.55, 0.12, 9), mound);
        heap.position.set(0.28, 0.03, 0);
        heap.receiveShadow = true;
        g.add(heap);
      }
      const beam = new Mesh(beamGeometry, this.beamMaterial);
      beam.position.y = 1.6;
      beam.userData.noMerge = true;
      g.add(beam);
      const glow = createGlow(palette.mustard, 0.9);
      glow.position.y = 0.35;
      g.add(glow);
      const p = cellPosition(cell);
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = hashAngle(cell.id);
      this.cells.set(cell.id, g);
    }
  }

  /** Cells live in world space (not rotated with the module). */
  get cellsRoot(): Group[] {
    return [...this.cells.values()];
  }

  takeCell(id: string): void {
    const g = this.cells.get(id);
    if (g) g.visible = false;
  }

  /** Power back: windows light, door slides open (or snaps open when loading). */
  powerUp(instant = false): void {
    this.powered = true;
    this.windows.emissiveIntensity = 1.2;
    this.opening = true;
    if (instant) this.doorT = 1;
  }

  /** Solid module (flat roof you can stand on) + the fallen antenna. */
  colliders(): { columns: ColumnCollider[]; capsules: CapsuleCollider[] } {
    const l = this.layout;
    const toWorld = (lx: number, lz: number): { x: number; z: number } => ({
      x: l.x + lx * Math.cos(l.facing) + lz * Math.sin(l.facing),
      z: l.z - lx * Math.sin(l.facing) + lz * Math.cos(l.facing),
    });
    const a = toWorld(-l.radius - 0.5, -1.5 + 2.0);
    const b = toWorld(-l.radius - 5.5, -1.5 - 2.0);
    const dish = toWorld(-l.radius - 6, -3.2);
    return {
      columns: [{ id: 'chawla-module', x: l.x, z: l.z, radius: l.radius * 1.03, top: l.y + l.height }],
      capsules: [
        capsuleCollider('chawla-mast', { x: a.x, y: terrainHeight(a.x, a.z) + 0.2, z: a.z }, { x: b.x, y: terrainHeight(b.x, b.z) + 0.2, z: b.z }, 0.2),
        sphereCollider('chawla-dish', { x: dish.x, y: terrainHeight(dish.x, dish.z) + 0.5, z: dish.z }, 0.8),
      ],
    };
  }

  update(dt: number, elapsed: number): void {
    const blink = Math.sin(elapsed * (this.powered ? 3 : 1.6)) > 0.3;
    this.beacon.material.opacity = blink ? 1 : 0.15;
    // Playtest 13/12: the cells used to bob by adding to their height every
    // frame; with the game paused that never stopped and they floated off.
    // Now only the beam breathes; the cells stay put.
    this.beamMaterial.opacity = 0.28 + Math.sin(elapsed * 2.2) * 0.1;
    if (this.opening && this.doorT < 1) this.doorT = Math.min(1, this.doorT + dt / 1.6);
    // Slides sideways into the wall.
    const k = this.doorT * this.doorT * (3 - 2 * this.doorT);
    this.door.position.x = -k * 1.3;
  }
}
