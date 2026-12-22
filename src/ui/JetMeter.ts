import { t } from './strings.ts';

/**
 * Energy of the jetpack: a label, a number and a bar thick enough to read out
 * of the corner of the eye. The same meter on the Moon and on every planet.
 */
export class JetMeter {
  readonly root = document.createElement('div');
  private readonly label = document.createElement('span');
  private readonly value = document.createElement('b');
  private readonly fill = document.createElement('i');
  private shown = '';

  constructor() {
    this.root.className = 'jet-fuel';
    this.root.hidden = true;
    const bar = document.createElement('div');
    bar.className = 'jet-fuel-bar';
    bar.append(this.fill);
    this.root.append(this.label, this.value, bar);
  }

  /** `null` hides it. */
  set(energy: number | null, recharging: boolean): void {
    this.root.hidden = energy === null;
    if (energy === null) return;
    const percent = Math.round(Math.max(0, Math.min(1, energy)) * 100);
    const state = percent === 0 ? 'empty' : recharging ? 'filling' : percent < 20 ? 'low' : percent < 52 ? 'mid' : 'full';
    const key = percent + state;
    if (key === this.shown) return;
    this.shown = key;
    this.root.dataset['state'] = state;
    this.label.textContent = t(state === 'filling' ? 'jetFilling' : 'jetEnergy');
    this.value.textContent = percent + '%';
    this.fill.style.width = percent + '%';
  }
}
