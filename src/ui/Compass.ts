import { relativeBearing } from '../progression/signals.ts';
import { t } from './strings.ts';

/** Half of the field of view the strip covers (radians). */
const HALF_SPAN = (75 * Math.PI) / 180;

interface Mark {
  readonly id: string;
  readonly bearing: number;
  readonly el: HTMLDivElement;
  readonly arrivesAt: number;
  readonly expiresAt: number;
}

/**
 * Scanner read-out: a paper strip at the top of the screen. Echoes show
 * direction (relative to where the camera looks) and rough distance only —
 * never what is out there. Times are wall-clock (ms).
 */
export class Compass {
  private readonly root: HTMLDivElement;
  private readonly track: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private marks: Mark[] = [];
  private visibleUntil = 0;
  private statusUntil = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-compass';
    this.track = document.createElement('div');
    this.track.className = 'hud-compass-track';
    this.status = document.createElement('div');
    this.status.className = 'hud-compass-status';
    // Tick marks every 15°, a centre notch.
    for (let deg = -75; deg <= 75; deg += 15) {
      const tick = document.createElement('span');
      tick.className = deg === 0 ? 'hud-compass-tick is-center' : 'hud-compass-tick';
      tick.style.left = `${50 + (deg / 75) * 50}%`;
      this.track.appendChild(tick);
    }
    this.root.append(this.track, this.status);
    parent.appendChild(this.root);
  }

  /** Scan started: show the strip with a sweep. */
  startScan(now: number): void {
    for (const m of this.marks) m.el.remove();
    this.marks = [];
    this.root.classList.remove('is-sweeping');
    void this.root.offsetWidth; // restart the CSS sweep
    this.root.classList.add('is-visible', 'is-sweeping');
    this.setStatus(t('scanPulse'), now + 900);
    this.visibleUntil = now + 2500;
  }

  addEcho(id: string, bearing: number, distance: number, now: number, delayMs: number, lifetimeMs: number): void {
    const el = document.createElement('div');
    el.className = 'hud-compass-mark';
    el.innerHTML = '<span class="hud-compass-diamond"><b>?</b></span><span class="hud-compass-dist"></span>';
    const dist = el.querySelector<HTMLSpanElement>('.hud-compass-dist');
    if (dist) dist.textContent = t('echoDistance', { d: distance });
    this.track.appendChild(el);
    const arrivesAt = now + delayMs;
    const expiresAt = arrivesAt + lifetimeMs;
    this.marks.push({ id, bearing, el, arrivesAt, expiresAt });
    this.visibleUntil = Math.max(this.visibleUntil, expiresAt);
  }

  /** Nothing to find: say so once the sweep is done. */
  showNothing(now: number): void {
    this.setStatus(t('scanNothing'), now + 2600);
    this.visibleUntil = Math.max(this.visibleUntil, now + 2600);
  }

  update(forwardX: number, forwardZ: number, now: number): void {
    if (now > this.statusUntil) this.status.textContent = '';
    for (const m of this.marks) {
      const arrived = now >= m.arrivesAt;
      if (arrived && !m.el.classList.contains('is-on')) m.el.classList.add('is-on');
      const rel = relativeBearing(m.bearing, forwardX, forwardZ);
      const clamped = Math.max(-HALF_SPAN, Math.min(HALF_SPAN, rel));
      m.el.style.left = `${50 + (clamped / HALF_SPAN) * 50}%`;
      m.el.classList.toggle('is-left', rel < -HALF_SPAN);
      m.el.classList.toggle('is-right', rel > HALF_SPAN);
      m.el.classList.toggle('is-fading', now > m.expiresAt - 1500);
      if (now > m.expiresAt) m.el.remove();
    }
    this.marks = this.marks.filter((m) => now <= m.expiresAt);
    if (now > this.visibleUntil && this.marks.length === 0) this.root.classList.remove('is-visible');
  }

  private setStatus(text: string, until: number): void {
    this.status.textContent = text;
    this.statusUntil = until;
  }
}
