import { clamp, createRandom, fbm, smoothstep } from '../utils/math.ts';
import { terrainGrid } from './terrainGrid.ts';

/**
 * Nívea as a place to explore: about 500 m across, built around weak gravity.
 * A canyon you can jump, a frozen lake with a chamber below it, a seed ship
 * locked in the ice and a peak. Pure data and maths: no Three.js here.
 */
export const nivea = { radius: 250, half: 300, cells: 360 } as const;

/** Saved flags. Never rename. */
export const niveaSites = [
  { id: 'nivea-ship', x: 46, z: -176, reach: 6.5, key: 'niveaShip', promptKey: 'niveaShipUse', log: 'niveaShipLog', gift: 'niveaShipGift' },
  { id: 'nivea-lake', x: -148, z: 34, reach: 4.2, key: 'niveaLake', promptKey: 'niveaLakeUse', log: 'niveaLakeLog', gift: 'niveaLakeGift' },
  { id: 'nivea-mirror', x: 128, z: 132, reach: 4.5, key: 'niveaMirror', promptKey: 'niveaMirrorUse', log: 'niveaMirrorLog', gift: 'niveaMirrorGift' },
] as const;
export type NiveaSite = typeof niveaSites[number];

/** The sheet of ice is walkable; the hole in the middle leads to the chamber. */
export const lake = { x: -148, z: 20, radius: 58, level: -1.2, hole: 8, roof: 34, depth: 17 } as const;
export const canyon = { half: 11, depth: 24 } as const;
/** Centre line of the canyon, west to east. */
export function canyonZ(x: number): number {
  return -96 + 15 * Math.sin(x * 0.021) + 5 * Math.sin(x * 0.057 + 1);
}
/** The floor rises in mounds: from any of them the first jet reaches the rim. */
export function canyonFloor(x: number): number {
  return -canyon.depth + 13 * Math.cos(x * 0.06) ** 2 + 0.8 * Math.sin(x * 0.11);
}
export const ship = { x: 46, z: -176, yaw: 0.7 } as const;
export const peak = { x: 128, z: 132, height: 37, radius: 74 } as const;

/** Ice vents: they blow every few seconds and throw anyone standing on them. */
export const vents = [
  { x: 36, z: -58 }, { x: -52, z: -76 }, { x: -78, z: 24 }, { x: 74, z: 78 }, { x: -20, z: 96 }, { x: 98, z: -30 }, { x: 0, z: -140 },
] as const;
export const ventCycle = 4.5;
export const ventLift = 5.7;
/** 0..1 build-up, then `blow` while the jet is out. */
export function ventPhase(index: number, time: number): { warn: number; blow: boolean } {
  const t = (time + index * 1.3) % ventCycle;
  return { warn: smoothstep(2.2, 3.7, t), blow: t >= 3.7 };
}

/** The gentle ground the colony was built on; unchanged from the first version. */
export function colonyGround(x: number, z: number): number {
  const r = Math.min(1, Math.hypot(x, z) / 18);
  return r * (1.5 * Math.sin(x * 0.17) * Math.cos(z * 0.13) + Math.sin(z * 0.32));
}

function shape(x: number, z: number): number {
  const d = Math.hypot(x, z);
  const wild = smoothstep(44, 78, d);
  let h = colonyGround(x, z) * (1 - 0.55 * wild);
  h += wild * (fbm(x * 0.011 + 3, z * 0.011 - 8, 3) * 24 + fbm(x * 0.045, z * 0.045, 2) * 2.2);
  // Wind-cut terraces towards the south-west.
  const t = fbm(x * 0.017 - 5, z * 0.017 + 2, 2) * 9;
  h += wild * smoothstep(20, 90, z - x * 0.3) * (Math.floor(t) + smoothstep(0.62, 0.95, t - Math.floor(t))) * 1.5;
  // Peak: broad shoulders, a spiral of steps would be too neat; three uneven ledges instead.
  const p = Math.hypot(x - peak.x, z - peak.z) / peak.radius;
  if (p < 1) {
    const rise = (1 - p) ** 1.55 * peak.height;
    // Ribs of rock run down from the top, with gullies between them.
    const turn = Math.atan2(z - peak.z, x - peak.x);
    const rib = Math.abs(Math.sin(turn * 3.5 + 1.3 * fbm(x * 0.03, z * 0.03, 2) + p * 1.4)) - 0.5;
    h += rib * 13 * smoothstep(0.12, 0.34, p) * (1 - smoothstep(0.62, 1, p));
    const ledge = 0.7 * Math.sin(p * 21 + Math.atan2(z - peak.z, x - peak.x) * 1.0);
    h = h * smoothstep(0.35, 1, p) + rise + ledge * smoothstep(0.2, 0.4, p) * (1 - smoothstep(0.75, 1, p));
    h += (peak.height - 3 - h) * (1 - smoothstep(0.03, 0.1, p));
  }
  // Level shelf for the ship, scraped by the crash.
  const s = Math.hypot(x - ship.x, z - ship.z);
  h += (2 - h) * (1 - smoothstep(16, 36, s));
  // Lake: flat sheet, or the chamber floor straight below it.
  const l = Math.hypot(x - lake.x, z - lake.z);
  h += (lake.level + 0.05 - h) * (1 - smoothstep(lake.radius, lake.radius + 22, l));
  // Canyon with sheer blue walls; it fades out before the horizon.
  const c = Math.abs(z - canyonZ(x)) + 1.6 * fbm(x * 0.09, z * 0.09, 2);
  const open = 1 - smoothstep(172, 206, Math.abs(x));
  h += (canyonFloor(x) - h) * open * (1 - smoothstep(canyon.half - 3.5, canyon.half + 1, c));
  // A wall of ice closes the horizon.
  h += smoothstep(nivea.radius - 4, nivea.radius + 26, d) * (26 + 14 * fbm(x * 0.03, z * 0.03, 2));
  return h;
}

const sample = terrainGrid(nivea.half, nivea.cells, shape);
/** What the ground mesh shows: collision reads the very same triangles. */
export const niveaGround = sample.at;
export const niveaVertex = sample.vertex;

/** Chamber floor: a bowl with a mound under the hole, so the way out is in reach. */
export function chamberFloor(l: number): number {
  const wall = smoothstep(lake.roof - 8, lake.roof, l);
  return lake.level - lake.depth + 7 * (1 - smoothstep(2, 9, l)) + wall * (lake.depth - 1.2);
}
export const lakeDistance = (x: number, z: number): number => Math.hypot(x - lake.x, z - lake.z);

/** Ground for a body at height `y`: under the ice sheet it is the chamber floor. */
export function niveaHeight(x: number, z: number, y = Infinity): number {
  const l = lakeDistance(x, z);
  if (l < lake.hole) return chamberFloor(l);
  if (l < lake.roof && y < lake.level - 1) return chamberFloor(l);
  return niveaGround(x, z);
}
/** Lowest point of the ice above a body in the chamber (Infinity outside it). */
export function niveaCeiling(x: number, z: number, y: number): number {
  const l = lakeDistance(x, z);
  return l >= lake.hole && l < lake.roof && y < lake.level - 1 ? lake.level - 0.7 : Infinity;
}

export interface Spire { readonly x: number; readonly z: number; readonly radius: number; readonly height: number; readonly tilt: number }
/** Groves of ice spires: cover, landmarks and stepping stones. Fixed seed. */
export const spires: readonly Spire[] = (() => {
  const random = createRandom(5120), out: Spire[] = [];
  const groves = [[70, -50], [-60, -44], [-40, -140], [110, -140], [-100, 96], [30, 118], [150, 20], [-170, -60], [-30, 190], [190, -80], [60, 200], [-190, 110], [-110, -180]] as const;
  for (const [gx, gz] of groves) {
    for (let i = 0; i < 13; i++) {
      const a = random() * Math.PI * 2, d = 4 + random() * 23;
      const x = gx + Math.sin(a) * d, z = gz + Math.cos(a) * d;
      const radius = 0.9 + random() * 1.7, height = radius * (2.4 + random() * 3.4);
      if (Math.hypot(x, z) < 50 || Math.hypot(x, z) > nivea.radius - 8) continue;
      if (Math.abs(z - canyonZ(x)) < canyon.half + 5 && Math.abs(x) < 206) continue;
      if (lakeDistance(x, z) < lake.radius + 4 || Math.hypot(x - ship.x, z - ship.z) < 27) continue;
      if (vents.some((v) => Math.hypot(v.x - x, v.z - z) < 7) || Math.hypot(x - peak.x, z - peak.z) < 24) continue;
      if (out.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + radius + 1.2)) continue;
      out.push({ x, z, radius, height, tilt: (random() - 0.5) * 0.2 });
    }
  }
  return out;
})();

export interface Crag { readonly x: number; readonly z: number; readonly size: number; readonly yaw: number }
/** Slabs of ice pushed up along the canyon, round the lake and on the flanks of the peak. Fixed seed. */
export const crags: readonly Crag[] = (() => {
  const random = createRandom(7331), out: Crag[] = [];
  const add = (x: number, z: number, size: number): void => {
    if (Math.hypot(x, z) < 34 || Math.hypot(x, z) > nivea.radius - 6) return;
    if (vents.some((v) => Math.hypot(v.x - x, v.z - z) < 8) || niveaSites.some((s) => Math.hypot(s.x - x, s.z - z) < 11)) return;
    if (Math.hypot(x - ship.x, z - ship.z) < 11 || spires.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + size + 1.5) || out.some((o) => Math.hypot(o.x - x, o.z - z) < o.size + size + 2)) return;
    out.push({ x, z, size, yaw: random() * 6.28 });
  };
  for (let x = -190; x <= 190; x += 13) for (const side of [-1, 1]) if (random() < 0.62) add(x + random() * 6, canyonZ(x) + side * (canyon.half + 5 + random() * 4), 1 + random() * 1.7);
  for (let i = 0; i < 20; i++) { const a = i * 0.314 + random() * 0.2; add(lake.x + Math.sin(a) * (lake.radius + 6 + random() * 9), lake.z + Math.cos(a) * (lake.radius + 6 + random() * 9), 1.2 + random() * 1.8); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 20 + i * 1.45; add(peak.x + Math.sin(a) * r, peak.z + Math.cos(a) * r, 1.3 + random() * 2.4); }
  for (let i = 0; i < 46; i++) { const a = random() * 6.28, d = 60 + random() * 175; const x = Math.sin(a) * d, z = Math.cos(a) * d; if (lakeDistance(x, z) > lake.radius + 5 && Math.abs(z - canyonZ(x)) > canyon.half + 5) add(x, z, 0.8 + random() * 1.5); }
  return out;
})();

/** Which named place a point belongs to, for the arrival line. */
export function niveaPlace(x: number, z: number, y: number): 'niveaCanyon' | 'niveaChamber' | NiveaSite['key'] | undefined {
  const l = lakeDistance(x, z);
  if (l < lake.roof && y < lake.level - 3) return 'niveaChamber';
  if (l < lake.radius + 4) return 'niveaLake';
  if (Math.hypot(x - ship.x, z - ship.z) < 34) return 'niveaShip';
  if (Math.hypot(x - peak.x, z - peak.z) < 46) return 'niveaMirror';
  if (Math.abs(z - canyonZ(x)) < canyon.half + 7 && Math.abs(x) < 190) return 'niveaCanyon';
  return undefined;
}

/** 0..1 shares of deep blue and of fresh snow, for the ground paint. */
export function niveaPaint(x: number, z: number, h: number): { deep: number; snow: number; sheet: number } {
  const c = Math.abs(z - canyonZ(x));
  const deep = clamp((0.4 - h) / 7, 0, 1) * (1 - smoothstep(14, 20, c));
  const snow = clamp(smoothstep(4, 20, h) + 0.5 * smoothstep(0.02, 0.2, fbm(x * 0.03 + 9, z * 0.03, 3)), 0, 1);
  return { deep, snow, sheet: 1 - smoothstep(lake.radius - 2, lake.radius + 3, lakeDistance(x, z)) };
}
