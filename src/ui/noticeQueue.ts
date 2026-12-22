/**
 * Notice queues for the HUD (card "fila de avisos"). Pure: time comes in as
 * `now` (ms), so the rules are tested in tests/noticeQueue.test.ts.
 *
 * Toasts (the small taped strips):
 * - at most `maxVisible` on screen; the rest wait their turn;
 * - danger before everything else: a danger toast pushes out the oldest
 *   ordinary one instead of waiting;
 * - the same text again does not stack a new strip: it shows "×2" and
 *   stays up longer.
 *
 * Cards (radio messages, discoveries, tips, breakfast):
 * - one at a time; a new one never wipes the current one before it has been
 *   up for `minShowMs` (enough to read the gist); then the next replaces it.
 */

export type ToastKind = 'danger' | 'info';

export interface ToastEntry {
  readonly id: number;
  readonly text: string;
  readonly kind: ToastKind;
  count: number;
  until: number;
}

export const toastConfig = {
  maxVisible: 3,
  durationMs: 1800,
  /** Waiting toasts beyond this drop the oldest ordinary one (it is stale anyway). */
  maxPending: 5,
} as const;

export class ToastQueue {
  readonly visible: ToastEntry[] = [];
  readonly pending: ToastEntry[] = [];
  private nextId = 1;

  /** Adds a toast. Returns true if what is on screen changed. */
  push(text: string, kind: ToastKind, now: number): boolean {
    const shown = this.visible.find((t) => t.text === text);
    if (shown) {
      shown.count++;
      shown.until = now + toastConfig.durationMs;
      return true;
    }
    const waiting = this.pending.find((t) => t.text === text);
    if (waiting) {
      waiting.count++;
      return false;
    }
    const entry: ToastEntry = { id: this.nextId++, text, kind, count: 1, until: 0 };
    if (this.visible.length < toastConfig.maxVisible) {
      this.show(entry, now);
      return true;
    }
    if (kind === 'danger') {
      const oldest = this.visible.find((t) => t.kind !== 'danger');
      if (oldest) {
        this.visible.splice(this.visible.indexOf(oldest), 1);
        this.show(entry, now);
        return true;
      }
    }
    this.pending.push(entry);
    if (this.pending.length > toastConfig.maxPending) {
      const stale = this.pending.findIndex((t) => t.kind !== 'danger');
      this.pending.splice(stale >= 0 ? stale : 0, 1);
    }
    return false;
  }

  /** Expires old toasts and lets waiting ones in (danger first). Returns true on change. */
  update(now: number): boolean {
    let changed = false;
    for (let i = this.visible.length - 1; i >= 0; i--) {
      if (this.visible[i]!.until <= now) {
        this.visible.splice(i, 1);
        changed = true;
      }
    }
    while (this.visible.length < toastConfig.maxVisible && this.pending.length > 0) {
      const danger = this.pending.findIndex((t) => t.kind === 'danger');
      const [next] = this.pending.splice(danger >= 0 ? danger : 0, 1);
      this.show(next!, now);
      changed = true;
    }
    return changed;
  }

  private show(entry: ToastEntry, now: number): void {
    entry.until = now + toastConfig.durationMs;
    this.visible.push(entry);
  }
}

export const cardConfig = {
  /** A card is never replaced before it has been up this long. */
  minShowMs: 4000,
} as const;

export type CardEvent<T> = { show: T; durationMs: number } | { hide: true } | null;

export class CardQueue<T> {
  private current: { item: T; shownAt: number; until: number } | null = null;
  private readonly pending: { item: T; durationMs: number }[] = [];

  get busy(): boolean {
    return this.current !== null;
  }

  get waiting(): number {
    return this.pending.length;
  }

  /** Drop obsolete guidance, including a currently visible instruction. */
  prune(keep: (item: T, waiting: boolean) => boolean): boolean {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (!keep(this.pending[i]!.item, true)) this.pending.splice(i, 1);
    }
    if (!this.current || keep(this.current.item, false)) return false;
    this.dismiss();
    return true;
  }

  /** Queues a card. Returns it when it can show right away (nothing up). */
  push(item: T, durationMs: number, now: number): CardEvent<T> {
    if (!this.current) {
      this.current = { item, shownAt: now, until: now + durationMs };
      return { show: item, durationMs };
    }
    this.pending.push({ item, durationMs });
    return null;
  }

  /** The card was closed from outside (e.g. the player woke up): forget it. */
  dismiss(): void {
    this.current = null;
  }

  /** Per tick: hide the current card when its time is up, or swap in the next one. */
  update(now: number): CardEvent<T> {
    const cur = this.current;
    const next = this.pending[0];
    if (next && (!cur || now - cur.shownAt >= cardConfig.minShowMs)) {
      this.pending.shift();
      this.current = { item: next.item, shownAt: now, until: now + next.durationMs };
      return { show: next.item, durationMs: next.durationMs };
    }
    if (cur && now >= cur.until) {
      this.current = null;
      return { hide: true };
    }
    return null;
  }
}
