import { t } from './strings.ts';
import { createLogo } from './logo.ts';

/**
 * DOM layers for the opening: black "mission log" screen with typed lines,
 * red alarm flashes, a white impact flash, and the title card. Driven by
 * Intro (times in seconds); owns no timing of its own.
 */
export class IntroOverlay {
  private readonly root: HTMLDivElement;
  private readonly black: HTMLDivElement;
  private readonly lines: HTMLDivElement[] = [];
  private readonly alarm: HTMLDivElement;
  private readonly white: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly skip: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = this.el('div', 'intro', parent);
    this.black = this.el('div', 'intro-black', this.root);
    const log = this.el('div', 'intro-log', this.black);
    for (const key of ['introLine1', 'introLine2', 'introLine3'] as const) {
      const line = this.el('div', 'intro-line', log);
      line.textContent = t(key);
      this.lines.push(line);
    }
    const alarmLine = this.el('div', 'intro-line is-alarm', log);
    alarmLine.textContent = t('introAlarm');
    this.lines.push(alarmLine);
    this.alarm = this.el('div', 'intro-alarm', this.root);
    this.white = this.el('div', 'intro-white', this.root);
    this.title = this.el('div', 'intro-title', this.root);
    this.title.append(createLogo());
    this.el('p', '', this.title).textContent = t('introTagline');
    this.skip = this.el('div', 'intro-skip', this.root);
    this.skip.textContent = t('introSkip');
  }

  /** How much of each log line is visible (0..1), typewriter style. */
  setLine(index: number, progress: number): void {
    const line = this.lines[index];
    if (!line) return;
    line.style.opacity = progress > 0 ? '1' : '0';
    line.style.clipPath = `inset(0 ${(1 - Math.min(1, progress)) * 100}% 0 0)`;
  }

  setBlack(opacity: number): void {
    this.black.style.opacity = String(opacity);
  }

  setLogVisible(visible: boolean): void {
    this.black.classList.toggle('hide-log', !visible);
  }

  setAlarm(opacity: number, shake: number): void {
    this.alarm.style.opacity = String(opacity);
    this.black.style.transform = shake > 0 ? `translate(${(Math.random() - 0.5) * shake}px, ${(Math.random() - 0.5) * shake}px)` : '';
  }

  setWhite(opacity: number): void {
    this.white.style.opacity = String(opacity);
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
