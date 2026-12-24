import { clamp, createRandom, fbm, smoothstep } from '../utils/math.ts';
import { terrainGrid } from './terrainGrid.ts';

/**
 * Véspera as a place to explore: about 500 m of dunes, mesas and embers under
 * strong gravity. Distance is crossed by rover, height in ledges by jet. The
 * opposite of Nívea on purpose. Pure data and maths: no Three.js here.
 */
export const vesper = { radius: 250, half: 300, cells: 360 } as const;

/** Saved flags. Never rename. */
export const vesperSites = [
  { id: 'vesper-forge', x: -29.5, z: -135, reach: 4.5, key: 'vesperForge', promptKey: 'vesperForgeUse', log: 'vesperForgeLog', gift: 'vesperForgeGift' },
  { id: 'vesper-wind', x: -138, z: 98, reach: 4.5, key: 'vesperWind', promptKey: 'vesperWindUse', log: 'vesperWindLog', gift: 'vesperWindGift' },
  { id: 'vesper-bones', x: 190, z: 62, reach: 5, key: 'vesperBones', promptKey: 'vesperBonesUse', log: 'vesperBonesLog', gift: 'vesperBonesGift' },
] as const;
export type VesperSite = typeof vesperSites[number];

/** Where the crew parks the rover: beside the arch, nose to the open desert. */
export const garage = { x: 7.5, z: -2.5, yaw: 2.5 } as const;

/** The tunnel runs north to south under the largest mesa, wide enough to drive. */
export const tunnel = { from: -186, to: -84, floor: 0.6 } as const;
export const tunnelX = (z: number): number => -20 + 7 * Math.sin((z + 135) * 0.045);
const hall = (z: number): number => Math.exp(-(((z + 135) / 12) ** 2));
export const tunnelHalf = (z: number): number => 6.5 + 6.5 * hall(z);
export const tunnelTop = (z: number): number => 8.5 + 4 * hall(z);
/** True for a body inside the rock, not one standing on the mesa above. */
export function inTunnel(x: number, z: number, y: number): boolean {
  return z > tunnel.from && z < tunnel.to && Math.abs(x - tunnelX(z)) < tunnelHalf(z) && y < tunnel.floor + tunnelTop(z);
}

export interface Mesa { readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly h: number }
/** Broad flat tops. The stair in the west is four of them, one on the other. */
export const mesas: readonly Mesa[] = [
  { x: -20, z: -135, rx: 74, rz: 38, h: 25 },
  { x: -138, z: 98, rx: 66, rz: 60, h: 8.5 }, { x: -138, z: 98, rx: 46, rz: 42, h: 9 }, { x: -138, z: 98, rx: 28, rz: 26, h: 9.5 }, { x: -138, z: 98, rx: 13, rz: 12, h: 9.5 },
  { x: 92, z: -186, rx: 34, rz: 24, h: 17 }, { x: -168, z: -62, rx: 36, rz: 28, h: 14 }, { x: 40, z: 172, rx: 40, rz: 24, h: 19 },
  { x: -44, z: 190, rx: 22, rz: 26, h: 12 }, { x: 170, z: -74, rx: 26, rz: 36, h: 22 }, { x: 34, z: 88, rx: 15, rz: 12, h: 10 }, { x: -82, z: -34, rx: 14, rz: 17, h: 9 }, { x: 150, z: 158, rx: 30, rz: 26, h: 15 },
];

/** Ember river between the colony and the eastern dunes. */
export const embers = { half: 6, level: -2.1, floor: -4 } as const;
export const embersX = (z: number): number => 97 + 13 * Math.sin(z * 0.024) + 5 * Math.sin(z * 0.06 + 2);
/** Natural bridges of rock over the river. */
export const bridges = [14, -132, 128] as const;
const bridgeAt = (z: number): number => Math.max(...bridges.map((b) => 1 - smoothstep(4.5, 8.5, Math.abs(z - b))));
export function overEmbers(x: number, z: number): boolean {
  return Math.abs(z) < 236 && Math.abs(x - embersX(z)) < embers.half - 1 && bridgeAt(z) < 0.4;
}

/** The gentle ground the colony was built on; unchanged from the first version. */
export function colonyDust(x: number, z: number): number {
  const r = Math.min(1, Math.hypot(x, z) / 18);
  return r * (2.1 * Math.sin((x + z) * 0.12) + Math.sin(z * 0.32));
}

function shape(x: number, z: number): number {
  const d = Math.hypot(x, z), wild = smoothstep(42, 74, d);
  let h = colonyDust(x, z) * (1 - 0.75 * wild);
  // Dunes: long crests across the wind, taller towards the east. Good to jump with the rover.
  const crest = Math.sin(x * 0.075 + 1.6 * fbm(x * 0.014, z * 0.014, 2) * 3 + z * 0.018);
  h += wild * ((1 + crest) ** 1.6 * (1 + 1.5 * smoothstep(105, 150, x)) + fbm(x * 0.02 + 7, z * 0.02, 3) * 7);
  // The approach to the tunnel, and what lies behind it, are swept flat.
  const lane = 1 - smoothstep(9, 24, Math.abs(x - tunnelX(clamp(z, tunnel.from, tunnel.to))));
  const reach = smoothstep(-222, -202, z) * (1 - smoothstep(-74, -56, z));
  h += (tunnel.floor - h) * lane * reach;
  // Mesas: sheer walls with a skirt of rubble.
  const rough = 0.13 * fbm(x * 0.05 + 3, z * 0.05, 3) + 0.05 * fbm(x * 0.16, z * 0.16, 2);
  for (const m of mesas) h *= 0.35 + 0.65 * smoothstep(0.8, 1.25, Math.hypot((x - m.x) / m.rx, (z - m.z) / m.rz));
  for (const m of mesas) {
    const e = Math.hypot((x - m.x) / m.rx, (z - m.z) / m.rz) + rough, soft = 2.6 / Math.min(m.rx, m.rz);
    if (e > 1.5) continue;
    const top = 1 - smoothstep(1 - soft, 1 + soft, e);
    // Wide mesas level the dunes under them; the steps of the stair simply add up.
    h += (m.h + 0.5 * fbm(x * 0.09, z * 0.09, 2)) * top;
    const skirt = (1 - smoothstep(1, 1 + 7 * soft, e)) * (1 - top) * lanes(x, z);
    h += m.h * 0.14 * skirt;
  }
  // Level ground for the skeleton.
  const b = Math.hypot(x - vesperSites[2].x, z - vesperSites[2].z);
  h += (2.4 - h) * (1 - smoothstep(13, 32, b));
  // River bed, with banks that work as ramps.
  if (Math.abs(z) < 250) {
    const c = Math.abs(x - embersX(z)), near = 1 - smoothstep(10, 30, c);
    h += (0.3 - h) * near;
    h += 1.1 * (1 - smoothstep(0, 3.5, Math.abs(c - embers.half - 3)));
    h += (embers.floor - h) * (1 - smoothstep(embers.half - 1.6, embers.half + 1, c)) * (1 - bridgeAt(z)) * (1 - smoothstep(222, 240, Math.abs(z)));
  }
  h += smoothstep(vesper.radius - 4, vesper.radius + 18, d) * (30 + 10 * Math.round(2 * fbm(x * 0.02, z * 0.02, 2)));
  return h;
}
/** No rubble in front of the tunnel mouths. */
function lanes(x: number, z: number): number {
  return z > -215 && z < -60 ? smoothstep(9, 15, Math.abs(x - tunnelX(clamp(z, tunnel.from, tunnel.to)))) : 1;
}

const sample = terrainGrid(vesper.half, vesper.cells, shape);
export const vesperGround = sample.at;
export const vesperVertex = sample.vertex;

/** Ground for a body at height `y`: inside the tunnel it is the tunnel floor. */
export function vesperHeight(x: number, z: number, y = Infinity): number {
  return inTunnel(x, z, y) ? tunnel.floor : vesperGround(x, z);
}

/** Keeps a body inside the tunnel off its walls. Returns the corrected x and highest feet height. */
export function tunnelLimits(x: number, z: number, y: number, margin: number): { x: number; top: number } | undefined {
  if (!inTunnel(x, z, y)) return undefined;
  const c = tunnelX(z), w = tunnelHalf(z) - margin;
  return { x: clamp(x, c - w, c + w), top: tunnel.floor + tunnelTop(z) * 0.8 };
}

export interface Boulder { readonly x: number; readonly z: number; readonly radius: number }
/** Wind-worn rocks, never on the lanes, the river or the discoveries. Fixed seed. */
export const boulders: readonly Boulder[] = (() => {
  const random = createRandom(9011), out: Boulder[] = [];
  for (let i = 0; i < 420 && out.length < 90; i++) {
    const a = random() * Math.PI * 2, d = 52 + random() * 186, x = Math.sin(a) * d, z = Math.cos(a) * d, radius = 0.8 + random() * 2.1;
    if (Math.abs(x - embersX(z)) < 15 || (Math.abs(x - tunnelX(clamp(z, -186, -84))) < 15 && z < -48)) continue;
    if (mesas.some((m) => { const e = Math.hypot((x - m.x) / m.rx, (z - m.z) / m.rz); return e > 0.72 && e < 1.28; })) continue;
    if (vesperSites.some((s) => Math.hypot(s.x - x, s.z - z) < 24) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 9)) continue;
    out.push({ x, z, radius });
  }
  return out;
})();

/** Tall stones the wind left standing under a harder cap, in loose families. */
export const hoodoos: readonly (Boulder & { readonly kind: 0 | 1; readonly yaw: number })[] = (() => {
  const random = createRandom(4477), out: (Boulder & { kind: 0 | 1; yaw: number })[] = [];
  const families = [[52, 118], [-70, 40], [30, -62], [140, -20], [-96, -96], [190, -8], [-60, 150], [150, 104], [58, -210], [-190, 20]] as const;
  for (const [fx, fz] of families) for (let i = 0; i < 4; i++) {
    const a = random() * 6.28, d = 3 + random() * 12, x = fx + Math.sin(a) * d, z = fz + Math.cos(a) * d, radius = 0.75 + random() * 0.6;
    if (Math.hypot(x, z) < 48 || Math.abs(x - embersX(z)) < 17 || (Math.abs(x - tunnelX(clamp(z, -186, -84))) < 17 && z < -44)) continue;
    if (mesas.some((m) => { const e = Math.hypot((x - m.x) / m.rx, (z - m.z) / m.rz); return e < 1.35; })) continue;
    if (vesperSites.some((s) => Math.hypot(s.x - x, s.z - z) < 28) || boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + 5) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 6.5)) continue;
    out.push({ x, z, radius, kind: random() < 0.55 ? 0 : 1, yaw: random() * 6.28 });
  }
  return out;
})();
/** Vents along the ember river, clear of the bridges. */
export const fumaroles: readonly { readonly x: number; readonly z: number; readonly size: number }[] = Array.from({ length: 15 }, (_, i) => {
  const z = -214 + i * 30.5, side = i % 2 ? 1 : -1;
  return { x: embersX(z) + side * (embers.half + 7.5 + 2.5 * Math.abs(Math.sin(i * 3.3))), z, size: 0.75 + 0.5 * Math.abs(Math.sin(i * 1.9)) };
}).filter((f) => bridges.every((b) => Math.abs(f.z - b) > 14) && boulders.every((b) => Math.hypot(b.x - f.x, b.z - f.z) > b.radius + 3.5));

export function vesperPlace(x: number, z: number, y: number): 'vesperTunnel' | 'vesperEmbers' | VesperSite['key'] | undefined {
  if (inTunnel(x, z, y)) return Math.abs(z + 135) < 15 ? 'vesperForge' : 'vesperTunnel';
  if (Math.hypot((x + 138) / 68, (z - 98) / 62) < 1.1) return 'vesperWind';
  if (Math.hypot(x - vesperSites[2].x, z - vesperSites[2].z) < 34) return 'vesperBones';
  if (Math.abs(x - embersX(z)) < 16 && Math.abs(z) < 236) return 'vesperEmbers';
  return undefined;
}
