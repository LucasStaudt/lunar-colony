import { FrameStats } from './frameStats.ts';
import { t } from './strings.ts';

/** What the renderer reports about the last frame. */
export interface RenderInfo {
  readonly calls: number;
  readonly triangles: number;
}

/**
 * US-01: the FPS panel (F3, or Opções → Gráficos → Mostrar FPS). A small ink
 * strip in the bottom-right corner. Text updates 4 times a second; while
 * hidden nothing is measured or drawn.
 */
export class PerfOverlay {
  private readonly el: HTMLDivElement;
  private readonly stats = new FrameStats();
  private visible = false;
  private sinceText = 0;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'perf-overlay';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.style.display = 'none';
    parent.append(this.el);
  }

  get shown(): boolean {
    return this.visible;
  }

  setVisible(on: boolean): void {
    this.visible = on;
    this.el.style.display = on ? '' : 'none';
    this.sinceText = 1;
  }

  /** Per rendered frame. `realMs`: wall time since the previous frame. */
  frame(realMs: number, info: RenderInfo, scale = 1): void {
    if (!this.visible) return;
    this.stats.add(realMs);
    this.sinceText += realMs / 1000;
    if (this.sinceText < 0.25) return;
    this.sinceText = 0;
    const s = this.stats;
    const tri = info.triangles >= 1000 ? `${Math.round(info.triangles / 1000)}k` : String(info.triangles);
    this.el.textContent = `${Math.round(s.fps)} FPS · ${s.averageMs.toFixed(1)} ms (${t('perfWorst')} ${s.worstMs.toFixed(0)}) · ${info.calls} draws · ${tri} tri${scale < 1 ? ` · ${t('perfResolution')} ${Math.round(scale * 100)}%` : ''}`;
    this.el.classList.toggle('is-slow', s.fps > 0 && s.fps < 45);
  }

  dispose(): void {
    this.el.remove();
  }
}
