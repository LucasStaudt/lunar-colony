import { createRandom } from '../utils/math.ts';
import { type CapsuleCollider, type ColumnCollider, moveSphereCollider, type MovingSphereCollider, movingSphereCollider, overlapsAny, type Point3, resolveSphere } from './collision.ts';

const GRAVITY = 1.62;
const GROUND_BOUNCE = 0.3;
const GROUND_FRICTION = 3.5;
const WALL_BOUNCE = 0.35;
const SLEEP_SPEED = 0.06;

export interface PropDef {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Heavier props fly less; 3+ can't be shoved by walking into them. Default 1. */
  readonly mass?: number;
  /** Seconds of gas under pressure: a hard knock breaks the valve and it flies off. */
  readonly gas?: number;
}

/** One loose prop (crate/drum). Plain data + its moving collider. */
export interface Prop {
  readonly id: string;
  readonly radius: number;
  readonly mass: number;
  readonly position: Point3;
  readonly velocity: Point3;
  /** Visual tumble (radians) around a horizontal axis; set by the sim. */
  spin: number;
  spinAxisX: number;
  spinAxisZ: number;
  asleep: boolean;
  /** Gas left in a pressure tank (seconds), how long it is still venting, and where its nose points. */
  gas: number;
  burn: number;
  heading: number;
  readonly collider: MovingSphereCollider;
}

export interface PushHit {
  readonly prop: Prop;
  readonly strength: number;
}

/** A venting tank: push (m/s²), lift (a little over gravity), top speed and how much the nose wanders (rad/s). */
export const tankConfig = { thrust: 11, lift: 2, maxSpeed: 12, ceiling: 4, wander: 1.9, chainSpeed: 2.2 } as const;

/**
 * Tiny lunar physics for a handful of props: ballistic flight in 1/6 g,
 * bounces, ground friction, collision with the static world, each other and
 * flat columns. Sleeping props cost nothing. No Three.js here.
 */
export class LooseProps {
  readonly props: Prop[];
  private readonly heightAt: (x: number, z: number) => number;
  private readonly staticColliders: readonly CapsuleCollider[];
  private readonly columns: readonly ColumnCollider[];
  /** Props stay inside this radius (grows when the pass opens). */
  boundsRadius: number;
  /** A tank just lost its valve. */
  onVent?: (prop: Prop) => void;

  constructor(
    defs: readonly PropDef[],
    heightAt: (x: number, z: number) => number,
    staticColliders: readonly CapsuleCollider[],
    columns: readonly ColumnCollider[],
    boundsRadius: number,
  ) {
    this.heightAt = heightAt;
    this.staticColliders = staticColliders;
    this.columns = columns;
    this.boundsRadius = boundsRadius;
    const random = createRandom(31);
    this.props = defs.map((d) => {
      const prop: Prop = {
        id: d.id,
        radius: d.radius,
        mass: d.mass ?? 1,
        position: { x: d.x, y: heightAt(d.x, d.z) + d.radius, z: d.z },
        velocity: { x: 0, y: 0, z: 0 },
        spin: random() * Math.PI,
        spinAxisX: 1,
        spinAxisZ: 0,
        asleep: true,
        gas: d.gas ?? 0,
        burn: 0,
        heading: 0,
        collider: movingSphereCollider(d.id, d.radius),
      };
      moveSphereCollider(prop.collider, prop.position.x, prop.position.y, prop.position.z);
      return prop;
    });
  }

  /**
   * Loading a save: put a prop back where it was, at rest. A saved spot that
   * now sits inside or on top of a structure (the layout changed since the
   * save was written, e.g. a crate that used to land on the broken solar
   * panel) is ignored and the prop stays at its spawn point.
   */
  restore(id: string, x: number, y: number, z: number): void {
    const prop = this.props.find((p) => p.id === id);
    if (!prop || ![x, y, z].every(Number.isFinite)) return;
    const ground = this.heightAt(x, z) + prop.radius;
    if (this.blockedColumn(x, z, ground, Math.max(y, ground), prop.radius)) return;
    prop.position.x = x;
    prop.position.y = Math.max(y, ground);
    prop.position.z = z;
    prop.velocity.x = prop.velocity.y = prop.velocity.z = 0;
    prop.asleep = true;
    moveSphereCollider(prop.collider, prop.position.x, prop.position.y, prop.position.z);
  }

  /** True if a sphere anywhere between the ground and `top` at (x, z) would touch a structure. */
  private blockedColumn(x: number, z: number, bottom: number, top: number, r: number): boolean {
    for (let y = bottom; y <= top + 0.001; y += 0.25) if (overlapsAny(x, y, z, r, this.staticColliders)) return true;
    return overlapsAny(x, top, z, r, this.staticColliders);
  }

  /** Colliders to add to the shared obstacle list (same objects, updated in place). */
  colliders(): readonly MovingSphereCollider[] {
    return this.props.map((p) => p.collider);
  }

  /**
   * Pulsador push: a cone from `origin` along the horizontal aim. Returns the
   * props that were hit so the caller can play effects.
   */
  push(origin: Readonly<Point3>, aimX: number, aimZ: number, range: number, coneCos: number, strength: number, lift: number): PushHit[] {
    const hits: PushHit[] = [];
    for (const prop of this.props) {
      const dx = prop.position.x - origin.x;
      const dz = prop.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + prop.radius || dist < 0.001) continue;
      const nx = dx / dist;
      const nz = dz / dist;
      if (nx * aimX + nz * aimZ < coneCos) continue;
      const falloff = 1 - Math.min(dist / range, 1);
      const s = (strength * (0.35 + 0.65 * falloff)) / prop.mass;
      // Half along the aim, half away from the cannon: predictable and readable.
      const dirX = (aimX + nx) * 0.5;
      const dirZ = (aimZ + nz) * 0.5;
      const len = Math.hypot(dirX, dirZ) || 1;
      prop.velocity.x += (dirX / len) * s;
      prop.velocity.z += (dirZ / len) * s;
      prop.velocity.y += (lift * (0.5 + falloff)) / prop.mass;
      prop.asleep = false;
      this.vent(prop, dirX, dirZ);
      hits.push({ prop, strength: s });
    }
    return hits;
  }

  /** Breaks the valve of a full tank: it leaves along (dirX, dirZ). */
  private vent(prop: Prop, dirX: number, dirZ: number): void {
    if (prop.gas <= 0) return;
    prop.burn = prop.gas;
    prop.gas = 0;
    prop.heading = Math.atan2(dirX, dirZ);
    prop.asleep = false;
    this.onVent?.(prop);
  }

  /** Thrust of a venting tank: it wanders, climbs a little and follows its own bounces. */
  private fly(prop: Prop, dt: number): void {
    const c = tankConfig;
    const v = prop.velocity;
    prop.burn = Math.max(0, prop.burn - dt);
    const speed = Math.hypot(v.x, v.z);
    if (speed > 2) {
      // After a bounce the nose turns to where it is really going.
      const off = Math.atan2(v.x, v.z) - prop.heading;
      prop.heading += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 7);
    }
    prop.heading += Math.sin(prop.burn * 6.3 + prop.radius * 40) * c.wander * dt;
    if (speed < c.maxSpeed) {
      v.x += Math.sin(prop.heading) * c.thrust * dt;
      v.z += Math.cos(prop.heading) * c.thrust * dt;
    }
    if (prop.position.y - this.heightAt(prop.position.x, prop.position.z) < c.ceiling) v.y += c.lift * dt;
  }

  /** Light props (mass under 3) get shoved by the rover; heavy ones stop it like a rock. */
  isLight(c: CapsuleCollider): boolean {
    for (const prop of this.props) if (prop.collider === c) return prop.mass < 3;
    return false;
  }

  /**
   * A vehicle body (sphere at x, y, z) moving at (vx, vz) shoves the light props
   * it touches out of the way, a little faster than it goes, with a hop.
   * Returns how many it hit.
   */
  ram(x: number, y: number, z: number, vx: number, vz: number, bodyRadius: number): number {
    let hits = 0;
    for (const prop of this.props) {
      if (prop.mass >= 3) continue;
      const dx = prop.position.x - x;
      const dy = prop.position.y - y;
      const dz = prop.position.z - z;
      const reach = prop.radius + bodyRadius;
      const flat = Math.hypot(dx, dz);
      if (flat >= reach || Math.abs(dy) > reach || flat < 0.001) continue;
      const nx = dx / flat;
      const nz = dz / flat;
      // Out of the body right away, then flung along the normal.
      prop.position.x = x + nx * reach;
      prop.position.z = z + nz * reach;
      const into = Math.max(0, vx * nx + vz * nz);
      const kick = (Math.max(into * 1.3, 1.5)) / prop.mass;
      if (prop.velocity.x * nx + prop.velocity.z * nz < kick) {
        prop.velocity.x = nx * kick + vx * 0.3;
        prop.velocity.z = nz * kick + vz * 0.3;
        prop.velocity.y = Math.max(prop.velocity.y, Math.min(4, 1 + into * 0.25));
      }
      prop.asleep = false;
      hits++;
    }
    return hits;
  }

  /** Walking into a prop nudges it along. */
  nudgeFrom(x: number, z: number, vx: number, vz: number, bodyRadius: number): void {
    for (const prop of this.props) {
      const dx = prop.position.x - x;
      const dz = prop.position.z - z;
      const dist = Math.hypot(dx, dz);
      if (prop.mass >= 3 || dist > prop.radius + bodyRadius + 0.05 || dist < 0.001) continue;
      const into = (vx * dx + vz * dz) / dist;
      if (into <= 0.2) continue;
      prop.velocity.x += (dx / dist) * into * 0.6;
      prop.velocity.z += (dz / dist) * into * 0.6;
      prop.asleep = false;
    }
  }

  fixedUpdate(dt: number): void {
    for (const prop of this.props) {
      if (prop.asleep) continue;
      this.step(prop, dt);
    }
    this.separatePairs();
    for (const prop of this.props) moveSphereCollider(prop.collider, prop.position.x, prop.position.y, prop.position.z);
  }

  private step(prop: Prop, dt: number): void {
    const p = prop.position;
    const v = prop.velocity;
    if (prop.burn > 0) this.fly(prop, dt);
    v.y -= GRAVITY * dt;
    p.x += v.x * dt;
    p.y += v.y * dt;
    p.z += v.z * dt;

    let grounded = false;
    const ground = this.heightAt(p.x, p.z) + prop.radius;
    if (p.y <= ground) {
      p.y = ground;
      if (v.y < 0) v.y = Math.abs(v.y) > 0.4 ? -v.y * GROUND_BOUNCE : 0;
      grounded = true;
    }
    for (const col of this.columns) {
      const dx = p.x - col.x;
      const dz = p.z - col.z;
      const d = Math.hypot(dx, dz);
      if (d >= col.radius + prop.radius) continue;
      if (p.y - prop.radius >= col.top - 0.2) {
        p.y = Math.max(p.y, col.top + prop.radius);
        if (v.y < 0) v.y = 0;
        grounded = true;
      } else {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        p.x = col.x + nx * (col.radius + prop.radius);
        p.z = col.z + nz * (col.radius + prop.radius);
        const into = v.x * nx + v.z * nz;
        if (into < 0) {
          v.x -= (1 + WALL_BOUNCE) * into * nx;
          v.z -= (1 + WALL_BOUNCE) * into * nz;
        }
      }
    }
    resolveSphere(p, v, prop.radius, this.staticColliders, null, WALL_BOUNCE);

    const r = Math.hypot(p.x, p.z);
    if (r > this.boundsRadius) {
      p.x *= this.boundsRadius / r;
      p.z *= this.boundsRadius / r;
      v.x = -v.x * WALL_BOUNCE;
      v.z = -v.z * WALL_BOUNCE;
    }

    const h = Math.hypot(v.x, v.z);
    if (grounded) {
      const k = Math.exp(-GROUND_FRICTION * dt);
      v.x *= k;
      v.z *= k;
    }
    if (h > 0.01) {
      // Tumble around the axis perpendicular to travel (visual only).
      prop.spinAxisX = v.z / h;
      prop.spinAxisZ = -v.x / h;
      prop.spin += (h / prop.radius) * dt * (grounded ? 1 : 0.4);
    }
    if (prop.burn <= 0 && grounded && h < SLEEP_SPEED && Math.abs(v.y) < SLEEP_SPEED) {
      v.x = 0;
      v.y = 0;
      v.z = 0;
      prop.asleep = true;
    }
  }

  private separatePairs(): void {
    const list = this.props;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (a.asleep && b.asleep) continue;
        const dx = b.position.x - a.position.x;
        const dy = b.position.y - a.position.y;
        const dz = b.position.z - a.position.z;
        const dist = Math.hypot(dx, dy, dz);
        const min = a.radius + b.radius;
        if (dist >= min || dist < 0.0001) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const push = (min - dist) / 2;
        a.position.x -= nx * push;
        a.position.y -= ny * push;
        a.position.z -= nz * push;
        b.position.x += nx * push;
        b.position.y += ny * push;
        b.position.z += nz * push;
        // Exchange the velocity along the normal (equal masses, a little loss).
        const rel = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny + (b.velocity.z - a.velocity.z) * nz;
        if (rel < 0) {
          const j2 = -rel * 0.85 * 0.5;
          a.velocity.x -= j2 * nx;
          a.velocity.y -= j2 * ny;
          a.velocity.z -= j2 * nz;
          b.velocity.x += j2 * nx;
          b.velocity.y += j2 * ny;
          b.velocity.z += j2 * nz;
          a.asleep = false;
          b.asleep = false;
          // One tank into another: the second one goes too.
          if (-rel > tankConfig.chainSpeed) {
            this.vent(a, -nx, -nz);
            this.vent(b, nx, nz);
          }
        }
      }
    }
  }
}
