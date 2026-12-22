/**
 * Encounter director: decides when wild creatures appear (GAME_DESIGN §13).
 * Creatures live only on the plains beyond the crater and are rare: on
 * average one group every ~5 minutes spent out there (a bit more at night),
 * never more than a handful at once, plus one guaranteed first sighting so
 * the player learns they exist. Pure: Game supplies time, place and dice.
 */
export const encounterConfig = {
  /** Distance from the crater centre where the plains begin. */
  plainsFrom: 72,
  /** A roll every this many seconds while on the plains… */
  rollEvery: 25,
  /** …succeeds this often by day (≈ one group per 5.2 min)… */
  dayChance: 0.08,
  /** …and this often at night (they are drawn out by the dark). */
  nightChance: 0.12,
  /** Group size. */
  groupMin: 1,
  groupMax: 2,
  /** Never more wild creatures than this around. */
  maxWild: 3,
  /** Spawn ring around the player (m): out of reach, inside the view. */
  spawnMin: 24,
  spawnMax: 38,
  /** Wild creatures farther than this from the player quietly leave. */
  despawnDistance: 70,
  /**
   * First sighting: guaranteed this far out (m from the crater centre), once
   * the camp has been found — Guga's note about the vanished scrap is the
   * set-up, the Saltadores are the punchline. Nothing appears before that.
   */
  firstSightingAt: 110,
} as const;

export interface EncounterState {
  timer: number;
  /** Seen the first group already (saved). */
  firstDone: boolean;
  roaming?: boolean;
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
export function tickEncounters(state: EncounterState, dt: number, fromCenter: number, wild: number, night: boolean, open: boolean, random: () => number, firstAllowed = true, postgame = false): SpawnOrder | null {
  const c = encounterConfig;
  if (!open || fromCenter < c.plainsFrom) return null;
  if(postgame){
    if(!state.roaming){
      state.roaming=state.firstDone=true;
      state.timer=8;
    }
    state.timer-=dt;
    if(state.timer>0||wild>=7)return null;
    state.timer=night?14+random()*8:22+random()*10;
    return {first:false,count:Math.min(7-wild,(night?3:2)+Math.floor(random()*2))};
  }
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
