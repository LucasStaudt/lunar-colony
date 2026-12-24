import type { StringKey } from '../ui/strings.ts';

/**
 * Field journal (diário de campo). Every page is unlocked by a story flag, so
 * the journal is derived from GameState and needs no save data of its own
 * beyond which pages were already seen.
 */

export type JournalTab = 'map' | 'logs' | 'finds' | 'feats';

export interface JournalEntry {
  readonly id: string;
  readonly tab: Exclude<JournalTab, 'map' | 'feats'>;
  readonly flag: string;
  readonly titleKey: StringKey;
  readonly bodyKey: StringKey;
  readonly continued?: StringKey;
}

export function unlockedEntries(entries: readonly JournalEntry[], hasFlag: (flag: string) => boolean, tab?: JournalEntry['tab']): JournalEntry[] {
  return entries.filter((e) => hasFlag(e.flag) && (tab === undefined || e.tab === tab));
}

export function unseenCount(entries: readonly JournalEntry[], hasFlag: (flag: string) => boolean, seen: ReadonlySet<string>): number {
  return unlockedEntries(entries, hasFlag).filter((e) => !seen.has(e.id)).length;
}
