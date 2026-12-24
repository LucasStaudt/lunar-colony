import { type CapsuleCollider, closestPointOnCollider } from '../world/collision.ts';
import type { MoveIntent, PlayerController } from './PlayerController.ts';

interface Spot { x: number; y: number; z: number }

/** How deep inside something solid the body counts as caught (m), and for how long (s). */
const DEEP = 0.22, HELD = 0.5;
/** Pushing every way for this long (s) without leaving a circle this wide (m) is a cage. */
const CAGE_SECONDS = 3, CAGE_WIDTH = 0.75;

/**
 * Things do land or get built where somebody is standing (the supply capsule
 * came down on a player who had run to its marker). The collision solver
 * pushes a body out of one solid, not out of a corner between several. This
 * keeps the last places the player walked freely and puts them back there
 * when they are clearly caught. Never fires for leaning on a wall: that
 * takes only one direction.
 */
export class Unstick {
  private readonly trail: Spot[] = [];
  private sinceTrail = 0;
  private inside = 0;
  private tried = 0;
  private ways = 0;
  private readonly at = { x: 0, z: 0 };
  private readonly was = { x: 0, z: 0 };
  private readonly q = { x: 0, y: 0, z: 0 };
  private readonly radius: number;
  private readonly height: number;
  private readonly solids: readonly CapsuleCollider[];
  private readonly ground: (x: number, z: number) => number;

  constructor(solids: readonly CapsuleCollider[], ground: (x: number, z: number) => number, radius: number, height: number) {
    this.solids = solids;
    this.ground = ground;
    this.radius = radius;
    this.height = height;
  }

  /** How far the body sinks into whatever solid it is deepest in (negative: the gap to the closest one, up to 1 m). */
  depth(x: number, y: number, z: number): number {
    const r = this.radius, q = this.q;
    let deepest = -1;
    for (const c of this.solids) {
      if (x < c.minX - r || x > c.maxX + r || z < c.minZ - r || z > c.maxZ + r) continue;
      for (const up of [r, this.height - r]) {
        closestPointOnCollider(c, x, y + up, z, q);
        deepest = Math.max(deepest, c.radius + r - Math.hypot(x - q.x, y + up - q.y, z - q.z));
      }
    }
    return deepest;
  }

  /** After each step on foot. True when it had to move the player. */
  after(p: PlayerController, intent: Readonly<MoveIntent>, dt: number): boolean {
    const { x, y, z } = p.position, deep = this.depth(x, y, z);
    this.inside = deep > DEEP ? this.inside + dt : 0;
    // Which of eight ways have been tried from here.
    if (Math.hypot(x - this.at.x, z - this.at.z) > CAGE_WIDTH) {
      this.at.x = x;
      this.at.z = z;
      this.tried = this.ways = 0;
    } else if (deep > -0.12 && Math.hypot(intent.moveX, intent.moveZ) > 0.5 && Math.hypot(x - this.was.x, z - this.was.z) < dt * 1.2) {
      // Pushing, touching something, and going nowhere.
      this.tried += dt;
      this.ways |= 1 << (Math.round((Math.atan2(intent.moveX, intent.moveZ) / Math.PI) * 4) & 7);
    }
    this.was.x = x;
    this.was.z = z;
    const caged = this.tried > CAGE_SECONDS && opposite(this.ways);
    if (this.inside < HELD && !caged) {
      this.sinceTrail += dt;
      const last = this.trail.at(-1);
      if (this.sinceTrail > 0.4 && p.grounded && deep < 0.02 && (!last || Math.hypot(x - last.x, z - last.z) > 0.8)) {
        this.sinceTrail = 0;
        this.trail.push({ x, y, z });
        if (this.trail.length > 24) this.trail.shift();
      }
      return false;
    }
    const to = this.wayOut(x, z);
    this.inside = this.tried = this.ways = 0;
    if (!to) return false;
    p.teleport(to.x, to.z, to.y);
    return true;
  }

  /** The latest place walked freely that is still free, or the nearest open ground. */
  private wayOut(x: number, z: number): Spot | undefined {
    const free = (s: Spot): boolean => this.depth(s.x, s.y, s.z) < 0.02;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const s = this.trail[i]!, d = Math.hypot(s.x - x, s.z - z);
      if (d > 1.4 && d < 16 && free(s)) return s;
    }
    for (let r = 1.5; r < 10; r += 0.5) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r, s = { x: sx, y: this.ground(sx, sz), z: sz };
      if (Math.abs(s.y - this.ground(x, z)) < 2.5 && free(s)) return s;
    }
    return undefined;
  }
}

/** Did the attempts include two ways pointing away from each other, and at least three in all? */
function opposite(ways: number): boolean {
  let count = 0, pair = false;
  for (let i = 0; i < 8; i++) if (ways & (1 << i)) {
    count++;
    if (ways & (1 << ((i + 4) & 7))) pair = true;
  }
  return pair && count >= 3;
}
