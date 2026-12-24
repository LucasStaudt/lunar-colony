import type { Strike, Support } from '../progression/komarov.ts';
import { CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, TubeGeometry, Vector3 } from 'three';
import { type MovingSphereCollider, moveSphereCollider, movingSphereCollider } from './collision.ts';
import { mapGeometry, mapMaterial } from './models/mapModel.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

const shapes = ['rock-2', 'rock-4', 'rock-1', 'rock-5'] as const;

interface Boulder {
  readonly mesh: Mesh;
  readonly collider: MovingSphereCollider;
  readonly radius: number;
  readonly home: { x: number; y: number; z: number };
  /** Where it ends up after the slide clears (down the outer ramp). */
  readonly rest: { x: number; z: number };
  /** How far the hits so far have shoved it toward `rest`. */
  readonly shift: { x: number; z: number };
  /** And how much it has tipped. */
  tilt: number;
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
  private readonly seams = new Map<Strike, Mesh>();
  private readonly charge = new MeshBasicMaterial({ color: 0x68ffdf });
  private readonly released = new Map<Boulder, number>();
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
    parts.forEach((part, i) => {
      const x = cx + sx * part.side + p.dirX * part.ahead;
      const z = cz + sz * part.side + p.dirZ * part.ahead;
      const y = terrainHeight(x, z) + part.radius * 0.55;
      const mesh = new Mesh(mapGeometry(shapes[i % shapes.length]!), mapMaterial());
      mesh.scale.setScalar(part.radius);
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
        shift: { x: 0, z: 0 },
        tilt: 0,
      });
    });
  }

  get colliders(): MovingSphereCollider[] {
    return this.boulders.map(b => b.collider);
  }

  rock(id: Strike): Boulder {
    return this.boulders[id === 'core' ? 0 : id === 'komarov-west' ? 5 : 4]!;
  }

  // Bolt-shaped veins sit across the front faces, readable even at night.
  highlight(targets: readonly Strike[], elapsed: number): void {
    for (const [id, seam] of this.seams) seam.visible = targets.includes(id);
    for (const id of targets) {
      const rock = this.rock(id);
      let seam = this.seams.get(id);
      if (!seam) {
        const { dirX, dirZ } = worldData.pass;
        const path = [[-.31,.58],[.03,.22],[-.12,.04],[.19,-.21],[.06,-.42]];
        const points = path.map(([u,v]) => {
          const depth = Math.sqrt(1 - u! ** 2 - v! ** 2);
          return new Vector3(dirZ*u! - dirX*depth, v!, -dirX*u! - dirZ*depth).multiplyScalar(rock.radius);
        });
        seam = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 16, .082, 5), this.charge);
        this.root.add(seam);
        this.seams.set(id, seam);
      }
      seam.position.copy(rock.mesh.position);
    }
    if (targets.length) this.charge.color.setRGB(.24 + .16*Math.sin(elapsed*5), 1, .77);
  }

  release(id: Support, instant = false): void {
    const rock = this.rock(id);
    this.released.set(rock, instant ? 1 : 0);
    this.moveSupport(rock, instant ? 1 : 0);
  }

  private moveSupport(rock: Boulder, progress: number): void {
    const { dirX, dirZ } = worldData.pass;
    const distance = 4.6 * (1 - (1-progress)**3);
    rock.shift.x = dirX * distance;
    rock.shift.z = dirZ * distance;
    rock.tilt = distance / rock.radius;
    const x = rock.home.x + rock.shift.x, z = rock.home.z + rock.shift.z;
    const y = terrainHeight(x,z) + rock.radius*.55 + .27*Math.sin(progress*Math.PI);
    rock.mesh.position.set(x,y,z);
    moveSphereCollider(rock.collider,x,y,z);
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
    for (const [rock, progress] of this.released) {
      if (progress >= 1) continue;
      const next = Math.min(1, progress + dt / .72);
      this.released.set(rock, next);
      this.moveSupport(rock, next);
    }
    this.wobble = Math.max(0, this.wobble - dt * 1.8);
    for (const [i, b] of this.boulders.entries()) {
      if (this.released.has(b)) {
        b.mesh.rotation.set(i*1.3+b.tilt, i*2.1, i*.7);
        continue;
      }
      const w = this.wobble * Math.sin(elapsed * 40 + i) * 0.14;
      const x = b.home.x + b.shift.x;
      const z = b.home.z + b.shift.z;
      b.mesh.position.set(x + w, terrainHeight(x, z) + b.radius * 0.55 + Math.abs(w) * 0.5, z - w);
      b.mesh.rotation.set(i * 1.3 + b.tilt, i * 2.1, i * 0.7);
    }
  }

  /** k: 0 at home → 1 at rest, rolling (eased, with small bounces). */
  private place(k: number): void {
    for (const [i, b] of this.boulders.entries()) {
      const local = Math.min(1, Math.max(0, (k - i * 0.055) / (1 - i * 0.055)));
      const e = 1 - (1 - local) ** 3;
      const x = b.home.x + b.shift.x * (1 - e) + (b.rest.x - b.home.x) * e;
      const z = b.home.z + b.shift.z * (1 - e) + (b.rest.z - b.home.z) * e;
      const bounce = Math.abs(Math.sin(local * Math.PI * 3)) * (1 - local) * 0.8;
      b.mesh.position.set(x, terrainHeight(x, z) + b.radius * 0.55 + bounce, z);
      // Rolls forward: rotation about the axis across the pass.
      const distance = Math.hypot(x - b.home.x, z - b.home.z);
      b.mesh.rotation.set(i * 1.3 + b.tilt + distance / b.radius, i * 2.1, i * 0.7);
      // Settled: solid again where it came to rest (the pass is wide enough to go round).
      if (k >= 1) {
        moveSphereCollider(b.collider, x, b.mesh.position.y, z);
      }
    }
  }
}
