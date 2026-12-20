export interface LoopCallbacks {
  /** Called zero or more times per frame with a constant step (seconds). */
  fixedUpdate: (step: number) => void;
  /**
   * Called once per frame. `alpha` ∈ [0, 1) is the interpolation factor
   * between fixed steps; `frameDelta` is scaled game time, `realDelta` is
   * wall-clock time (for things that must not slow down, like UI timers).
   */
  render: (alpha: number, frameDelta: number, realDelta: number) => void;
}

export interface LoopOptions {
  fixedStep: number;
  maxFrameDelta: number;
}

/**
 * requestAnimationFrame-driven loop with a fixed-timestep accumulator.
 * Simulation runs at a constant rate; rendering runs at display rate.
 */
export class GameLoop {
  private readonly callbacks: LoopCallbacks;
  private readonly options: LoopOptions;
  private frameId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private freezeLeft = 0;

  /** Hold the last rendered frame without changing slow motion or accruing physics debt. */
  freeze(seconds: number): void {
    this.freezeLeft = Math.max(this.freezeLeft, seconds);
  }
  /** Game-time multiplier (1 = normal). Used for short slow-motion beats. */
  timeScale = 1;
  /** Pause menu open: nothing advances, but frames still render. */
  paused = false;

  constructor(callbacks: LoopCallbacks, options: LoopOptions) {
    this.callbacks = callbacks;
    this.options = options;
  }

  get isRunning(): boolean {
    return this.frameId !== null;
  }

  start(): void {
    if (this.isRunning) return;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  private readonly tick = (now: number): void => {
    this.frameId = requestAnimationFrame(this.tick);

    const { fixedStep, maxFrameDelta } = this.options;
    let realDelta = Math.max(0,Math.min((now - this.lastTime) / 1000, maxFrameDelta));
    this.lastTime = now;
    if (this.paused) {
      this.callbacks.render(this.accumulator / fixedStep, 0, 0);
      return;
    }
    if (this.freezeLeft > 0) {
      const held = Math.min(realDelta, this.freezeLeft);
      this.freezeLeft -= held;
      realDelta -= held;
      if (realDelta <= 0) return;
    }
    const frameDelta = realDelta * this.timeScale;
    this.accumulator += frameDelta;

    while (this.accumulator >= fixedStep) {
      this.callbacks.fixedUpdate(fixedStep);
      this.accumulator -= fixedStep;
      if (this.freezeLeft > 0) {
        this.accumulator %= fixedStep;
        break;
      }
    }

    this.callbacks.render(this.accumulator / fixedStep, frameDelta, realDelta);
  };
}
