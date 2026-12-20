/**
 * Jobs for creatures you brought home (rules only; GAME_DESIGN §13).
 * Saltadores are living moonstone that dig out of the regolith, so:
 *  - digger: stays at the base and digs; what it digs piles up for you;
 *  - carrier: follows you on trips and carries an extra unit of whatever
 *    you collect.
 * (Lookout and defender come with the night attacks; the Fole is its own species.)
 */
export type CompanionRole = 'digger' | 'carrier' | 'lookout' | 'guard';
export const roleLabels={digger:'roleDigger',carrier:'roleCarrier',lookout:'roleLookout',guard:'roleGuard'} as const;

export const roleConfig = {
  /** One digger finds something every this many seconds. */
  digSeconds: 90,
  /** Regolith per find, plus a chance of scrap. */
  digRegolith: 2,
  digScrapChance: 0.25,
  /** The pile stops growing at this many units (come and get it). */
  pileCap: 12,
  /** Carriers help with what you collect within this distance. */
  carrierRange: 14,
  /** At most this many extra units per collection, however many carriers. */
  carrierBonusMax: 2,
} as const;

export interface DigPile {
  regolith: number;
  scrap: number;
  /** Seconds of digging towards the next find. */
  timer: number;
}

export function newPile(): DigPile {
  return { regolith: 0, scrap: 0, timer: 0 };
}

export function pileTotal(p: Readonly<DigPile>): number {
  return p.regolith + p.scrap;
}

/** Diggers work in parallel. Returns how many units were added this step. */
export function tickDig(pile: DigPile, dt: number, diggers: number, random: () => number): number {
  const c = roleConfig;
  if (diggers <= 0) return 0;
  if (pileTotal(pile) >= c.pileCap) {
    pile.timer = 0;
    return 0;
  }
  pile.timer += dt * diggers;
  let added = 0;
  while (pile.timer >= c.digSeconds && pileTotal(pile) < c.pileCap) {
    pile.timer -= c.digSeconds;
    const regolith = Math.min(c.digRegolith, c.pileCap - pileTotal(pile));
    pile.regolith += regolith;
    added += regolith;
    if (random() < c.digScrapChance && pileTotal(pile) < c.pileCap) {
      pile.scrap += 1;
      added += 1;
    }
  }
  if (pileTotal(pile) >= c.pileCap) pile.timer = 0;
  return added;
}

export function nextRole(role: CompanionRole, saltador=false): CompanionRole {
  if(saltador&&role==='carrier')return 'lookout';
  if(saltador&&role==='lookout')return 'guard';
  return role === 'digger' ? 'carrier' : 'digger';
}

/** Extra units for a collection, given how many carriers are close. */
export function carrierBonus(carriersNear: number): number {
  return Math.min(roleConfig.carrierBonusMax, Math.max(0, carriersNear));
}

export function isRole(v: unknown): v is CompanionRole {
  return v === 'digger' || v === 'carrier' || v==='lookout' || v==='guard';
}

/** From a save (anything odd → empty pile). */
export function restorePile(raw: unknown): DigPile {
  const p = newPile();
  if (typeof raw !== 'object' || raw === null) return p;
  const r = raw as Partial<Record<keyof DigPile, unknown>>;
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  p.regolith = Math.floor(num(r.regolith));
  p.scrap = Math.floor(num(r.scrap));
  p.timer = Math.min(roleConfig.digSeconds, num(r.timer));
  // Never more than the cap, even from an edited save.
  while (pileTotal(p) > roleConfig.pileCap) {
    if (p.regolith > 0) p.regolith--;
    else p.scrap--;
  }
  return p;
}
