import type { GameState } from '../core/GameState.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { HUD } from '../ui/HUD.ts';

/** Adds items to the cargo and refreshes the cargo card. Returns how many fit. */
export function giveItems(state: GameState, hud: HUD, itemId: ItemId, quantity: number): number {
  const given = state.inventory.add(itemId, quantity);
  if (given > 0) hud.setInventory(state.inventory.getSlots(), itemId);
  return given;
}

/** Takes items from the cargo if there are enough (all or nothing). */
export function spendItems(state: GameState, hud: HUD, itemId: ItemId, quantity: number): boolean {
  const inventory = state.inventory;
  if (inventory.count(itemId) < quantity) return false;
  inventory.remove(itemId, quantity);
  hud.setInventory(inventory.getSlots());
  return true;
}
