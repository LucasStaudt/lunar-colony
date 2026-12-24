import { browserStorage, type LoadResult, SaveManager } from '../../persistence/SaveManager.ts';
import type { SaveData } from '../../persistence/SaveSchema.ts';
import type { HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';

/** Quiet save every this many seconds (keeps the position). */
const QUIET_SAVE_SECONDS = 20;

export interface AutoSaveHost {
  readonly hud: HUD;
  /** The full save, built from the live game. */
  snapshot(): SaveData;
  /** Changes when something worth keeping happened (not just walking around). */
  progressSignature(): string;
}

/**
 * When to write the save: right after progress (with a small "Saved" tag),
 * quietly every 20 s, and when the tab is hidden or closed. The format lives
 * in persistence/SaveSchema.ts.
 */
export class AutoSave {
  private readonly saves = new SaveManager(browserStorage());
  private timer = 0;
  private lastSignature = '';
  private failedShown = false;
  /** Chapter shortcuts and "Novo jogo" must never write. */
  disabled = false;
  /** Naming and the opening are not progress: a save there would skip the opening next time. */
  opening: () => boolean = () => false;

  private readonly host: AutoSaveHost;

  constructor(host: AutoSaveHost) {
    this.host = host;
    window.addEventListener('pagehide', this.saveNow);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  load(): LoadResult {
    return this.saves.load();
  }

  /** Remember the current progress as already saved (after loading). */
  markSaved(): void {
    this.lastSignature = this.host.progressSignature();
  }

  readonly saveNow = (): void => {
    if (this.disabled || this.opening()) return;
    const ok = this.saves.save(this.host.snapshot());
    if (!ok && !this.failedShown) {
      this.failedShown = true;
      this.host.hud.showToast(t('saveFailed'), 'warning');
    }
  };

  update(realDelta: number): void {
    if (this.opening()) return;
    this.timer += realDelta;
    if (this.timer < 1) return;
    const signature = this.host.progressSignature();
    const progressed = signature !== this.lastSignature;
    if (!progressed && this.timer < QUIET_SAVE_SECONDS) return;
    this.timer = 0;
    this.lastSignature = signature;
    this.saveNow();
    if (progressed && !this.failedShown) this.host.hud.flashSaved();
  }

  /** "Novo jogo": erase the save and start over from a clean page. */
  newGame(): void {
    this.disabled = true;
    this.saves.clear();
    window.location.reload();
  }

  dispose(): void {
    window.removeEventListener('pagehide', this.saveNow);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private readonly onVisibility = (): void => {
    if (document.visibilityState === 'hidden') this.saveNow();
  };
}
