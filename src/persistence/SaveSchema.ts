import {readNetwork} from '../colony/freight.ts';
import { type BuildingId, buildingDefinitions } from '../colony/buildingDefinitions.ts';
import type { PlacedBuilding } from '../colony/ColonyState.ts';
import type { GameState } from '../core/GameState.ts';
import { sanitizePlayerName } from '../progression/playerName.ts';
import { worldData } from '../world/worldData.ts';

/**
 * Versioned save format (TECHNICAL_ARCHITECTURE §12). Only plain data — no
 * Three.js objects. GameState is the single source of truth; the "world"
 * part holds the few live things that are not in GameState (player body,
 * Pulsador charges, Sally, loose props).
 */
export const SAVE_VERSION = 1;

export interface SavedVec {
  x: number;
  y: number;
  z: number;
}

export interface WorldSnapshot {
  player: SavedVec & { facing: number };
  pulsador: { charges: number; maxCharges: number };
  survivor: { mode: string; x: number; z: number } | null;
  props: (SavedVec & { id: string })[];
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  savedAt: string;
  inventory: ({ itemId: string; quantity: number } | null)[];
  flags: string[];
  nodes: [string, number][];
  buildings: PlacedBuilding[];
  scanHints: [string, { x: number; z: number; radius: number }][];
  journalSeen: string[];
  visitedCells: number[];
  /** Added after v1 shipped; optional so older v1 saves still load. */
  playerName?: string;
  gridCharge?:number;
  stores?:unknown;
  network?:unknown;
  /** Day clock (added after v1; optional, checked by restoreClock). */
  clock?: { time: number; nights: number; lightSeconds?: number };
  /** Creatures (added after v1; optional, checked by CreatureSystem.restore). */
  creatures?: unknown;
  /** Guga and Lucia mid-escort (added after v1; optional). */
  expedition?: unknown;
  /** Greenhouse beds (added after v1; optional, checked by restoreFarm). */
  farm?: unknown;
  /** Canteen pantry (added after v1; optional, checked by restorePantry). */
  canteen?: unknown;
  /** Suit air (added after v1; optional, checked by restoreAir). */
  suit?: unknown;
  /** Companion jobs: the diggers' pile (added after v1; optional, checked by restorePile). */
  jobs?: unknown;
  /** Meteor countdown and fragments on the ground (added after v1; optional, checked by restoreMeteors). */
  meteors?: unknown;
  /** The rover: stuck/parked, where (added after v1; optional, checked by RoverSystem.restore). */
  rover?: unknown;
  world: WorldSnapshot;
}

/** The optional parts of a save, each owned and validated by its system. */
export interface SaveExtras {
  clock?: { time: number; nights: number; lightSeconds?: number };
  creatures?: unknown;
  expedition?: unknown;
  farm?: unknown;
  canteen?: unknown;
  suit?: unknown;
  jobs?: unknown;
  meteors?: unknown;
  rover?: unknown;
}

export function createSave(state: GameState, world: WorldSnapshot, now = new Date(), extras: SaveExtras = {}): SaveData {
  const { clock, creatures, expedition, farm, canteen, suit, jobs, meteors, rover } = extras;
  return {
    version: SAVE_VERSION,
    savedAt: now.toISOString(),
    inventory: state.inventory.getSlots().map((s) => (s ? { itemId: s.itemId, quantity: s.quantity } : null)),
    flags: [...state.flagSnapshot()].sort(),
    nodes: state.nodeEntries(),
    buildings: [...state.colony.all()],
    scanHints: [...state.scanHints.entries()],
    journalSeen: [...state.journalSeen],
    visitedCells: [...state.visitedCells],
    playerName: state.playerName,
    gridCharge:state.gridCharge,
    stores:{...state.stores},
    network:readNetwork(state,state.network),
    ...(clock ? { clock: { time: clock.time, nights: clock.nights, ...(clock.lightSeconds ? { lightSeconds:clock.lightSeconds } : {}) } } : {}),
    ...(creatures !== undefined ? { creatures } : {}),
    ...(expedition !== undefined ? { expedition } : {}),
    ...(farm !== undefined ? { farm } : {}),
    ...(canteen !== undefined ? { canteen } : {}),
    ...(suit !== undefined ? { suit } : {}),
    ...(jobs !== undefined ? { jobs } : {}),
    ...(meteors !== undefined ? { meteors } : {}),
    ...(rover !== undefined ? { rover } : {}),
    world,
  };
}

export type ParseResult = { ok: true; data: SaveData } | { ok: false; reason: 'invalid-json' | 'wrong-shape' | 'newer-version' | 'older-version' };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isVec = (v: unknown): boolean => isObj(v) && isNum(v.x) && isNum(v.y) && isNum(v.z);

/**
 * Parses and validates a save. Never throws. Unknown/extra entries inside a
 * well-formed save are filtered later (applySave); a broken shape is refused.
 */
export function parseSave(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  if (!isObj(raw) || !isNum(raw.version)) return { ok: false, reason: 'wrong-shape' };
  if (raw.version > SAVE_VERSION) return { ok: false, reason: 'newer-version' };
  // Future: migrate older versions here, one step at a time (v1 → v2 → …).
  if (raw.version < SAVE_VERSION) return { ok: false, reason: 'older-version' };

  const w = raw.world;
  const shapeOk =
    Array.isArray(raw.inventory) &&
    Array.isArray(raw.flags) &&
    raw.flags.every(isStr) &&
    Array.isArray(raw.nodes) &&
    Array.isArray(raw.buildings) &&
    Array.isArray(raw.scanHints) &&
    Array.isArray(raw.journalSeen) &&
    Array.isArray(raw.visitedCells) &&
    isObj(w) &&
    isVec(w.player) &&
    isNum((w.player as Record<string, unknown>).facing) &&
    isObj(w.pulsador) &&
    isNum(w.pulsador.charges) &&
    isNum(w.pulsador.maxCharges) &&
    Array.isArray(w.props);
  if (!shapeOk) return { ok: false, reason: 'wrong-shape' };
  return { ok: true, data: migrateLegacyKeys(raw as unknown as SaveData) };
}

/**
 * Keys renamed on 18/12/2026, when the crew got new names (Mae/Peggy →
 * Anne, Yuri → Guga, Valentina/Christina → Lucia). Saves from before that
 * still use the old keys; they are read under the new ones here, so the
 * player keeps Anne's rescue, her journal pages and the escort positions.
 * Rule from now on: a rename changes only the text in strings.ts.
 */
export const legacyIds: Readonly<Record<string, string>> = {
  'flag-mae-free': 'flag-Anne-free',
  'flag-mae-home': 'flag-Anne-home',
  'log-mae': 'log-Anne',
  'find-mae': 'find-Anne',
};
const legacyFields: Readonly<Record<string, string>> = { yuri: 'Guga', valentina: 'Lucia', mae: 'Anne' };

export function migrateLegacyKeys(data: SaveData): SaveData {
  const rename = (id: string): string => legacyIds[id] ?? id;
  const unique = (list: string[]): string[] => [...new Set(list.map((id) => (isStr(id) ? rename(id) : id)))];
  const out: SaveData = { ...data, flags: unique(data.flags), journalSeen: unique(data.journalSeen) };
  const fields = (o: unknown): unknown => {
    if (!isObj(o)) return o;
    const copy: Record<string, unknown> = { ...o };
    for (const [from, to] of Object.entries(legacyFields)) {
      if (from in copy && !(to in copy)) copy[to] = copy[from];
      delete copy[from];
    }
    return copy;
  };
  if (data.expedition !== undefined) out.expedition = fields(data.expedition);
  if (isObj(data.canteen) && Array.isArray(data.canteen.hungry)) {
    out.canteen = { ...data.canteen, hungry: data.canteen.hungry.map((id) => (isStr(id) ? (legacyFields[id] ?? id) : id)) };
  }
  return out;
}

/**
 * Writes a parsed save into a *fresh* GameState. Filters anything that no
 * longer exists in the game data (removed items/nodes/pads) and never adds a
 * building twice or two buildings on one pad.
 */
export function applySave(state: GameState, data: SaveData): void {
  state.inventory.restoreSlots(data.inventory.filter((s) => s === null || (isObj(s) && isStr(s.itemId) && isNum(s.quantity))));
  for (const f of data.flags) state.setFlag(f);
  for (const entry of data.nodes) {
    if (!Array.isArray(entry) || !isStr(entry[0]) || !isNum(entry[1])) continue;
    state.setRemaining(entry[0], Math.max(0, Math.floor(entry[1])));
  }
  const pads = new Set<string>(worldData.buildPads.map((p) => p.id));
  for (const b of data.buildings) {
    if (!isObj(b) || !isStr(b.id) || !isStr(b.padId) || !(b.definitionId in buildingDefinitions)) continue;
    if (!pads.has(b.padId) || state.colony.onPad(b.padId) || state.colony.all().some((x) => x.id === b.id)) continue;
    const rotation = [0, 1, 2, 3].includes(b.rotation) ? b.rotation : 0;
    state.colony.add({ id: b.id, definitionId: b.definitionId as BuildingId, padId: b.padId, rotation });
  }
  for (const entry of data.scanHints) {
    if (!Array.isArray(entry) || !isStr(entry[0]) || !isObj(entry[1])) continue;
    const h = entry[1];
    if (isNum(h.x) && isNum(h.z) && isNum(h.radius)) state.scanHints.set(entry[0], { x: h.x, z: h.z, radius: h.radius });
  }
  for (const id of data.journalSeen) if (isStr(id)) state.journalSeen.add(id);
  for (const c of data.visitedCells) if (isNum(c)) state.visitedCells.add(c);
  state.stores=readStores(data.stores);
  state.network=readNetwork(state,data.network);
  if(isNum(data.gridCharge))state.gridCharge=Math.min(6,Math.max(0,data.gridCharge));
  if (isStr(data.playerName)) state.playerName = sanitizePlayerName(data.playerName);
}

import {readStores} from '../colony/shifts.ts';
