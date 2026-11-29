import type { GameState } from '../core/GameState.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { type BuildingId, buildingDefinitions } from './buildingDefinitions.ts';
import type { PlacedBuilding } from './ColonyState.ts';

export interface MissingResource {
  readonly itemId: ItemId;
  readonly need: number;
  readonly have: number;
}

export type BuildCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'pad-occupied' }
  | { readonly ok: false; readonly reason: 'locked' }
  | { readonly ok: false; readonly reason: 'player-in-the-way' }
  | { readonly ok: false; readonly reason: 'missing-resources'; readonly missing: readonly MissingResource[] };

export interface BuildRequest {
  readonly definitionId: BuildingId;
  readonly padId: string;
  readonly rotation: 0 | 1 | 2 | 3;
  /** Horizontal distance from the player to the pad centre. */
  readonly playerDistance: number;
}

/** Pure validation; never mutates. Order = what the player should fix first. */
export function checkBuild(state: GameState, request: BuildRequest): BuildCheck {
  const def = buildingDefinitions[request.definitionId];
  if (state.colony.onPad(request.padId)) return { ok: false, reason: 'pad-occupied' };
  if (def.requiresUnlock !== null && !state.hasFlag(def.requiresUnlock)) return { ok: false, reason: 'locked' };

  const missing: MissingResource[] = [];
  for (const entry of def.cost) {
    const have = state.inventory.count(entry.itemId);
    if (have < entry.quantity) missing.push({ itemId: entry.itemId, need: entry.quantity, have });
  }
  if (missing.length > 0) return { ok: false, reason: 'missing-resources', missing };
  if (request.playerDistance < def.footprintRadius) return { ok: false, reason: 'player-in-the-way' };
  return { ok: true };
}

/**
 * Gameplay command: validates, consumes the whole cost (all-or-nothing) and
 * records the building. Returns the placed building, or the failed check.
 */
export function build(state: GameState, request: BuildRequest): { placed: PlacedBuilding } | { failed: BuildCheck } {
  const check = checkBuild(state, request);
  if (!check.ok) return { failed: check };

  const def = buildingDefinitions[request.definitionId];
  // checkBuild guaranteed every entry is affordable, so each remove succeeds.
  for (const entry of def.cost) {
    if (!state.inventory.remove(entry.itemId, entry.quantity)) {
      throw new Error(`Inventory changed during build of ${def.id}`);
    }
  }
  const placed: PlacedBuilding = {
    id: `building-${request.padId}`,
    definitionId: def.id,
    padId: request.padId,
    rotation: request.rotation,
  };
  state.colony.add(placed);
  return { placed };
}
