import type { Scene } from 'three';
import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import type { CapsuleCollider, ColumnCollider } from '../world/collision.ts';

/**
 * What most gameplay systems need from the game. Built once by Game and
 * handed to each system (their own Host interfaces are subsets of this).
 */
export interface GameServices {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  /** Live static lists (shared, never copied). */
  readonly staticColliders: CapsuleCollider[];
  readonly columns: ColumnCollider[];
  /** Static shapes join every collision list (player, props, camera, creatures). */
  addSolid(capsules: readonly CapsuleCollider[], columns?: readonly ColumnCollider[]): void;
  /** A moving collider (an NPC) solid to the player. */
  addMoving(c: CapsuleCollider): void;
  /** Discovery ceremony: slow-motion beat, ring, stamped card. */
  celebrate(model: DiscoveryModel): void;
  freeze(seconds: number): void;
  addTrauma(amount: number): void;
  /** Gives items; returns how many fit. */
  giveItems(itemId: ItemId, quantity: number): number;
  /** Takes items if there are enough; false (and nothing taken) otherwise. */
  spendItems(itemId: ItemId, quantity: number): boolean;
  /** Plays a synthesised sound (optionally from a world position). */
  sound(cue: SoundCue, options?: PlayOptions): void;
}
