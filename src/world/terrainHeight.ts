import { leonovHeight } from './Leonov.ts';
import { rimRelief } from './Gagarin.ts';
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

  // Keep the tunnel floors below their ridges, including the split around each column.
  if((x>84&&x<136&&z>112&&z<201)||(Math.abs(z)>212&&Math.abs(z)<306)){
    const nest=z<201&&z>0, v=Math.abs(z)-(nest?134:234);
    const u=Math.abs(x-(nest?110:z>0?140:-145));
    if(u<26){
      const w=smoothstep(-16,5,v)*(1-smoothstep(50,67,v));
      h+=w*(1-smoothstep(15,26,u))*(9*smoothstep(8,15,u)-3.4);
    }
  }
  if(x>155&&z< -149){
    const u=Math.abs(x-215-7*Math.cos((z+219)*.09));
    const rim=Math.max(0,1-Math.abs(u-23)/15);
    h+=(1-smoothstep(33,69,Math.abs(z+219)))*(rim*rim*(10+2*Math.sin(z*.27))-2*(1-smoothstep(8,22,u)));
  }else if(x< -155&&z>149){
    const u=Math.abs(x+215);
    const w=(1-smoothstep(28,58,u))*(1-smoothstep(37,69,Math.abs(z-219)));
    h+=w*(smoothstep(6,25,u)*(6+2*Math.sin(z*.31))+1.3*Math.sin((z-184)*Math.PI/17.5));
  }
  // Distant hills on the horizon, outside the playable area.
  const d = Math.sqrt(x * x + z * z);
  if (d > 43 && d < 81) h += rimRelief(x, z, d);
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
import {lots} from '../progression/landing.ts';
const expansion=Object.values(lots).map(p=>({...p,height:heightWithBase(p.x,p.z)}));
const buildPadLevels = worldData.buildPads.map((pad) => ({ pad, height: heightWithBase(pad.x, pad.z) }));

/**
 * Terrain height (meters) at a horizontal position. Single source of truth
 * shared by the render mesh, structure placement and player collision.
 */
export function terrainHeight(x: number, z: number): number {
  let h = heightWithBase(x, z);
  // Talus below the broken western rim. Shared by footsteps, camera and terrain.
  if(x < -26 && x > -59 && z > -41 && z < -9){
    const dx=x+42, dz=z+27;
    const shoulder=Math.max(0, 1-Math.hypot(dx/14,(dz+.28*dx)/12));
    const spur=Math.max(0,1-Math.hypot((x+35.7)/9,(z+22.8)/8));
    const crest=11.9*shoulder+1.82*spur;
    const cracks=.45*Math.sin(.88*x+.4*z)+.24*Math.cos(1.52*z-.21*x);
    const mask=smoothstep(0,2.5,Math.min(x+59,-26-x,z+41,-9-z));
    const target=Math.min(8.35,crest+cracks);
    h+=mask*smoothstep(0,1.6,crest)*Math.max(0,target-h);
  }
  for (const { pad, height } of buildPadLevels) {
    h = flatten(h, x, z, pad.x, pad.z, BUILD_PAD_FLAT_RADIUS, BUILD_PAD_BLEND, height);
  }
  for(const p of expansion)h=flatten(h,x,z,p.x,p.z,p.radius,2,p.height);
  if (x > 146 && x < 166 && z > -86 && z < -56) h = leonovHeight(x,z,h);
  if(impacts.length)h+=impactOffset(x,z);
  // A smooth saddle on both sides of the seam keeps the contact normals continuous.
  const d=Math.abs(Math.sqrt(x*x+z*z)-(worldData.horizonRadius-4));
  if(d<17){
    const w=smoothstep(8,17,d);
    h=h*w+(1-w)*(.88-.006*d*d);
  }
  return h;
}

/** A meteor crater dug into the ground (playtest 13/12: "o chão ficar com um buraco"). */
export interface ImpactCrater {
  readonly x: number;
  readonly z: number;
  /** Bowl radius, metres. */
  readonly r: number;
}

/** How far out (in radii) a crater still changes the ground: bowl + thrown-out rim. */
export const IMPACT_REACH = 1.7;
const impacts: ImpactCrater[] = [];

/** The meteor craters in the world (replaces the list). Rebuild the terrain mesh around changes. */
export function setImpactCraters(list: readonly ImpactCrater[]): void {
  impacts.length = 0;
  for (const c of list) impacts.push({ x: c.x, z: c.z, r: c.r });
}

/** Bowl (deepest in the middle) with a raised lip that falls off outside. */
export function impactProfile(t: number, r: number): number {
  const depth = r * 0.3;
  const rim = r * 0.09;
  if (t < 1) return -depth + (depth + rim) * t * t;
  const k = (t - 1) / 0.35;
  return rim * Math.exp(-k * k);
}

function impactOffset(x: number, z: number): number {
  let h = 0;
  for (const c of impacts) {
    const dx = x - c.x;
    const dz = z - c.z;
    const reach = c.r * IMPACT_REACH;
    if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
    const t = Math.sqrt(dx * dx + dz * dz) / c.r;
    if (t < IMPACT_REACH) h += impactProfile(t, c.r);
  }
  return h;
}

/**
 * Paint for the craters, for the terrain colours: `burn` darkens the bowl
 * (scorched, fresh), `lip` lightens the thrown-out rim. Both 0..1.
 */
export function impactPaint(x: number, z: number): { burn: number; lip: number } {
  let burn = 0;
  let lip = 0;
  for (const c of impacts) {
    const t = Math.hypot(x - c.x, z - c.z) / c.r;
    if (t >= IMPACT_REACH) continue;
    burn = Math.max(burn, t < 1 ? 1 - t * t * 0.6 : 0);
    lip = Math.max(lip, t >= 0.85 ? Math.exp(-(((t - 1.15) / 0.3) ** 2)) : 0);
  }
  return { burn, lip };
}

/** Height of the flat base pad. */
export function basePadY(): number {
  return basePadHeight;
}
