import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

/**
 * Creature species and their stats (GAME_DESIGN §13). Pure data + rules, no
 * Three.js, so the numbers are testable and tunable in one place.
 */
export type SpeciesId = 'saltador' | 'pedrisco';
export type Temperament = 'curious' | 'timid';

export interface SpeciesDef {
  readonly id: SpeciesId;
  readonly nameKey: StringKey;
  readonly descriptionKey: StringKey;
  readonly temperament: Temperament;
  /** Hit points at level 1, and added per level. */
  readonly baseHp: number;
  readonly hpPerLevel: number;
  /** Horizontal speed of a hop (m/s) and its take-off speed (m/s, lunar g). */
  readonly hopSpeed: number;
  readonly hopLift: number;
  /** Notices the player from this far (m). */
  readonly sight: number;
  /** Level range on the plains: low near the crater, high far out. */
  readonly levels: readonly [number, number];
  /** Chance a spawn is the rare colour variant (tougher, drops more). */
  readonly rareChance: number;
  readonly rareHpScale: number;
  /** What it leaves when defeated. */
  readonly drop: { readonly itemId: ItemId; readonly min: number; readonly max: number; readonly rareBonus: number };
  /** What it takes to win it over while stunned. */
  readonly bait: { readonly itemId: ItemId; readonly quantity: number };
}

export const species: Readonly<Record<SpeciesId, SpeciesDef>> = {
  saltador: {
    id: 'saltador',
    nameKey: 'speciesSaltador',
    descriptionKey: 'speciesSaltadorDescription',
    temperament: 'curious',
    baseHp: 40,
    hpPerLevel: 10,
    hopSpeed: 3.2,
    hopLift: 1.6,
    sight: 18,
    levels: [1, 5],
    rareChance: 0.08,
    rareHpScale: 1.5,
    drop: { itemId: 'item-alien-gel', min: 1, max: 2, rareBonus: 2 },
    bait: { itemId: 'item-scrap', quantity: 2 },
  },
  // US-47: a round pebble of moonstone with a shell of plates. Timid: if you
  // run at it (or get right next to it) it curls into a ball and rolls away.
  // Eats regolith, so a handful of it wins one over.
  pedrisco: {
    id: 'pedrisco',
    nameKey: 'speciesPedrisco',
    descriptionKey: 'speciesPedriscoDescription',
    temperament: 'timid',
    baseHp: 30,
    hpPerLevel: 8,
    hopSpeed: 2.4,
    hopLift: 0.9,
    sight: 12,
    levels: [1, 4],
    rareChance: 0.1,
    rareHpScale: 1.5,
    drop: { itemId: 'item-alien-gel', min: 1, max: 2, rareBonus: 2 },
    bait: { itemId: 'item-regolith', quantity: 3 },
  },
};

/** Every species, in the order the story meets them. */
export const speciesIds: readonly SpeciesId[] = ['saltador', 'pedrisco'];

export function isSpeciesId(value: unknown): value is SpeciesId {
  return typeof value === 'string' && (speciesIds as readonly string[]).includes(value);
}

export const combatConfig = {
  /** Damage of one Pulsador push. */
  pushDamage: 22,
  /** At or below this fraction of max HP a creature is stunned (capture window). */
  stunFraction: 0.3,
  /** How long the stun lasts (s). */
  stunSeconds: 9,
  /** HP fraction it gets back if the stun runs out. */
  recoverFraction: 0.5,
} as const;

export interface CreatureStats {
  readonly speciesId: SpeciesId;
  readonly level: number;
  readonly rare: boolean;
  readonly maxHp: number;
  hp: number;
  stunned: boolean;
}

export function maxHpFor(def: SpeciesDef, level: number, rare: boolean): number {
  return Math.round((def.baseHp + def.hpPerLevel * (level - 1)) * (rare ? def.rareHpScale : 1));
}

/**
 * Rolls a wild creature. `farness` is 0 at the crater rim → 1 at the edge of
 * the plains: levels climb with distance, with ±1 of luck.
 */
export function rollCreature(id: SpeciesId, random: () => number, farness: number): CreatureStats {
  const def = species[id];
  const [lo, hi] = def.levels;
  const f = Math.min(1, Math.max(0, farness));
  const base = lo + (hi - lo) * f;
  const level = Math.min(hi, Math.max(lo, Math.round(base + (random() - 0.5) * 2)));
  const rare = random() < def.rareChance;
  const maxHp = maxHpFor(def, level, rare);
  return { speciesId: id, level, rare, maxHp, hp: maxHp, stunned: false };
}

export type HitResult = 'hurt' | 'stunned' | 'defeated';

/**
 * One hit. Above the stun line it just hurts; crossing it stuns (never kills
 * outright, so there is always a choice); hitting a stunned creature defeats it.
 */
export function applyHit(stats: CreatureStats, damage: number = combatConfig.pushDamage): HitResult {
  if (stats.stunned) {
    stats.hp = 0;
    return 'defeated';
  }
  const line = stats.maxHp * combatConfig.stunFraction;
  stats.hp = Math.max(0, stats.hp - damage);
  if (stats.hp <= line) {
    stats.hp = Math.max(1, Math.min(stats.hp, line));
    stats.stunned = true;
    return 'stunned';
  }
  return 'hurt';
}

/** The stun wore off: back on its feet with some HP. */
export function recover(stats: CreatureStats): void {
  stats.stunned = false;
  stats.hp = Math.max(stats.hp, Math.round(stats.maxHp * combatConfig.recoverFraction));
}

export function dropAmount(stats: CreatureStats, random: () => number): number {
  const d = species[stats.speciesId].drop;
  return d.min + Math.floor(random() * (d.max - d.min + 1)) + (stats.rare ? d.rareBonus : 0);
}
