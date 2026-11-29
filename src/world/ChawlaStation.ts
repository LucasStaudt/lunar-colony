import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, type Sprite } from 'three';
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
  return { x: cell.x, y: terrainHeight(cell.x, cell.z), z: cell.z };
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

    // Beacon stub on the roof: the "signal" Yuri followed, still blinking.
    const stub = new Mesh(new CylinderGeometry(0.06, 0.08, 1.2, 6), metal);
    stub.position.set(1.4, l.height + 0.6, -1);
    this.root.add(stub);
    this.beacon = createGlow(palette.mustard, 1.6);
    this.beacon.position.set(1.4, l.height + 1.3, -1);
    this.root.add(this.beacon);

    // Power cells: small glowing canisters.
    for (const cell of worldData.chawla.cells) {
      const g = new Group();
      const can = new Mesh(new CylinderGeometry(0.16, 0.16, 0.5, 10), toon(palette.metal));
      can.position.y = 0.25;
      g.add(can);
      const core = new Mesh(new OctahedronGeometry(0.14, 0), new MeshBasicMaterial({ color: palette.mustard }));
      core.position.y = 0.62;
      g.add(core);
      const glow = createGlow(palette.mustard, 1.3);
      glow.position.y = 0.5;
      g.add(glow);
      const p = cellPosition(cell);
      g.position.set(p.x, p.y, p.z);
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
    for (const g of this.cells.values()) {
      if (!g.visible) continue;
      g.rotation.y = elapsed * 1.2;
      g.position.y += Math.sin(elapsed * 2) * 0.0015;
    }
    if (this.opening && this.doorT < 1) this.doorT = Math.min(1, this.doorT + dt / 1.6);
    // Slides sideways into the wall.
    const k = this.doorT * this.doorT * (3 - 2 * this.doorT);
    this.door.position.x = -k * 1.3;
  }
}
