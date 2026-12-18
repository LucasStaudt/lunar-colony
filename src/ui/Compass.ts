import { relativeBearing } from '../progression/signals.ts';
import { t } from './strings.ts';

interface Mark {
  readonly id: string;
  readonly bearing: number;
  readonly distance:number;
  readonly el: HTMLDivElement;
  readonly arrivesAt: number;
  readonly expiresAt: number;
}

/**
 * The bearing follows camera rotation. Each echo is a snapshot at scan time.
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
    this.root.append(this.track, this.status);
    parent.appendChild(this.root);
  }

  /** Scan started: show the radar with a sweep. */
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
    el.innerHTML = '<span class="hud-compass-dist"></span>';
    const dist = el.querySelector<HTMLSpanElement>('.hud-compass-dist');
    if (dist) dist.textContent = t('echoDistance', { d: distance });
    this.track.appendChild(el);
    const arrivesAt = now + delayMs;
    const expiresAt = arrivesAt + lifetimeMs;
    this.marks.push({ id, bearing, distance, el, arrivesAt, expiresAt });
    this.visibleUntil = Math.max(this.visibleUntil, expiresAt);
  }

  /** Nothing to find: say so once the sweep is done. */
  showNothing(now: number): void {
    this.setStatus(t('scanNothing'), now + 2600);
    this.visibleUntil = Math.max(this.visibleUntil, now + 2600);
  }

  update(forwardX: number, forwardZ: number, now: number): void {
    if (now > this.statusUntil) this.status.textContent = '';
    let closest:Mark|undefined;
    let best=Infinity;
    for (const m of this.marks) {
      const arrived = now >= m.arrivesAt;
      if (arrived && !m.el.classList.contains('is-on')) m.el.classList.add('is-on');
      const rel = relativeBearing(m.bearing, forwardX, forwardZ);
      if(arrived&&now<m.expiresAt&&Math.abs(rel)<best){
        best=Math.abs(rel);closest=m;
      }
      const radius=15+25*Math.min(1,Math.sqrt(m.distance/125));
      m.el.style.left=(50+Math.sin(rel)*radius)+'%';
      m.el.style.top=(50-Math.cos(rel)*radius)+'%';
      m.el.classList.toggle('is-fading', now > m.expiresAt - 1500);
      if (now > m.expiresAt) m.el.remove();
    }
    for(const m of this.marks)m.el.classList.toggle('is-selected',m===closest);
    this.marks = this.marks.filter((m) => now <= m.expiresAt);
    if (now > this.visibleUntil && this.marks.length === 0) this.root.classList.remove('is-visible');
  }

  private setStatus(text: string, until: number): void {
    this.status.textContent = text;
    this.statusUntil = until;
  }
}
