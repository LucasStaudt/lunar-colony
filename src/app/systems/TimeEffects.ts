import type { GameLoop } from '../../core/GameLoop.ts';

/**
 * Game-feel time tricks, timed on the wall clock: a short slow-motion beat
 * for discoveries and a tiny freeze (hit-stop) when a push lands.
 */
export class TimeEffects {
  private slowMoTimer = 0;
  private hitStopTimer = 0;

  private readonly loop: GameLoop;

  constructor(loop: GameLoop) {
    this.loop = loop;
  }

  slowMo(seconds = 1.1): void {
    this.slowMoTimer = seconds;
    this.loop.timeScale = 0.3;
  }

  hitStop(seconds = 0.075): void {
    this.hitStopTimer = seconds;
  }

  update(realDelta: number): void {
    const loop = this.loop;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - realDelta);
      loop.timeScale = this.hitStopTimer > 0 ? 0.06 : this.slowMoTimer > 0 ? loop.timeScale : 1;
      if (this.hitStopTimer > 0) return;
    }
    if (this.slowMoTimer <= 0) return;
    this.slowMoTimer = Math.max(0, this.slowMoTimer - realDelta);
    const t = this.slowMoTimer;
    // Hold at 0.3, then ease back to full speed over the last half second.
    loop.timeScale = t > 0.5 ? 0.3 : 0.3 + (1 - t / 0.5) * 0.7;
  }
}
