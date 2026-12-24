import { Matrix4, Quaternion, Vector3 } from 'three';
import type { ColliderSet } from './ColliderSet.ts';
import { type CapsuleCollider, sphereCollider } from './collision.ts';
import type { RockInstance } from './rockObstacles.ts';

/** The drawn rocks, by the same index as the list (Rocks.RockField). */
export interface RockMeshes {
  getMatrixAt(i: number, out: Matrix4): void;
  setMatrixAt(i: number, m: Matrix4): void;
}

/** Rocks up to this radius are pebbles to the rover: it shoves them aside. */
export const PUSHABLE_ROCK_RADIUS = 0.85;
/** Same factor rockColliders uses. */
const COLLIDER_SCALE = 0.88;

/**
 * Playtest (01/12/2026): "qualquer pedrinha para o carro". Small scattered
 * rocks are now pushed by the rover like a plough: moved out of its way along
 * the contact normal, rolling as they go, resting on the ground. Their
 * collider (and the instance in the rocks mesh) follow. Big rocks still stop it.
 * Pushed rocks go back to their places on reload (they are scenery).
 */
export class RockPusher {
  private readonly rocks: RockInstance[];
  private readonly mesh: RockMeshes;
  private readonly colliders: ColliderSet;
  private readonly heightAt: (x: number, z: number) => number;
  /** Collider → rock index, for the pushable ones only. */
  private readonly byCollider = new Map<CapsuleCollider, number>();
  private readonly colliderOf: CapsuleCollider[] = [];
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private readonly roll = new Quaternion();
  private readonly axis = new Vector3();

  constructor(rocks: RockInstance[], mesh: RockMeshes, colliders: ColliderSet, heightAt: (x: number, z: number) => number) {
    this.rocks = rocks;
    this.mesh = mesh;
    this.colliders = colliders;
    this.heightAt = heightAt;
    const byId = new Map(colliders.statics.map((c) => [c.id, c]));
    rocks.forEach((rock, i) => {
      const c = byId.get(rock.id);
      if (!c) return;
      this.colliderOf[i] = c;
      if (rock.radius <= PUSHABLE_ROCK_RADIUS) this.byCollider.set(c, i);
    });
  }

  isPushable(c: CapsuleCollider): boolean {
    return this.byCollider.has(c);
  }

  /**
   * A body (sphere at x, y, z, moving at vx, vz) shoves the small rocks it
   * touches. Returns how many it moved.
   */
  ram(x: number, y: number, z: number, vx: number, vz: number, bodyRadius: number): number {
    let hits = 0;
    for (const [collider, i] of this.byCollider) {
      const rock = this.rocks[i]!;
      const reach = bodyRadius + rock.radius * COLLIDER_SCALE;
      const dx = rock.x - x;
      const dz = rock.z - z;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const flat = Math.hypot(dx, dz);
      if (flat >= reach || Math.abs(rock.y - y) > reach + 0.5) continue;
      const nx = flat > 0.001 ? dx / flat : Math.sign(vx) || 1;
      const nz = flat > 0.001 ? dz / flat : 0;
      // Out of the body, plus a little extra along the way the rover goes.
      const speed = Math.hypot(vx, vz);
      const extra = Math.min(0.25, speed * 0.02);
      const ox = rock.x;
      const oz = rock.z;
      rock.x = x + nx * (reach + extra);
      rock.z = z + nz * (reach + extra);
      rock.y = this.heightAt(rock.x, rock.z) + rock.radius * 0.3;
      this.moved(i, collider, rock, rock.x - ox, rock.z - oz);
      hits++;
    }
    return hits;
  }

  private moved(i: number, old: CapsuleCollider, rock: RockInstance, mx: number, mz: number): void {
    // Roll about the axis across the motion: distance / radius radians.
    this.mesh.getMatrixAt(i, this.m);
    this.m.decompose(this.p, this.q, this.s);
    const d = Math.hypot(mx, mz);
    if (d > 0.0001) {
      this.axis.set(mz / d, 0, -mx / d);
      this.roll.setFromAxisAngle(this.axis, d / rock.radius);
      this.q.premultiply(this.roll);
    }
    this.p.set(rock.x, rock.y, rock.z);
    this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    const next = sphereCollider(rock.id, rock, rock.radius * COLLIDER_SCALE);
    this.colliders.swap(old, next);
    this.byCollider.delete(old);
    this.byCollider.set(next, i);
    this.colliderOf[i] = next;
  }
}
