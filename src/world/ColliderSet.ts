import type { CapsuleCollider, ColumnCollider } from './collision.ts';

/**
 * The shared, live collision lists. Every system that adds something solid
 * goes through here, so the player, the camera, the loose props and the
 * creatures always agree on what is in the way.
 */
export class ColliderSet {
  /** Never moves: rocks, base, wreck, cargo bay, buildings. Props and NPCs collide with these. */
  readonly statics: CapsuleCollider[];
  /** What the player bumps into: statics + loose props + moving NPCs. */
  readonly player: CapsuleCollider[];
  /** What the camera boom avoids: player colliders + camera-only shapes (the mesa). */
  readonly camera: CapsuleCollider[];
  /** Flat-topped columns you can stand on. */
  readonly columns: ColumnCollider[];
  private readonly solidListeners: ((list: readonly CapsuleCollider[]) => void)[] = [];

  constructor(statics: CapsuleCollider[], movers: readonly CapsuleCollider[], cameraOnly: readonly CapsuleCollider[], columns: ColumnCollider[]) {
    this.statics = statics;
    this.player = [...statics, ...movers];
    this.camera = [...this.player, ...cameraOnly];
    this.columns = columns;
  }

  /** Called with every static batch added later (creatures keep their own obstacle list). */
  /**
   * Highest solid top within `reach` of (x, z) (capsules and columns), or
   * -Infinity if there is nothing: used to float markers over buildings.
   */
  topNear(x: number, z: number, reach: number): number {
    let top = -Infinity;
    for (const c of this.statics) {
      if (x < c.minX - reach || x > c.maxX + reach || z < c.minZ - reach || z > c.maxZ + reach) continue;
      // Closest point of the segment, in plan.
      const sx = c.bx - c.ax;
      const sz = c.bz - c.az;
      const len2 = sx * sx + sz * sz;
      const k = len2 > 0 ? Math.max(0, Math.min(1, ((x - c.ax) * sx + (z - c.az) * sz) / len2)) : 0;
      const d = Math.hypot(x - (c.ax + sx * k), z - (c.az + sz * k));
      if (d <= c.radius + reach) top = Math.max(top, Math.max(c.ay, c.by) + c.radius);
    }
    for (const col of this.columns) {
      if (Math.hypot(x - col.x, z - col.z) <= col.radius + reach) top = Math.max(top, col.top);
    }
    return top;
  }

  onSolidAdded(listener: (list: readonly CapsuleCollider[]) => void): void {
    this.solidListeners.push(listener);
  }

  /** Static shapes (and columns) join every list. The same objects are shared, never copied. */
  addSolid(capsules: readonly CapsuleCollider[], columns: readonly ColumnCollider[] = []): void {
    this.statics.push(...capsules);
    this.player.push(...capsules);
    this.camera.push(...capsules);
    this.columns.push(...columns);
    for (const listener of this.solidListeners) listener(capsules);
  }

  /** A collider that moves every step (an NPC): solid to the player only. */
  addMoving(c: CapsuleCollider): void {
    this.player.push(c);
  }

  /** Swaps every collider whose id starts with `prefix` for `replacement` (in the static, player and camera lists). */
  /** One collider moved (a pushed rock): the new object takes the old one's place in every list. */
  swap(old: CapsuleCollider, next: CapsuleCollider): void {
    for (const list of [this.statics, this.player, this.camera]) {
      const i = list.indexOf(old);
      if (i >= 0) list[i] = next;
    }
  }

  replace(prefix: string, replacement: readonly CapsuleCollider[]): void {
    for (const list of [this.statics, this.player, this.camera]) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i]!.id.startsWith(prefix)) list.splice(i, 1);
      list.push(...replacement);
    }
  }
}
