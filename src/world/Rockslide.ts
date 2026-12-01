import { DodecahedronGeometry, Group, Mesh } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { type MovingSphereCollider, moveSphereCollider, movingSphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

interface Boulder {
  readonly mesh: Mesh;
  readonly collider: MovingSphereCollider;
  readonly radius: number;
  readonly home: { x: number; y: number; z: number };
  /** Where it ends up after the slide clears (down the outer ramp). */
  readonly rest: { x: number; z: number };
}

/**
 * The rockslide plugging the Komarov Pass (M10): boulders wedged in the
 * notch, wall to wall, just outside the crater bounds (no way round). Takes a few hits from the upgraded Pulsador, then rolls out down the
 * far side. Visual + colliders; the rules live in Frontier.
 */
export class Rockslide {
  readonly root = new Group();
  readonly boulders: Boulder[] = [];
  /** Centre of the plug, for hit tests and the objective marker. */
  readonly center: { x: number; y: number; z: number };
  private wobble = 0;
  private roll = -1;

  constructor() {
    const p = worldData.pass;
    const cx = p.dirX * p.slideAt;
    const cz = p.dirZ * p.slideAt;
    this.center = { x: cx, y: terrainHeight(cx, cz) + 1.6, z: cz };
    // Across the pass (perpendicular to its direction).
    const sx = p.dirZ;
    const sz = -p.dirX;
    // Wall to wall across the groove (it starts rising past ±7 m).
    const parts = [
      { side: 0, ahead: 0, radius: 2.3 },
      { side: -2.9, ahead: 0.8, radius: 1.6 },
      { side: 2.8, ahead: -0.6, radius: 1.7 },
      { side: 0.8, ahead: 1.9, radius: 1.0 },
      { side: -5.6, ahead: -0.3, radius: 1.5 },
      { side: 5.7, ahead: 0.4, radius: 1.45 },
      { side: -8.3, ahead: 0.3, radius: 1.25 },
      { side: 8.3, ahead: -0.2, radius: 1.2 },
      { side: -1.6, ahead: -1.4, radius: 0.9 },
    ];
    const material = toon(palette.rock);
    parts.forEach((part, i) => {
      const x = cx + sx * part.side + p.dirX * part.ahead;
      const z = cz + sz * part.side + p.dirZ * part.ahead;
      const y = terrainHeight(x, z) + part.radius * 0.55;
      const mesh = new Mesh(new DodecahedronGeometry(part.radius, 0), material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      const out = 16 + (i % 4) * 4 + Math.floor(i / 4) * 3;
      this.boulders.push({
        mesh,
        collider: (() => {
          const c = movingSphereCollider(`pass-slide-${i}`, part.radius * 0.92);
          moveSphereCollider(c, x, y, z);
          return c;
        })(),
        radius: part.radius,
        home: { x, y, z },
        rest: { x: x + p.dirX * out + sx * part.side * 0.6, z: z + p.dirZ * out + sz * part.side * 0.6 },
      });
    });
  }

  get colliders(): MovingSphereCollider[] {
    return this.boulders.map((b) => b.collider);
  }

  /** A hit that is not enough: the plug shudders. */
  shake(strength: number): void {
    this.wobble = Math.max(this.wobble, strength);
  }

  /** Starts the boulders rolling out; their colliders leave until they settle. */
  clear(instant = false): void {
    for (const b of this.boulders) moveSphereCollider(b.collider, b.home.x, -1000, b.home.z);
    this.roll = instant ? 1 : 0;
    if (instant) this.place(1);
  }

  get rolling(): boolean {
    return this.roll >= 0 && this.roll < 1;
  }

  update(dt: number, elapsed: number): void {
    if (this.roll >= 0 && this.roll < 1) {
      this.roll = Math.min(1, this.roll + dt / 2.4);
      this.place(this.roll);
      return;
    }
    if (this.roll >= 0) return;
    this.wobble = Math.max(0, this.wobble - dt * 1.8);
    for (const [i, b] of this.boulders.entries()) {
      const w = this.wobble * Math.sin(elapsed * 40 + i) * 0.06;
      b.mesh.position.set(b.home.x + w, b.home.y + Math.abs(w) * 0.5, b.home.z - w);
    }
  }

  /** k: 0 at home → 1 at rest, rolling (eased, with small bounces). */
  private place(k: number): void {
    for (const [i, b] of this.boulders.entries()) {
      const local = Math.min(1, Math.max(0, k * 1.25 - i * 0.08));
      const e = 1 - (1 - local) ** 3;
      const x = b.home.x + (b.rest.x - b.home.x) * e;
      const z = b.home.z + (b.rest.z - b.home.z) * e;
      const bounce = Math.abs(Math.sin(local * Math.PI * 3)) * (1 - local) * 0.8;
      b.mesh.position.set(x, terrainHeight(x, z) + b.radius * 0.55 + bounce, z);
      // Rolls forward: rotation about the axis across the pass.
      const distance = Math.hypot(x - b.home.x, z - b.home.z);
      b.mesh.rotation.set(i * 1.3 + distance / b.radius, i * 2.1, i * 0.7);
      // Settled: solid again where it came to rest (the pass is wide enough to go round).
      if (k >= 1) {
        moveSphereCollider(b.collider, x, b.mesh.position.y, z);
      }
    }
  }
}
