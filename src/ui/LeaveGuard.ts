import { t } from './strings.ts';

/** R leaves a fight only when pressed twice: once asks, twice goes (playtest 24/12: left the boss by accident). */
export class LeaveGuard {
  private left = 0;

  /** Call once per frame. True = really leave. */
  step(dt: number, pressed: boolean): boolean {
    const sure = pressed && this.left > 0;
    this.left = sure ? 0 : pressed ? 3 : Math.max(0, this.left - dt);
    return sure;
  }

  /** What to write while it is asking. */
  get question(): string {
    return this.left > 0 ? t('leaveSure') : '';
  }

  reset(): void {
    this.left = 0;
  }
}
