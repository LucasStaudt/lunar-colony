/**
 * Expedition report (GAME_DESIGN §2): when the player walks back into the
 * base, compare with the moment they left — what came back, what was found,
 * what it unlocks — and end on the next clue. Pure data in, pure data out.
 */

export interface ExpeditionSnapshot {
  readonly items: Readonly<Record<string, number>>;
  readonly flags: ReadonlySet<string>;
}

export interface ReportUnlock {
  /** Flag that, once set, counts as "unlocked" in a report. */
  readonly flag: string;
  readonly label: string;
}

export interface ExpeditionReport {
  readonly broughtBack: readonly { readonly itemId: string; readonly amount: number }[];
  /** Journal pages / discoveries made during the trip (labels, in order). */
  readonly discovered: readonly string[];
  readonly unlocked: readonly string[];
}

export function buildReport(
  before: ExpeditionSnapshot,
  after: ExpeditionSnapshot,
  discoveries: readonly ReportUnlock[],
  unlocks: readonly ReportUnlock[],
): ExpeditionReport | null {
  const broughtBack = Object.keys(after.items)
    .map((itemId) => ({ itemId, amount: (after.items[itemId] ?? 0) - (before.items[itemId] ?? 0) }))
    .filter((row) => row.amount > 0);
  const isNew = (flag: string): boolean => after.flags.has(flag) && !before.flags.has(flag);
  const discovered = discoveries.filter((d) => isNew(d.flag)).map((d) => d.label);
  const unlocked = unlocks.filter((u) => isNew(u.flag)).map((u) => u.label);
  if (broughtBack.length === 0 && discovered.length === 0 && unlocked.length === 0) return null;
  return { broughtBack, discovered, unlocked };
}

/** Hysteresis so walking along the edge doesn't spam reports. */
export const baseZone = { enterRadius: 10, leaveRadius: 17 } as const;
