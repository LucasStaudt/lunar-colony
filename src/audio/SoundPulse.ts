/** What to do about the sound right now. */
export type Remedy = 'none' | 'resume' | 'rebuild';

/** Asking the browser to wake its audio more often than this only gets in the way. */
const ASK_EVERY = 1.2;
/** Asked this many times without an answer: start over. */
const PATIENCE = 6;
/** A running clock that has not moved for this long is stopped. */
const DEAD_AFTER = 2.5;

/** Watches the browser's audio from the outside. Pure: the engine does what it says. */
export class SoundPulse {
  private clock = -1;
  private movedAt = 0;
  private askedAt = -9;
  private asked = 0;

  /** `now` in seconds, `clock` = the context's own time, `broken` = it is putting out no numbers at all. */
  check(now: number, state: string, clock: number, broken: boolean): Remedy {
    if (clock !== this.clock) {
      this.clock = clock;
      this.movedAt = now;
    }
    if (state === 'closed' || broken) return this.again(now);
    if (state === 'running') {
      this.asked = 0;
      return now - this.movedAt > DEAD_AFTER ? this.again(now) : 'none';
    }
    this.movedAt = now;
    if (now - this.askedAt < ASK_EVERY) return 'none';
    this.askedAt = now;
    if (++this.asked > PATIENCE) return this.again(now);
    return 'resume';
  }

  private again(now: number): Remedy {
    this.clock = -1;
    this.movedAt = now;
    this.asked = 0;
    // The new one gets a moment before it is judged.
    this.askedAt = now + 1;
    return 'rebuild';
  }
}
