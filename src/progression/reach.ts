import type { GameState } from '../core/GameState.ts';
import { smoothstep } from '../utils/math.ts';
import { worldData } from '../world/worldData.ts';
import { flags } from './objectives.ts';

/**
 * How far from the centre of Gagarin the player may go.
 *  - Komarov open: the plains, 235 m.
 *  - Rover repaired: its antenna stretches the signal of Collins in two
 *    directions, to the Glass Valley (north-east) and the Basalt Road
 *    (south-west). The rest of the rim sleeps until the tree wakes it.
 *  - Tree grown: everything, 360 m.
 */
export const lanes = [
  { x: 215, z: -219 },
  { x: -215, z: 219 },
] as const;
/** Radius inside a lane. Short of the horizon seam, which only works with the tree. */
const LANE_RADIUS = 336;
/** Half angles (rad): fully open, then closing slowly so the edge guides instead of stopping. */
const LANE_OPEN = 0.31;
const LANE_CLOSED = 0.62;

export const roverSignal = (s: GameState): boolean => s.hasFlag(flags.roverRepaired);
/** The two outer regions exist and work from the rover repair on. */
export const outerOpen = (s: GameState): boolean => s.hasFlag('archive-tree') || (s.hasFlag(flags.passOpened) && roverSignal(s));

/** 0..1: how much a direction belongs to one of the two lanes. */
export function laneAt(x: number, z: number): number {
  const a = Math.atan2(x, z);
  let best = 0;
  for (const l of lanes) {
    const d = a - Math.atan2(l.x, l.z);
    best = Math.max(best, 1 - smoothstep(LANE_OPEN, LANE_CLOSED, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))));
  }
  return best;
}

/** Walkable radius in the direction of (x, z). */
export function reachAt(s: GameState, x: number, z: number): number {
  if (!s.hasFlag(flags.passOpened)) return worldData.boundsRadius;
  if (s.hasFlag('archive-tree')) return worldData.horizonRadius;
  const plains = worldData.outerBoundsRadius;
  return roverSignal(s) ? plains + (LANE_RADIUS - plains) * laneAt(x, z) : plains;
}
