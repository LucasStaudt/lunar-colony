import { flags } from '../progression/objectives.ts';
import type { SpeciesId } from './species.ts';

/**
 * US-47 "A Lua acorda" (author, 13/12/2026): finishing a main objective can
 * wake the Moon up a little more. A group of creatures digs out of the
 * ground near you, and when the story reaches a new species, that one comes
 * first, with its own discovery card.
 *
 * It starts once Guga's camp is found (where the story introduces the
 * Saltadores; if you have not met them yet, the wake-up is that meeting),
 * and it never floods the place: the group is small and capped together
 * with the creatures already around. Pure rules;
 * CreatureSystem spawns, Game says which objective just finished.
 */
export const awakeningConfig = {
  /** Creatures in a wake-up group (a new species brings this many). */
  groupMin: 1,
  groupMax: 2,
  newSpeciesGroup: 2,
  /** Never more than this many wild creatures around after a wake-up (US-47: ≤ 12 active in all). */
  maxWild: 3,
  quietRadius: 30,
  restSeconds: 80,
  plainsChance: 0.25,
  craterChance: 0.08,
  /** They surface this far ahead of you (m): close enough to watch them come out. */
  spawnMin: 12,
  spawnMax: 18,
  /** Wake-up guests inside the crater go back underground after this long (s), once you are not close. */
  visitSeconds: 65,
} as const;

/**
 * When each species starts waking up, by story flag. Order matters: the
 * first one whose flag is set and that you have not met yet is the "new" one.
 */
export const speciesUnlocks: readonly { readonly speciesId: SpeciesId; readonly flag: string }[] = [
  { speciesId: 'saltador', flag: flags.campFound },
  // Pedrisco: after you reach the Chawla station (the plains beyond the pass are "yours" now).
  { speciesId: 'pedrisco', flag: flags.reachedChawla },
];

export interface WakeUp {
  speciesId: SpeciesId;
  count: number;
  /** First time this species shows up: discovery card + journal page. */
  isNew: boolean;
}

/**
 * What wakes up after an objective. `has(flag)` reads story flags; `met`
 * says whether the player already met a species; `wild` is how many wild
 * creatures are around now. Null when nothing should (yet).
 */
export function planWakeUp(has: (flag: string) => boolean, met: (id: SpeciesId) => boolean, wild: number, random: () => number): WakeUp | null {
  const c = awakeningConfig;
  const room = c.maxWild - wild;
  if (room <= 0) return null;
  const unlocked = speciesUnlocks.filter((u) => has(u.flag)).map((u) => u.speciesId);
  const fresh = unlocked.find((id) => !met(id));
  if (fresh) return { speciesId: fresh, count: Math.min(room, c.newSpeciesGroup), isNew: true };
  if (unlocked.length === 0) return null;
  const speciesId = unlocked[Math.floor(random() * unlocked.length)] ?? unlocked[0]!;
  const count = Math.min(room, c.groupMin + Math.floor(random() * (c.groupMax - c.groupMin + 1)));
  return { speciesId, count, isNew: false };
}
