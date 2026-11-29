import type { GameState } from '../core/GameState.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { resourceDefinitions } from './resourceDefinitions.ts';
import type { ResourceNode } from './resourceNodes.ts';

export type CollectResult =
  | { readonly status: 'collected'; readonly itemId: ItemId; readonly amount: number; readonly depleted: boolean }
  | { readonly status: 'inventory-full'; readonly itemId: ItemId }
  | { readonly status: 'already-depleted' };

/**
 * Gameplay command: move as much of a node's remaining quantity as fits into
 * the inventory. Partial pickups leave the rest in the node, so nothing is
 * ever duplicated or lost.
 */
export function collectResource(state: GameState, node: ResourceNode): CollectResult {
  const remaining = state.remainingIn(node);
  if (remaining <= 0) return { status: 'already-depleted' };

  const itemId = resourceDefinitions[node.kind].itemId;
  const added = state.inventory.add(itemId, remaining);
  if (added === 0) return { status: 'inventory-full', itemId };

  state.setRemaining(node.id, remaining - added);
  return { status: 'collected', itemId, amount: added, depleted: remaining - added <= 0 };
}
