/**
 * US-01: frame timing for the FPS panel. Pure (times come in as ms), tested
 * in tests/frameStats.test.ts. Keeps the last `windowMs` of frames and
 * reports average FPS, average and worst frame time over that window.
 */
export class FrameStats {
  private readonly windowMs: number;
  private readonly frames: number[] = [];
  private total = 0;

  constructor(windowMs = 1000) {
    this.windowMs = windowMs;
  }

  /** One rendered frame that took `ms` (time since the previous one). */
  add(ms: number): void {
    if (!(ms > 0) || !Number.isFinite(ms)) return;
    this.frames.push(ms);
    this.total += ms;
    // Drop the oldest frames until the rest fit in the window (keep at least one).
    while (this.frames.length > 1 && this.total - this.frames[0]! >= this.windowMs) this.total -= this.frames.shift()!;
  }

  get fps(): number {
    return this.frames.length === 0 ? 0 : (this.frames.length * 1000) / this.total;
  }

  get averageMs(): number {
    return this.frames.length === 0 ? 0 : this.total / this.frames.length;
  }

  get worstMs(): number {
    let worst = 0;
    for (const f of this.frames) worst = Math.max(worst, f);
    return worst;
  }
}
