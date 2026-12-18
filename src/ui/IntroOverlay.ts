import { type StringKey, t } from './strings.ts';
import { createLogo } from './logo.ts';

/**
 * Labels and fades for the opening. All timings live in Intro.
 */
export class IntroOverlay {
  private readonly root: HTMLDivElement;
  private readonly black: HTMLDivElement;
  private readonly shot: HTMLDivElement;
  private readonly alarm: HTMLDivElement;
  private readonly white: HTMLDivElement;
  private readonly radio: HTMLDivElement;
  private line: StringKey | null = null;
  private readonly title: HTMLDivElement;
  private readonly skip: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = this.el('div', 'intro', parent);
    this.black = this.el('div', 'intro-black', this.root);
    this.shot = this.el('div', 'intro-shot', this.root);
    this.alarm = this.el('div', 'intro-alarm', this.root);
    this.white = this.el('div', 'intro-white', this.root);
    this.radio = this.el('div', 'intro-radio', this.root);
    this.title = this.el('div', 'intro-title', this.root);
    this.title.append(createLogo());
    this.el('p', '', this.title).textContent = t('introTagline');
    this.skip = this.el('div', 'intro-skip', this.root);
    this.skip.textContent = t('introSkip');
  }

  setShot(key: 'scopeLabel' | 'introLine1' | null): void {
    const label = key ? t(key) : '';
    if (this.shot.textContent === label) return;
    this.shot.textContent = label;
    this.root.classList.toggle('is-scope', key === 'scopeLabel');
  }

  setBlack(opacity: number): void {
    this.black.style.opacity = String(opacity);
  }

  setAlarm(opacity: number): void {
    this.alarm.style.opacity = String(opacity);
  }

  setWhite(opacity: number): void {
    this.white.style.opacity = String(opacity);
  }

  setRadio(line: StringKey | null): void {
    if (line === this.line) return;
    this.line = line;
    this.radio.textContent = line ? t(line) : '';
  }

  setTitle(opacity: number): void {
    this.title.style.opacity = String(opacity);
    this.title.style.transform = `translate(-50%, -50%) scale(${0.96 + opacity * 0.04})`;
  }

  /** "Skip the opening?" — asks before throwing it away. */
  askSkip(asking: boolean): void {
    this.skip.classList.toggle('is-asking', asking);
    this.skip.textContent = asking ? t('introSkipConfirm') : t('introSkip');
  }

  setSkipVisible(visible: boolean): void {
    this.skip.classList.toggle('is-visible', visible);
  }

  dispose(): void {
    this.root.remove();
  }

  private el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (className) e.className = className;
    parent.appendChild(e);
    return e;
  }
}
