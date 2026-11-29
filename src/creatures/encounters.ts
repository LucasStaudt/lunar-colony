/**
 * Encounter director: decides when wild creatures appear (GAME_DESIGN §13).
 * Creatures live only on the plains beyond the crater and are rare: on
 * average one group every ~3 minutes spent out there (a bit more at night),
 * never more than a handful at once, plus one guaranteed first sighting so
 * the player learns they exist. Pure: Game supplies time, place and dice.
 */
export const encounterConfig = {
  /** Distance from the crater centre where the plains begin. */
  plainsFrom: 72,
  /** A roll every this many seconds while on the plains… */
  rollEvery: 20,
  /** …succeeds this often by day (≈ one group per 2.8 min)… */
  dayChance: 0.12,
  /** …and this often at night (they are drawn out by the dark). */
  nightChance: 0.18,
  /** Group size. */
  groupMin: 1,
  groupMax: 3,
  /** Never more wild creatures than this around. */
  maxWild: 4,
  /** Spawn ring around the player (m): out of reach, inside the view. */
  spawnMin: 24,
  spawnMax: 38,
  /** Wild creatures farther than this from the player quietly leave. */
  despawnDistance: 70,
  /**
   * First sighting: guaranteed this far out (m from the crater centre), once
   * the camp has been found — Yuri's note about the vanished scrap is the
   * set-up, the Saltadores are the punchline. Nothing appears before that.
   */
  firstSightingAt: 110,
} as const;

export interface EncounterState {
  timer: number;
  /** Seen the first group already (saved). */
  firstDone: boolean;
}

export function newEncounterState(): EncounterState {
  return { timer: encounterConfig.rollEvery, firstDone: false };
}

export interface SpawnOrder {
  count: number;
  first: boolean;
}

/**
 * Advances the director. Returns a spawn order or null.
 * `fromCenter`: player's distance from the crater centre; `wild`: wild
 * creatures alive now; `open`: the pass is open (else nothing ever spawns);
 * `firstAllowed`: the story is ready for the first meeting (camp found).
 */
export function tickEncounters(state: EncounterState, dt: number, fromCenter: number, wild: number, night: boolean, open: boolean, random: () => number, firstAllowed = true): SpawnOrder | null {
  const c = encounterConfig;
  if (!open || fromCenter < c.plainsFrom) return null;
  if (!state.firstDone) {
    if (firstAllowed && fromCenter >= c.firstSightingAt && wild === 0) {
      state.firstDone = true;
      state.timer = c.rollEvery * 3; // a calm stretch after the first meeting
      return { count: 2, first: true };
    }
    return null;
  }
  state.timer -= dt;
  if (state.timer > 0) return null;
  state.timer = c.rollEvery;
  if (wild >= c.maxWild) return null;
  if (random() >= (night ? c.nightChance : c.dayChance)) return null;
  const count = Math.min(c.maxWild - wild, c.groupMin + Math.floor(random() * (c.groupMax - c.groupMin + 1)));
  return count > 0 ? { count, first: false } : null;
}
