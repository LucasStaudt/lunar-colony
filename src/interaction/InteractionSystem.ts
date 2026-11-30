import type { StringKey } from '../ui/strings.ts';

/** Anything the player can use with the interact key. Pure data. */
export interface Interactable {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Max horizontal distance from the player's feet. */
  readonly range: number;
  /** Verb shown in the prompt, e.g. "Coletar sucata". */
  readonly promptKey: StringKey;
}

export interface Viewer {
  x: number;
  y: number;
  z: number;
  /** Horizontal look direction (unit). */
  viewX: number;
  viewZ: number;
}

/** Height tolerance: can't pick up things far above/below (e.g. from a hull top). */
const MAX_HEIGHT_DIFFERENCE = 2.2;
/** How much objects behind the camera direction are penalised when ranking. */
const BEHIND_PENALTY = 0.6;

/**
 * Picks the single best interactable: in range, at a sensible height,
 * preferring close objects in front of the view direction.
 */
export function findFocus(
  candidates: readonly Interactable[],
  isAvailable: (id: string) => boolean,
  viewer: Readonly<Viewer>,
): Interactable | null {
  let best: Interactable | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const c of candidates) {
    const dx = c.x - viewer.x;
    const dz = c.z - viewer.z;
    const dist = Math.hypot(dx, dz);
    if (dist > c.range || Math.abs(c.y - viewer.y) > MAX_HEIGHT_DIFFERENCE) continue;
    if (!isAvailable(c.id)) continue;

    const facing = dist > 0.001 ? (dx * viewer.viewX + dz * viewer.viewZ) / dist : 1;
    const score = dist * (1 + (1 - facing) * BEHIND_PENALTY);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * A system that owns some interactables. `isAvailable` answers undefined for
 * ids it does not own, and `use` returns false for them, so handlers can be
 * chained without knowing about each other.
 */
export interface InteractionHandler {
  isAvailable(id: string): boolean | undefined;
  use(id: string): boolean;
  /** Prompt override for ids whose verb changes with the story. */
  promptFor?(id: string): StringKey | undefined;
}

/** Asks each handler in turn (first one that owns the id wins). */
export class InteractionRouter {
  private readonly handlers: InteractionHandler[] = [];

  add(...handlers: InteractionHandler[]): void {
    this.handlers.push(...handlers);
  }

  readonly isAvailable = (id: string): boolean => {
    for (const h of this.handlers) {
      const available = h.isAvailable(id);
      if (available !== undefined) return available;
    }
    return false;
  };

  use(id: string): boolean {
    for (const h of this.handlers) if (h.use(id)) return true;
    return false;
  }

  promptFor(id: string, fallback: StringKey): StringKey {
    for (const h of this.handlers) {
      const key = h.promptFor?.(id);
      if (key) return key;
    }
    return fallback;
  }
}
