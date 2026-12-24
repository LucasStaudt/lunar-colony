import type { SoundMode } from '../audio/AudioEngine.ts';
import { t } from './strings.ts';

/**
 * Says what the M key did to the sound, on any screen (the planets and the
 * fights hide the HUD), and leaves a small reminder up while it is off: it is
 * easy to hit M looking for the map, and the choice is remembered.
 */
export class SoundNote {
  private readonly el = document.createElement('div');
  private timer = 0;

  constructor(container: HTMLElement, mode: SoundMode) {
    this.el.className = 'sound-note';
    this.el.hidden = true;
    container.append(this.el);
    if (mode !== 'all') this.rest(mode);
  }

  show(mode: SoundMode): void {
    window.clearTimeout(this.timer);
    this.el.hidden = false;
    this.el.classList.remove('resting');
    this.el.textContent = t(mode === 'all' ? 'toastSoundOn' : mode === 'sfx' ? 'toastSoundSfx' : 'toastSoundOff');
    this.timer = window.setTimeout(() => this.rest(mode), 3200);
  }

  private rest(mode: SoundMode): void {
    this.el.hidden = mode === 'all';
    this.el.classList.add('resting');
    this.el.textContent = t(mode === 'off' ? 'soundRestOff' : 'soundRestSfx');
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.el.remove();
  }
}
