/**
 * Suit air (rules only, no rendering). Outside a pressurised place the tank
 * empties; near one it refills fast. Running uses more. Thresholds give a
 * warning, then a critical alarm; at zero the astronaut blacks out (the game
 * decides what that costs). Pure and deterministic: tested in tests/suitAir.test.ts.
 */
export const suitAirConfig = {
  /** Seconds of walking a full tank lasts. */
  capacity: 110,
  /** After Cado's tank upgrade (4 iron from the meteor showers). */
  upgradedCapacity: 150,
  /**
   * Drain per second while running or sliding (walking = 1). Per metre it costs
   * a little more than walking: hurry is a choice (23/12).
   */
  runDrain: 2,
  /** Standing still: reading the radio or looking at the sky is not a race. */
  restDrain: 0.35,
  /** Refill per second in a safe place (full in ~3 s). */
  refillRate: 34,
  /** Fractions that trigger the warnings. */
  low: 0.35,
  critical: 0.14,
  /** Air in the emergency bottle (reinforced workshop): one per refill. */
  emergency: 26,
} as const;

export interface SuitAir {
  /** Seconds of walking left (0..capacity). */
  air: number;
  /** Size of the tank (seconds of walking). */
  capacity: number;
  /** Already warned at this level since the last refill. */
  warnedLow: boolean;
  warnedCritical: boolean;
}

export type AirEvent = 'low' | 'critical' | 'empty' | 'refilled';

export function newSuitAir(capacity: number = suitAirConfig.capacity): SuitAir {
  return { air: capacity, capacity, warnedLow: false, warnedCritical: false };
}

export function airFraction(s: Readonly<SuitAir>): number {
  return s.air / s.capacity;
}

/** Changes the tank size (the air in it is kept, capped to the new size). */
export function setCapacity(s: SuitAir, capacity: number): void {
  s.capacity = capacity;
  s.air = Math.min(s.air, capacity);
}

export type AirLevel = 'ok' | 'low' | 'critical';

export function airLevel(s: Readonly<SuitAir>): AirLevel {
  const f = airFraction(s);
  return f <= suitAirConfig.critical ? 'critical' : f <= suitAirConfig.low ? 'low' : 'ok';
}

/** One step. `safe` = inside a pressurised zone. Returns what just happened. */
export function tickAir(s: SuitAir, dt: number, safe: boolean, running: boolean, recycler=false, resting=false): AirEvent[] {
  const c = suitAirConfig;
  const events: AirEvent[] = [];
  if (safe) {
    const wasFull = s.air >= s.capacity;
    s.air = Math.min(s.capacity, s.air + c.refillRate * dt);
    if (!wasFull && s.air >= s.capacity) events.push('refilled');
    // Warnings re-arm once the tank is back above the line.
    if (airFraction(s) > c.low) s.warnedLow = false;
    if (airFraction(s) > c.critical) s.warnedCritical = false;
    return events;
  }
  if (s.air <= 0) return events;
  s.air = Math.max(0, s.air - dt * (running ? c.runDrain*(recycler ? .8 : 1) : resting ? c.restDrain : 1));
  const f = airFraction(s);
  if (f <= c.low && !s.warnedLow) {
    s.warnedLow = true;
    events.push('low');
  }
  if (f <= c.critical && !s.warnedCritical) {
    s.warnedCritical = true;
    events.push('critical');
  }
  if (s.air <= 0) events.push('empty');
  return events;
}

/** After a blackout you wake up in the habitat with a full tank. */
export function refill(s: SuitAir): void {
  s.air = s.capacity;
  s.warnedLow = false;
  s.warnedCritical = false;
}

/** From a save (anything odd → a full tank). */
export function restoreAir(saved: unknown, capacity: number = suitAirConfig.capacity): SuitAir {
  const s = newSuitAir(capacity);
  if (typeof saved === 'object' && saved !== null) {
    const air = (saved as { air?: unknown }).air;
    if (typeof air === 'number' && Number.isFinite(air)) s.air = Math.min(capacity, Math.max(1, air));
  }
  return s;
}

/**
 * What a blackout costs: half of each stack of raw materials (rounded down),
 * so it hurts without wiping a trip. Story items are never lost.
 */
export function blackoutLoss(have: number): number {
  return Math.floor(have / 2);
}
