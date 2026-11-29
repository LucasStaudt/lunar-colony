import { fbm, smoothstep } from '../utils/math.ts';
import { type CraterDef, worldData } from './worldData.ts';

/** Bowl with raised rim. `t` = distance / radius. */
function craterProfile(t: number, crater: CraterDef): number {
  if (t < 1) return -crater.depth + (crater.depth + crater.rim) * t * t;
  const falloff = (t - 1) / 0.35;
  return crater.rim * Math.exp(-falloff * falloff);
}

/** Natural ground: noise + craters + distant hills (no handmade edits). */
function naturalHeight(x: number, z: number): number {
  let h = fbm(x * 0.035, z * 0.035) * 1.6 + fbm(x * 0.18, z * 0.18, 3) * 0.25;

  for (const crater of worldData.craters) {
    const dx = x - crater.x;
    const dz = z - crater.z;
    const t = Math.sqrt(dx * dx + dz * dz) / crater.radius;
    if (t < 3) h += craterProfile(t, crater);
  }

  // Distant hills on the horizon, outside the playable area.
  const d = Math.sqrt(x * x + z * z);
  h += smoothstep(worldData.hillsStart, worldData.hillsStart + 40, d) * (14 + fbm(x * 0.02, z * 0.02) * 20);
  return h;
}

const pass = worldData.pass;
const passInnerY = naturalHeight(pass.dirX * pass.inner, pass.dirZ * pass.inner);
const passOuterY = naturalHeight(pass.dirX * pass.outer, pass.dirZ * pass.outer);

/**
 * Komarov Pass: a notch cut through the home crater rim — a gentle ramp from
 * the crater floor out to the plains, with soft shoulders.
 */
function passCut(h: number, x: number, z: number): number {
  const along = x * pass.dirX + z * pass.dirZ;
  if (along < pass.inner - 8 || along > pass.outer + 8) return h;
  const side = Math.abs(x * pass.dirZ - z * pass.dirX);
  if (side > pass.width * 2.2) return h;
  const t = Math.min(1, Math.max(0, (along - pass.inner) / (pass.outer - pass.inner)));
  // Ramp height, with a little hump so it reads as a saddle.
  const ramp = passInnerY + (passOuterY - passInnerY) * t + Math.sin(t * Math.PI) * 1.2;
  const ends = smoothstep(pass.inner - 8, pass.inner, along) * (1 - smoothstep(pass.outer, pass.outer + 8, along));
  const groove = 1 - smoothstep(pass.width * 0.6, pass.width * 2.2, side);
  // Only cut down (never fill), so the shoulders stay natural.
  const target = Math.min(h, ramp);
  return h + (target - h) * groove * ends;
}

const wreck = worldData.wreck;
const trenchDirX = Math.sin(wreck.heading);
const trenchDirZ = Math.cos(wreck.heading);
const trenchStartX = wreck.x - trenchDirX * wreck.trenchLength;
const trenchStartZ = wreck.z - trenchDirZ * wreck.trenchLength;

/** Impact trench: shallow at the start, deepest just before the wreck, with raised berms. */
function trenchOffset(x: number, z: number): number {
  const px = x - trenchStartX;
  const pz = z - trenchStartZ;
  const along = px * trenchDirX + pz * trenchDirZ;
  const t = along / wreck.trenchLength;
  if (t < -0.1 || t > 1.15) return 0;
  const side = Math.abs(px * trenchDirZ - pz * trenchDirX);
  const w = wreck.trenchWidth;
  const ramp = smoothstep(-0.1, 0.8, t) * (1 - smoothstep(1.0, 1.15, t));
  const groove = 1 - smoothstep(0, w, side);
  const berm = Math.exp(-(((side - w * 1.1) / (w * 0.45)) ** 2));
  return ramp * (-wreck.trenchDepth * groove + wreck.trenchDepth * 0.45 * berm);
}

const base = worldData.base;
const basePadHeight = naturalHeight(base.x, base.z);

/** Flattens a disc to `height`, blending back to the surroundings. */
function flatten(h: number, x: number, z: number, cx: number, cz: number, radius: number, blend: number, height: number): number {
  const d = Math.hypot(x - cx, z - cz);
  if (d >= radius + blend) return h;
  const k = 1 - smoothstep(radius, radius + blend, d);
  return h + (height - h) * k;
}

/** Terrain with the base pad flattened, before build pads are levelled. */
function heightWithBase(x: number, z: number): number {
  const h = passCut(naturalHeight(x, z), x, z) + trenchOffset(x, z);
  return flatten(h, x, z, base.x, base.z, base.padRadius, base.blendRadius, basePadHeight);
}

/** Build pads sit on levelled ground, like the base pad (no floating slabs). */
const BUILD_PAD_FLAT_RADIUS = 2.6;
const BUILD_PAD_BLEND = 2.5;
const buildPadLevels = worldData.buildPads.map((pad) => ({ pad, height: heightWithBase(pad.x, pad.z) }));

/**
 * Terrain height (meters) at a horizontal position. Single source of truth
 * shared by the render mesh, structure placement and player collision.
 */
export function terrainHeight(x: number, z: number): number {
  let h = heightWithBase(x, z);
  for (const { pad, height } of buildPadLevels) {
    h = flatten(h, x, z, pad.x, pad.z, BUILD_PAD_FLAT_RADIUS, BUILD_PAD_BLEND, height);
  }
  return h;
}

/** Height of the flat base pad. */
export function basePadY(): number {
  return basePadHeight;
}
