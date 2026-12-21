import {network} from '../colony/freight.ts';
import { ColonyState } from '../colony/ColonyState.ts';
import { Inventory } from '../inventory/Inventory.ts';
import type { ResourceNode } from '../resources/resourceNodes.ts';

export const INVENTORY_SLOTS = 8;

/**
 * Single source of truth for mutable gameplay state. Plain data only
 * (no Three.js), so it can be serialized later (Milestone 8).
 */
export class GameState {
  readonly inventory = new Inventory(INVENTORY_SLOTS);
  readonly colony = new ColonyState();
  /** Story/progression flags (stable string ids). */
  private readonly flags = new Set<string>();
  /** Remaining quantity per resource node id; absent = untouched. */
  private readonly nodeRemaining = new Map<string, number>();
  /** Echoes heard but not yet found: where they are pencilled on the map. */
  readonly scanHints = new Map<string, { x: number; z: number; radius: number }>();
  /** Journal pages already looked at (for the "new pages" note). */
  readonly journalSeen = new Set<string>();
  /** Map cells the player has walked near (fog of the field map). */
  readonly visitedCells = new Set<number>();
  /** The name the player chose on the crew registry ('' = not chosen yet). */
  playerName = '';
  gridCharge=0;
  stores=newStores();
  network=network();

  /** All node ids with a remaining amount (for saving). */
  nodeEntries(): [string, number][] {
    return [...this.nodeRemaining.entries()];
  }

  /** Copy of the flags (for expedition snapshots). */
  flagSnapshot(): Set<string> {
    return new Set(this.flags);
  }

  remainingIn(node: ResourceNode): number {
    return this.nodeRemaining.get(node.id) ?? node.quantity;
  }

  setRemaining(nodeId: string, quantity: number): void {
    this.nodeRemaining.set(nodeId, Math.max(0, Math.floor(quantity)));
  }

  isDepleted(node: ResourceNode): boolean {
    return this.remainingIn(node) <= 0;
  }

  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }

  /** Returns true only the first time a flag is set (handy for one-shot events). */
  setFlag(flag: string): boolean {
    if (this.flags.has(flag)) return false;
    this.flags.add(flag);
    return true;
  }
}

import {newStores} from '../colony/shifts.ts';
