import { BufferAttribute, BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { clamp, fbm, smoothstep } from '../utils/math.ts';
import { IMPACT_REACH, impactPaint, terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/** Tiles per side. Each tile is culled on its own when it is off screen. */
export const TERRAIN_TILES = 8;
/** How far down the skirts hang (hides cracks between fine and coarse tiles). */
const SKIRT_DEPTH = 1.5;

/**
 * Cells per side of the tile at (i, j): full detail where you can walk,
 * half detail on the far hills (only seen from a distance).
 */
export function tileSegments(i: number, j: number): number {
  const { terrainSize, terrainSegments } = worldData;
  const fine = Math.round(terrainSegments / TERRAIN_TILES);
  const size = terrainSize / TERRAIN_TILES;
  const x0 = -terrainSize / 2 + i * size;
  const z0 = -terrainSize / 2 + j * size;
  // Nearest point of the tile to the crater centre.
  const nx = clamp(0, x0, x0 + size);
  const nz = clamp(0, z0, z0 + size);
  return Math.hypot(nx, nz) > worldData.outerBoundsRadius + 12 ? Math.max(4, Math.round(fine / 2)) : fine;
}

/**
 * Painted regolith colour at a point: broad light/mid patches, darker crater
 * floors and a few deliberate dark "brush" blotches. Lighting adds the bands.
 */
function regolithColor(x: number, z: number, h: number, out: Color, light: Color, mid: Color, dark: Color): Color {
  const patch = smoothstep(-0.12, 0.12, fbm(x * 0.05 + 11, z * 0.05 - 7, 3));
  const blotch = smoothstep(0.16, 0.24, fbm(x * 0.11 - 3, z * 0.11 + 5, 2));
  const low = clamp(-h * 0.12, 0, 1);
  out.copy(mid).lerp(light, patch * 0.85);
  out.lerp(dark, Math.max(blotch * 0.3, low * 0.3));
  const { burn, lip } = impactPaint(x, z);
  if (lip > 0) out.lerp(light, lip * 0.7);
  if (burn > 0) out.lerp(dark, burn * 0.75);
  const band=Math.abs(Math.sqrt(x*x+z*z)-(worldData.horizonRadius-4));
  if(band<14)out.lerp(mid,.92*(1-smoothstep(4,14,band)));
  return out;
}

/**
 * One tile: a grid plus a skirt around its edge. Normals come from the height
 * function itself (not from the triangles), so neighbouring tiles match at the
 * seams and the toon bands run across them without a line.
 */
interface TileInfo {
  readonly mesh: Mesh;
  readonly x0: number;
  readonly z0: number;
  readonly size: number;
  readonly segments: number;
}
const tiles: TileInfo[] = [];
let tileColors: [Color, Color, Color] | null = null;

/** Height, normal and paint of one vertex (shared by building and reshaping). */
function writeVertex(positions: Float32Array, normals: Float32Array, colors: Float32Array, v: number, x: number, z: number, drop: number, eps: number, palette3: [Color, Color, Color], c: Color): void {
  const h = terrainHeight(x, z);
  positions[v * 3] = x;
  positions[v * 3 + 1] = h - drop;
  positions[v * 3 + 2] = z;
  const dx = terrainHeight(x + eps, z) - terrainHeight(x - eps, z);
  const dz = terrainHeight(x, z + eps) - terrainHeight(x, z - eps);
  const nx = -dx;
  const ny = 2 * eps;
  const nz = -dz;
  const len = Math.hypot(nx, ny, nz);
  normals[v * 3] = nx / len;
  normals[v * 3 + 1] = ny / len;
  normals[v * 3 + 2] = nz / len;
  regolithColor(x, z, h, c, palette3[0], palette3[1], palette3[2]);
  colors[v * 3] = c.r;
  colors[v * 3 + 1] = c.g;
  colors[v * 3 + 2] = c.b;
}

function buildTile(x0: number, z0: number, size: number, segments: number, palette3: [Color, Color, Color]): BufferGeometry {
  const n = segments + 1;
  const ring = segments * 4;
  const count = n * n + ring;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const step = size / segments;
  const eps = Math.min(0.6, step * 0.5);
  const c = new Color();
  const write = (v: number, x: number, z: number, drop: number): void => writeVertex(positions, normals, colors, v, x, z, drop, eps, palette3, c);

  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) write(j * n + i, x0 + i * step, z0 + j * step, 0);

  // Edge loop (clockwise index order around the grid), and its skirt copy.
  const edge: number[] = [];
  for (let i = 0; i < segments; i++) edge.push(i); // top row, left → right
  for (let j = 0; j < segments; j++) edge.push(j * n + segments); // right column, top → bottom
  for (let i = segments; i > 0; i--) edge.push(segments * n + i); // bottom row, right → left
  for (let j = segments; j > 0; j--) edge.push(j * n); // left column, bottom → top
  edge.forEach((v, k) => write(n * n + k, positions[v * 3]!, positions[v * 3 + 2]!, SKIRT_DEPTH));

  const indices: number[] = [];
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * n + i;
      const b = a + 1;
      const d = a + n;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  for (let k = 0; k < ring; k++) {
    const top = edge[k]!;
    const topNext = edge[(k + 1) % ring]!;
    const low = n * n + k;
    const lowNext = n * n + ((k + 1) % ring);
    // Both windings: a skirt is seen from outside its own tile.
    indices.push(top, low, topNext, topNext, low, lowNext, top, topNext, low, topNext, lowNext, low);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  // Two index ranges use the same vertex buffers, including meteor edits.
  const full = indices.length;
  for (let j=0;j<segments;j+=3) {
    const row=Math.min(j+3,segments)*n;
    for(let i=0;i<segments;i+=3) {
      const next=Math.min(i+3,segments);
      indices.push(j*n+i,row+i,j*n+next,j*n+next,row+i,row+next);
    }
  }
  // Include every corner even when the side length isn't divisible by three.
  for (let side=0;side<4;side++) {
    for(let k=0;k<segments;k+=3) {
      const a=side*segments+k;
      const b=(side*segments+Math.min(k+3,segments))%ring;
      const u=edge[a]!,v=edge[b]!,l=n*n+a,r=n*n+b;
      indices.push(u,l,v,v,l,r,u,v,l,v,r,l);
    }
  }
  geometry.setIndex(indices);
  geometry.userData.fullCount=full;
  geometry.setDrawRange(0,full);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * The low-poly regolith from the shared height function, cut into tiles
 * (US-03): the camera only draws the tiles in view, and the far hills use
 * half the detail. One material for all tiles.
 */
export function createTerrainMesh(): Group {
  const { terrainSize } = worldData;
  const size = terrainSize / TERRAIN_TILES;
  const colors: [Color, Color, Color] = [new Color(palette.regolithLight), new Color(palette.regolithMid), new Color(palette.regolithShadow)];
  const material: Material = toon(0xffffff, { vertexColors: true, gradient: 'soft' });
  tileColors = colors;
  tiles.length = 0;
  const root = new Group();
  root.name = 'terrain';
  for (let j = 0; j < TERRAIN_TILES; j++) {
    for (let i = 0; i < TERRAIN_TILES; i++) {
      const geometry = buildTile(-terrainSize / 2 + i * size, -terrainSize / 2 + j * size, size, tileSegments(i, j), colors);
      const tile = new Mesh(geometry, material);
      tile.name = `terrain-${i}-${j}`;
      tile.receiveShadow = true;
      tile.userData.noMerge = true;
      root.add(tile);
      tiles.push({ mesh: tile, x0: -terrainSize / 2 + i * size, z0: -terrainSize / 2 + j * size, size, segments: tileSegments(i, j) });
    }
  }
  return root;
}

/**
 * After the meteor craters change (terrainHeight.setImpactCraters): rebuilds
 * the tiles that touch a circle, so the ground really dips there.
 */
export function reshapeTerrain(x: number, z: number, radius: number): void {
  const palette3 = tileColors;
  if (!palette3) return;
  const reach = radius * IMPACT_REACH + 0.8;
  const c = new Color();
  for (const t of tiles) {
    if (x + reach < t.x0 || x - reach > t.x0 + t.size || z + reach < t.z0 || z - reach > t.z0 + t.size) continue;
    const geometry = t.mesh.geometry;
    const position = geometry.getAttribute('position') as BufferAttribute;
    const normal = geometry.getAttribute('normal') as BufferAttribute;
    const color = geometry.getAttribute('color') as BufferAttribute;
    const positions = position.array as Float32Array;
    const grid = (t.segments + 1) * (t.segments + 1);
    const eps = Math.min(0.6, (t.size / t.segments) * 0.5);
    let touched = false;
    for (let v = 0; v < position.count; v++) {
      const vx = positions[v * 3]!;
      const vz = positions[v * 3 + 2]!;
      if (Math.abs(vx - x) > reach || Math.abs(vz - z) > reach) continue;
      writeVertex(positions, normal.array as Float32Array, color.array as Float32Array, v, vx, vz, v >= grid ? SKIRT_DEPTH : 0, eps, palette3, c);
      touched = true;
    }
    if (!touched) continue;
    position.needsUpdate = true;
    normal.needsUpdate = true;
    color.needsUpdate = true;
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  }
}

// Switch only outside the play space around the viewer. Hysteresis avoids
// alternating geometry when a player stands close to a distance threshold.
export function updateTerrainDetail(x:number,z:number):void {
  for(const tile of tiles) {
    const dx=Math.max(tile.x0-x,0,x-tile.x0-tile.size);
    const dz=Math.max(tile.z0-z,0,z-tile.z0-tile.size);
    const distance2=dx*dx+dz*dz;
    const geo=tile.mesh.geometry;
    const full=geo.userData.fullCount as number;
    if(distance2>110*110 && geo.drawRange.start===0) geo.setDrawRange(full,geo.index!.count-full);
    else if(distance2<98*98 && geo.drawRange.start!==0) geo.setDrawRange(0,full);
  }
}
