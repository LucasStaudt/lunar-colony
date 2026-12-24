/**
 * The canteen (refeitório): the potatoes from the greenhouse become meals.
 * Pure rules (no Three.js), tested in tests/canteen.test.ts.
 *
 * - Potatoes put in the pantry become meals (1 potato = 1 meal).
 * - At every dawn each resident eats one meal, in a fixed order.
 * - A fed resident does their bit for the colony that day (a small daily
 *   share of materials). A hungry one works slowly: no share that day.
 *   Nobody dies or leaves: hunger costs progress, never people.
 */
import type { ItemId } from '../inventory/itemDefinitions.ts';

export type ResidentId = 'sally' | 'Lucia' | 'Guga' | 'Anne';

/** Who is at home, and in which order they are served. */
export const residentOrder: readonly ResidentId[] = ['sally', 'Lucia', 'Guga', 'Anne'];

/** What each fed resident brings in at dawn. */
export const residentShare: Readonly<Record<ResidentId, readonly { itemId: ItemId; quantity: number }[]>> = {
  // The engineer fixes salvage overnight.
  sally: [{ itemId: 'item-scrap', quantity: 2 }],
  // Lucia sieves regolith while her ankle heals.
  Lucia: [{ itemId: 'item-regolith', quantity: 2 }],
  // Guga goes over the crater edge and brings a bit of everything.
  Guga: [
    { itemId: 'item-scrap', quantity: 1 },
    { itemId: 'item-regolith', quantity: 1 },
  ],
  // Anne keeps the gene bank going: one more seed.
  Anne: [{ itemId: 'item-seed-potato', quantity: 1 }],
};

export const canteenConfig = {
  /** Meals one potato makes. */
  mealsPerPotato: 1,
  /** Pantry limit (keeps the number readable). */
  maxMeals: 99,
} as const;

export interface Pantry {
  meals: number;
  /** Who went hungry at the last breakfast (shown on the canteen and its card). */
  hungry: ResidentId[];
  /** Breakfasts served so far. */
  served: number;
}

export function newPantry(): Pantry {
  return { meals: 0, hungry: [], served: 0 };
}

/** Puts potatoes in the pantry. Returns how many went in (it may be full). */
export function stock(pantry: Pantry, potatoes: number): number {
  const room = Math.floor((canteenConfig.maxMeals - pantry.meals) / canteenConfig.mealsPerPotato);
  const taken = Math.max(0, Math.min(Math.floor(potatoes), room));
  pantry.meals += taken * canteenConfig.mealsPerPotato;
  return taken;
}

export interface Breakfast {
  readonly fed: ResidentId[];
  readonly hungry: ResidentId[];
  /** Everything the fed residents brought in, summed per item. */
  readonly share: { itemId: ItemId; quantity: number }[];
}

/** Dawn: everyone at home eats, in order, while there is food. */
export function serveBreakfast(pantry: Pantry, residents: readonly ResidentId[], helpings = 1): Breakfast {
  const fed: ResidentId[] = [];
  const hungry: ResidentId[] = [];
  const totals = new Map<ItemId, number>();
  for (const id of residentOrder) {
    if (!residents.includes(id)) continue;
    if (pantry.meals > 0) {
      pantry.meals--;
      fed.push(id);
      for (const s of residentShare[id]) totals.set(s.itemId, (totals.get(s.itemId) ?? 0) + s.quantity * helpings);
    } else hungry.push(id);
  }
  pantry.hungry = hungry;
  if (fed.length + hungry.length > 0) pantry.served++;
  return { fed, hungry, share: [...totals].map(([itemId, quantity]) => ({ itemId, quantity })) };
}

/** Whole days of food left for this many residents. */
export function daysOfFood(pantry: Pantry, residents: number): number {
  return residents > 0 ? Math.floor(pantry.meals / residents) : 0;
}

/** Loading: anything malformed becomes an empty pantry. */
export function restorePantry(raw: unknown): Pantry {
  const p = newPantry();
  if (typeof raw !== 'object' || raw === null) return p;
  const r = raw as { meals?: unknown; hungry?: unknown; served?: unknown };
  if (typeof r.meals === 'number' && Number.isFinite(r.meals)) p.meals = Math.max(0, Math.min(canteenConfig.maxMeals, Math.floor(r.meals)));
  if (Array.isArray(r.hungry)) p.hungry = r.hungry.filter((h): h is ResidentId => residentOrder.includes(h as ResidentId));
  if (typeof r.served === 'number' && Number.isFinite(r.served)) p.served = Math.max(0, Math.floor(r.served));
  return p;
}
