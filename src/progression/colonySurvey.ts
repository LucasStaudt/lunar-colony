import type {GameState} from '../core/GameState.ts';
import type {Site} from '../colony/freight.ts';

/** First founded colony with nobody there or on the way (or just `only`, when given). */
export function unstaffedSite(state: GameState, only?: Site): Site | undefined {
  const { crew, flight } = state.network;
  for (const id of ['vesper', 'nivea'] as const) {
    if (!state.hasFlag(id) || (only && id !== only)) continue;
    if (flight && flight.passenger !== null && flight.to === id) continue;
    if (!crew.some((p, i) => p === id && flight?.passenger !== i)) return id;
  }
}

export const echoDuration = 9;

// Only a completed site persists. Leaving a planet cancels its current instrument reading.
export class ColonySurvey {
  echo = 0;
  private vein = '';
  private elapsed = 0;
  private misses = 0;
  private retry = 0;

  get needle() { return .5 - .5 * Math.cos(this.elapsed * 2.55); }
  get margin() { return .21 + .08 * Math.min(3, this.misses); }
  get ready() { return Math.abs(this.needle - .5) <= this.margin; }

  listen(dt: number, scan: boolean, onSpring: boolean) {
    this.echo = scan ? echoDuration : Math.max(0, this.echo - dt);
    if (!onSpring || !this.echo) return false;
    this.echo = 0;
    return true;
  }

  extract(dt: number, site: string, use: boolean) {
    if (site !== this.vein) {
      this.vein = site;
      this.elapsed = this.misses = this.retry = 0;
    }
    if (!site) return;
    const hit = this.ready; // Judge the position drawn on the last frame.
    this.elapsed += dt;
    this.retry = Math.max(0, this.retry - dt);
    if (!use || this.retry) return;
    if (hit) return 'amber';
    this.misses++;
    this.retry = .35;
    return 'warning';
  }
}

