/**
 * The compressed lunar day (GAME_DESIGN §12): ~11 min of light, ~7 of dark,
 * Minecraft-length. Pure data and maths — no Three.js — so it is testable
 * and the clock can be saved.
 *
 * Clock time `t` runs 0 → `length`. 0 is the start of dawn; the day lasts
 * `day` seconds (dawn and dusk inside it), then the night.
 */
export const dayCycleConfig = {
  /** Light part, including dawn and dusk (s). */
  day: 11 * 60,
  /** Dark part (s). */
  night: 7 * 60,
  /** Length of dawn and of dusk (s). */
  twilight: 30,
  /** "The sun is going down" warning, this long before night (s). */
  warningLead: 60,
  /** A new game starts mid-morning (sun about as high as in the opening shots): ~7 min before the first night. */
  newGameTime: 240,
} as const;

export type DayCycleConfig = { readonly [K in keyof typeof dayCycleConfig]: number };

export const cycleLength = (c: DayCycleConfig = dayCycleConfig): number => c.day + c.night;

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface DayClock {
  /** Seconds into the current cycle, 0 ≤ t < length. */
  time: number;
  /** Nights that have begun so far (the HUD's "Noite 3"). */
  nights: number;
  /** Warning already given for the coming night. */
  warned: boolean;
}

export function newClock(c: DayCycleConfig = dayCycleConfig): DayClock {
  return { time: c.newGameTime, nights: 0, warned: false };
}

export interface DaySample {
  phase: DayPhase;
  /** 0 at night, 1 in full day; smooth through dawn and dusk. */
  daylight: number;
  /** 0 → 1 across the light part (sunrise → sunset); <0 or >1 at night. */
  sunProgress: number;
  /** Seconds until night starts (0 during the night). */
  untilNight: number;
  /** Seconds until dawn (0 during the day). */
  untilDawn: number;
}

const smooth = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

export function sampleDay(time: number, c: DayCycleConfig = dayCycleConfig): DaySample {
  const length = cycleLength(c);
  const t = ((time % length) + length) % length;
  const sunProgress = t / c.day;
  if (t < c.day) {
    const phase: DayPhase = t < c.twilight ? 'dawn' : t > c.day - c.twilight ? 'dusk' : 'day';
    const daylight = Math.min(smooth(t / c.twilight), smooth((c.day - t) / c.twilight));
    return { phase, daylight, sunProgress, untilNight: c.day - t, untilDawn: 0 };
  }
  return { phase: 'night', daylight: 0, sunProgress, untilNight: 0, untilDawn: length - t };
}

export type ClockEvent = 'warning' | 'nightfall' | 'dawn';

/**
 * Moves the clock on by `dt` seconds and reports what happened, in order.
 * Big steps (a long frame, a debugger pause) still report each crossing once.
 */
export function advanceClock(clock: DayClock, dt: number, c: DayCycleConfig = dayCycleConfig): ClockEvent[] {
  const events: ClockEvent[] = [];
  const length = cycleLength(c);
  let remaining = Math.max(0, dt);
  while (remaining > 0) {
    const t = clock.time;
    // Next boundary ahead of t.
    const warnAt = c.day - c.warningLead;
    const candidates = [warnAt, c.day, length].filter((b) => b > t);
    const next = Math.min(...candidates);
    const step = Math.min(remaining, next - t);
    clock.time = t + step;
    remaining -= step;
    if (clock.time >= warnAt && t < warnAt && !clock.warned) {
      clock.warned = true;
      events.push('warning');
    }
    if (clock.time >= c.day && t < c.day) {
      clock.nights += 1;
      events.push('nightfall');
    }
    if (clock.time >= length) {
      clock.time -= length;
      clock.warned = false;
      events.push('dawn');
    }
  }
  return events;
}

/** Sleeping in the habitat: jump to the next dawn (counts the night if it had not begun). */
export function sleepToDawn(clock: DayClock, c: DayCycleConfig = dayCycleConfig): number {
  // From any moment of the evening or night, the next dawn is the end of this cycle.
  const skipped = Math.max(0, cycleLength(c) - clock.time);
  if (clock.time < c.day) clock.nights += 1;
  clock.time = 0;
  clock.warned = false;
  return skipped;
}

/** Daytime rests end at sunset. Only a night rest starts another day. */
export function restUntilChange(clock:DayClock,c:DayCycleConfig=dayCycleConfig):number{
  if(clock.time>=c.day)return sleepToDawn(clock,c);
  const seconds=c.day-clock.time;
  clock.time=c.day;
  clock.warned=true;
  clock.nights++;
  return seconds;
}

export function canSleep(clock: DayClock, c: DayCycleConfig = dayCycleConfig): boolean {
  return clock.time>=0 && clock.time<cycleLength(c);
}

/** Restores a saved clock defensively (bad numbers fall back to a new game). */
export function restoreClock(raw: unknown, c: DayCycleConfig = dayCycleConfig): DayClock {
  const fresh = newClock(c);
  if (typeof raw !== 'object' || raw === null) return fresh;
  const r = raw as Record<string, unknown>;
  const length = cycleLength(c);
  const time = typeof r.time === 'number' && Number.isFinite(r.time) ? ((r.time % length) + length) % length : fresh.time;
  const nights = typeof r.nights === 'number' && Number.isFinite(r.nights) ? Math.max(0, Math.floor(r.nights)) : 0;
  return { time, nights, warned: time >= c.day - c.warningLead && time < c.day };
}

/** Minutes, rounded up, for the HUD ("noite em 4 min"). */
export function minutesLeft(seconds: number): number {
  return Math.max(1, Math.ceil(seconds / 60));
}
