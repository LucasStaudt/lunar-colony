/**
 * Chrome (mostly on Windows) sometimes reports a huge, bogus mouse delta while
 * the pointer is locked and the mouse moves fast: one event jumps hundreds of
 * pixels, often the wrong way, and the camera spins "on its own". Real
 * movement arrives in many small events, so a single event far bigger than
 * the recent ones is dropped.
 */
export const lookFilterConfig = {
  /** Any single event bigger than this (px) is never real. */
  hardLimit: 400,
  /** Events up to this size are always accepted. */
  softLimit: 60,
  /** Beyond the soft limit, reject anything this many times the recent average. */
  spikeFactor: 5,
  /** Weight of each new event in the running average. */
  smoothing: 0.25,
} as const;

export class LookFilter {
  private average = 0;

  /** Returns false if this delta should be ignored. */
  accept(dx: number, dy: number): boolean {
    const c = lookFilterConfig;
    const size = Math.hypot(dx, dy);
    const ok = size <= c.hardLimit && (size <= c.softLimit || size <= this.average * c.spikeFactor);
    // Only accepted events teach the average (a spike must not raise the bar for the next one).
    if (ok) this.average += (size - this.average) * c.smoothing;
    return ok;
  }

  reset(): void {
    this.average = 0;
  }
}
