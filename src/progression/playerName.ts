/** Longest name the HUD lines and dialogue were laid out for. */
export const PLAYER_NAME_MAX = 16;

/**
 * Cleans a typed name: drops control characters and markup-ish brackets,
 * collapses whitespace, trims, caps the length (by characters, not bytes).
 * Returns '' when nothing usable is left — the caller picks the default.
 */
export function sanitizePlayerName(raw: string): string {
  const cleaned = raw
    .replace(/[\p{C}<>{}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...cleaned].slice(0, PLAYER_NAME_MAX).join('').trim();
}
