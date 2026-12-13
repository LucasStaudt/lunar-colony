import { reshapeTerrain } from '../world/Terrain.ts';
import { setImpactCraters } from '../world/terrainHeight.ts';

export interface Crater {
  x: number;
  z: number;
  /** Radius in metres. */
  r: number;
}

/**
 * Craters left by meteor impacts. Playtest 01/12 asked for a hole; the first
 * version painted one on (a flat decal with a hard white lip). Playtest 13/12
 * ("o chão ficar com um buraco"): now the ground itself dips — the crater
 * goes into the shared height function (so you walk, drive and bounce in
 * it) and the terrain tiles around it are reshaped and repainted (scorched
 * bowl, pale thrown-out lip). The oldest goes when the pool is full; the
 * list is saved with the meteor showers.
 */
export class CraterMarks {
  readonly craters: Crater[] = [];
  private readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = capacity;
  }

  add(crater: Crater): void {
    this.craters.push(crater);
    const dropped = this.craters.length > this.capacity ? this.craters.shift() : undefined;
    setImpactCraters(this.craters);
    reshapeTerrain(crater.x, crater.z, crater.r);
    if (dropped) reshapeTerrain(dropped.x, dropped.z, dropped.r);
  }

  /** From a save: replaces the list (and the ground under old and new). */
  set(list: readonly Crater[]): void {
    const before = [...this.craters];
    this.craters.length = 0;
    for (const c of list.slice(-this.capacity)) this.craters.push(c);
    setImpactCraters(this.craters);
    for (const c of [...before, ...this.craters]) reshapeTerrain(c.x, c.z, c.r);
  }
}

/** Loading: keeps only well-formed craters. */
export function restoreCraters(raw: unknown): Crater[] {
  if (!Array.isArray(raw)) return [];
  const out: Crater[] = [];
  for (const c of raw) {
    if (typeof c !== 'object' || c === null) continue;
    const { x, z, r } = c as Record<string, unknown>;
    if (typeof x === 'number' && typeof z === 'number' && typeof r === 'number' && [x, z, r].every(Number.isFinite) && r > 0 && r < 10) out.push({ x, z, r });
  }
  return out;
}
