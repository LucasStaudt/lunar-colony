/**
 * Greenhouse farming (M12b): Peggy's seeds in four beds. Pure state + rules
 * (no Three.js), so growth, fertiliser and harvest are testable and saved.
 *
 * A bed is empty → growing (counts down in game time) → ready → harvested
 * (back to empty). Every bed takes the same time (playtest: one timer
 * twice as long as the others looked like a bug); alien gel as fertiliser
 * makes it yield more — the link between the Saltadores and the food.
 */
export const farmConfig = {
  beds: 4,
  /** Seconds a potato takes from seed to harvest (every bed, gel or not). */
  growSeconds: 25,
  /** Potatoes per harvested bed (one seed comes back too). */
  yield: 3,
  /** Extra potatoes from a bed planted with alien gel. */
  fertilisedBonus: 2,
  seedsPerBed: 1,
} as const;

export type BedState = 'empty' | 'growing' | 'ready';

export interface Bed {
  state: BedState;
  /** Seconds of growth left (growing only). */
  remaining: number;
  /** Total growth time of the current crop (for the 0–1 progress). */
  total: number;
  fertilised: boolean;
}

export function newFarm(): Bed[] {
  return Array.from({ length: farmConfig.beds }, () => ({ state: 'empty' as BedState, remaining: 0, total: 0, fertilised: false }));
}

/** Plants a seed. Returns false if the bed is not empty. */
export function plant(bed: Bed, fertilised: boolean): boolean {
  if (bed.state !== 'empty') return false;
  bed.state = 'growing';
  bed.fertilised = fertilised;
  bed.total = farmConfig.growSeconds;
  bed.remaining = bed.total;
  return true;
}

/** 0 just planted → 1 ready. */
export function progress(bed: Bed): number {
  if (bed.state === 'ready') return 1;
  if (bed.state !== 'growing' || bed.total <= 0) return 0;
  return 1 - bed.remaining / bed.total;
}

/** Advances every bed; returns how many became ready this step. */
export function tickFarm(beds: Bed[], dt: number): number {
  let ripened = 0;
  for (const bed of beds) {
    if (bed.state !== 'growing') continue;
    bed.remaining = Math.max(0, bed.remaining - dt);
    if (bed.remaining === 0) {
      bed.state = 'ready';
      ripened++;
    }
  }
  return ripened;
}

/** Picks a ready bed. Returns the yield (0 if not ready). */
export function harvest(bed: Bed): number {
  if (bed.state !== 'ready') return 0;
  const amount = farmConfig.yield + (bed.fertilised ? farmConfig.fertilisedBonus : 0);
  bed.state = 'empty';
  bed.remaining = 0;
  bed.total = 0;
  bed.fertilised = false;
  return amount;
}

/** Restores saved beds defensively (anything odd becomes an empty bed). */
export function restoreFarm(raw: unknown): Bed[] {
  const beds = newFarm();
  if (!Array.isArray(raw)) return beds;
  raw.slice(0, farmConfig.beds).forEach((item, i) => {
    if (typeof item !== 'object' || item === null) return;
    const r = item as Partial<Bed>;
    const bed = beds[i]!;
    if (r.state !== 'growing' && r.state !== 'ready') return;
    const total = typeof r.total === 'number' && Number.isFinite(r.total) && r.total > 0 ? Math.min(r.total, farmConfig.growSeconds) : farmConfig.growSeconds;
    const remaining = typeof r.remaining === 'number' && Number.isFinite(r.remaining) ? Math.min(Math.max(0, r.remaining), total) : total;
    bed.state = r.state === 'ready' || remaining === 0 ? 'ready' : 'growing';
    bed.total = total;
    bed.remaining = bed.state === 'ready' ? 0 : remaining;
    bed.fertilised = r.fertilised === true;
  });
  return beds;
}

/** Countdown for a growing bed, "m:ss" (rounded up, so it never shows 0:00 while growing). */
export function timeLeftText(bed: Readonly<Bed>): string {
  const total = Math.max(0, Math.ceil(bed.remaining));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
