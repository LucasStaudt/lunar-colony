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
  replace(prefix: string, replacement: readonly CapsuleCollider[]): void {
    for (const list of [this.statics, this.player, this.camera]) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i]!.id.startsWith(prefix)) list.splice(i, 1);
      list.push(...replacement);
    }
  }
}
