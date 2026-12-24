import type { GameState } from '../core/GameState.ts';
import { flags, pendingBuilding } from '../progression/objectives.ts';
import { worldData } from '../world/worldData.ts';
import type { BuildPad } from './placement.ts';

/**
 * The one empty platform in play, or undefined. Playtest 24/12 ("tem coisas de
 * mais na base no início"): four bare slabs lay around a base with nothing to
 * put on them. Now a slab only turns up with the building it is for, in the
 * order of `buildPads`, which is also where each resident's work place is.
 */
export function openPad(state: GameState): BuildPad | undefined {
  if (!pendingBuilding(state)) return undefined;
  // The first tower is not on anybody's mind before the wreck is.
  if (state.colony.all().length === 0 && !state.hasFlag(flags.reachedWreck)) return undefined;
  return worldData.buildPads.find((pad) => !state.colony.onPad(pad.id));
}
