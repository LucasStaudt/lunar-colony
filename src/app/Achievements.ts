import { achievements, claim, earned, platinum } from '../progression/achievements.ts';
import { t } from '../ui/strings.ts';
import type { GameServices } from './services.ts';

/** Several at once (an old save catching up) become one notice. */
const TOGETHER = 3;

/**
 * Watches for achievements and shows them one at a time, when nothing else is
 * being said. Each one is also announced as a `moonhold:achievement` window
 * event with its id: that is where a store wrapper (Steam) plugs in.
 */
export class Achievements {
  private readonly host: GameServices;
  private readonly queue: { title: string; detail: string }[] = [];
  private wait = 1.5;
  private showing = 0;

  constructor(host: GameServices) {
    this.host = host;
  }

  update(dt: number): void {
    this.showing = Math.max(0, this.showing - dt);
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.7;
      const { state } = this.host, fresh = claim(state);
      for (const a of fresh) window.dispatchEvent(new CustomEvent('moonhold:achievement', { detail: { id: a.id } }));
      const top = fresh.find((a) => a.id === platinum.id);
      if (fresh.length > TOGETHER) this.queue.push({ title: t('achSeveral', { n: fresh.length }), detail: t('achSeveralDetail') });
      else for (const a of fresh) if (a !== top) this.queue.push({ title: t(a.titleKey), detail: t(a.detailKey) });
      if (top) this.queue.push({ title: t(top.titleKey), detail: t(top.detailKey) });
    }
    const { hud } = this.host;
    if (this.queue.length === 0 || this.showing > 0 || hud.cardBusy) return;
    const next = this.queue.shift()!, done = achievements.filter((a) => earned(this.host.state, a)).length;
    this.showing = 5.6;
    hud.showAchievement(next.title, next.detail, t('achCount', { have: done, need: achievements.length }));
    this.host.sound('discovery');
  }
}
