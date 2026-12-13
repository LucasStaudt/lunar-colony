/**
 * US-03: automatic resolution. When frames take too long (the graphics card
 * can't shade every pixel in time) the game draws a little fewer pixels; when
 * there is room again it climbs back. Steps are small and spaced out, so the
 * image never pumps. Pure: fed frame times, answers the scale (0.6..1).
 */
export const dynamicResolutionConfig = {
  min: 0.6,
  max: 1,
  /** Measure over this long before deciding (seconds). */
  window: 1.5,
  /** Slower than this on average (ms): go down a step. 60 FPS ≈ 16.7 ms. */
  slowMs: 18.5,
  /** Faster than this on average (ms): go up a step. */
  fastMs: 13.5,
  stepDown: 0.1,
  stepUp: 0.05,
  /** After a change, wait this long (seconds) before the next one. */
  cooldown: 2.5,
  /** Ignore frames longer than this (tab switch, pause, loading hitch). */
  ignoreMs: 120,
} as const;

export class DynamicResolution {
  scale = 1;
  private sum = 0;
  private frames = 0;
  private timer = 0;
  private cooldown = 0;

  /** Back to full resolution (option turned off or quality changed). */
  reset(): void {
    this.scale = 1;
    this.sum = 0;
    this.frames = 0;
    this.timer = 0;
    this.cooldown = dynamicResolutionConfig.cooldown;
  }

  /** One rendered frame. Returns true when the scale changed. */
  update(frameMs: number): boolean {
    const c = dynamicResolutionConfig;
    if (!(frameMs > 0) || frameMs > c.ignoreMs) return false;
    const seconds = frameMs / 1000;
    if (this.cooldown > 0) {
      this.cooldown -= seconds;
      return false;
    }
    this.sum += frameMs;
    this.frames++;
    this.timer += seconds;
    if (this.timer < c.window) return false;
    const average = this.sum / this.frames;
    this.sum = 0;
    this.frames = 0;
    this.timer = 0;
    let next = this.scale;
    if (average > c.slowMs) next = Math.max(c.min, this.scale - c.stepDown);
    else if (average < c.fastMs) next = Math.min(c.max, this.scale + c.stepUp);
    next = Math.round(next * 100) / 100;
    if (next === this.scale) return false;
    this.scale = next;
    this.cooldown = c.cooldown;
    return true;
  }
}
