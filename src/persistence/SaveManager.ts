import { type ParseResult, parseSave, type SaveData } from './SaveSchema.ts';

/** Minimal storage interface (localStorage in the browser, a Map in tests). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'lunar-colony.save';
/** A save that could not be loaded is kept here, never silently deleted. */
export const BROKEN_SAVE_KEY = 'lunar-colony.save.broken';

export type LoadResult = { status: 'none' } | { status: 'loaded'; data: SaveData } | { status: 'rejected'; reason: Exclude<ParseResult, { ok: true }>['reason'] };

/**
 * localStorage persistence: the save is a few KB of JSON, so the simplest
 * store wins (TECHNICAL_ARCHITECTURE §12). Failures never throw into the game.
 */
export class SaveManager {
  private readonly storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null) {
    this.storage = storage;
  }

  load(): LoadResult {
    const text = this.read(SAVE_KEY);
    if (text === null) return { status: 'none' };
    const parsed = parseSave(text);
    if (parsed.ok) return { status: 'loaded', data: parsed.data };
    // Keep the unreadable save aside so a newer build (or a human) can recover it.
    this.write(BROKEN_SAVE_KEY, text);
    this.remove(SAVE_KEY);
    return { status: 'rejected', reason: parsed.reason };
  }

  /** Returns false if the browser refused (private mode, quota…). */
  save(data: SaveData): boolean {
    return this.write(SAVE_KEY, JSON.stringify(data));
  }

  clear(): void {
    this.remove(SAVE_KEY);
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): boolean {
    try {
      if (!this.storage) return false;
      this.storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  private remove(key: string): void {
    try {
      this.storage?.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

/** The browser's localStorage, or null where it is unavailable. */
export function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
