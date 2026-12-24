import { BufferAttribute, BufferGeometry, Color, Group, Mesh } from 'three';
import { paintBasin, regolithPrint } from './Gagarin.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { clamp, fbm, smoothstep } from '../utils/math.ts';
import { IMPACT_REACH, impactPaint, terrainHeight } from './terrainHeight.ts';
import { throatWeight } from './regions.ts';
import { worldData } from './worldData.ts';

/** Tiles per side. Each tile is culled on its own when it is off screen. */
export const TERRAIN_TILES = 12;
const rootDust=new Color(0x508d76),prismDust=new Color(0x8d8596);
const scorch=new Color(0x352a38),cinder=new Color(0x8a4038);
const frost=new Color(0x80cde3),lava=new Color(0x6d6a67);
// All tiles share exactly the same edge lattice, including the four outer corners.
export function tileSegments(_i:number,_j:number):number {
  return Math.round(worldData.terrainSegments/TERRAIN_TILES);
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
  paintBasin(out, x, z, h, patch);
  if(x > -136 && x < -72 && z > -2 && z < 62){
    const d=Math.hypot(x+104,z-30);
    out.lerp(rootDust,(1-smoothstep(10,32,d))*(.36+.48*patch));
  }else if(x>38&&x<102&&z>64&&z<128){
    const d=Math.hypot(x-70,z-96);
    out.lerp(prismDust,(1-smoothstep(10,32,d))*(.48+.42*blotch));
  }
  const burnt=throatWeight(x,z);
  if(burnt>0)out.lerp(scorch,burnt*(.8+.12*patch)).lerp(cinder,.45*burnt*(1-burnt)*4*(.35+.65*blotch));
  if (x>145 && x<167 && z>-87 && z<-65) {
    const r = Math.hypot(x-156,z+76);
    const shale = smoothstep(4.25,6,r)*(1-smoothstep(7,10,r));
    out.lerp(frost,.22*shale).multiplyScalar(1-shale*(.32+.25*blotch));
  }
  const { burn, lip } = impactPaint(x, z);
  if (lip > 0) out.lerp(light, lip * 0.7);
  if (burn > 0) out.lerp(dark, burn * 0.75);
  if(x*z<0&&Math.abs(x)>155&&Math.abs(z)>149){
    const w=(1-smoothstep(18,58,Math.abs(Math.abs(x)-215)))*(1-smoothstep(37,69,Math.abs(Math.abs(z)-219)));
    // The ice only tints the dust: from Collins those hills read as grey.
    out.lerp(x>0?frost:lava,w*(x>0?.14+.08*patch:.68+.19*patch));
  }
  const nest=z>120&&z<200;
  const offset=Math.abs(x-(nest?110:z>0?140:-145));
  const depth=Math.abs(z)-(nest?134:234);
  if(depth> -5&&depth<56&&offset<12){
    const w=smoothstep(-5,6,depth)*(1-smoothstep(9,12,offset))*(1-smoothstep(49,56,depth));
    out.multiplyScalar(1-.92*w);
  }
  const band=Math.abs(Math.sqrt(x*x+z*z)-(worldData.horizonRadius-4));
  if(band<14)out.lerp(mid,.92*(1-smoothstep(4,14,band)));
  return out;
}

/**
 * One tile: a grid with a shared full-resolution perimeter. Normals come from the height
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
function writeVertex(positions: Float32Array, normals: Float32Array, colors: Float32Array, v: number, x: number, z: number, eps: number, palette3: [Color, Color, Color], c: Color): void {
  const h = terrainHeight(x, z);
  positions[v * 3] = x;
  positions[v * 3 + 1] = h;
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
  const count = n * n;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const step = size / segments;
  const eps = Math.min(0.6, step * 0.5);
  const c = new Color();
  const write = (v: number, x: number, z: number): void => writeVertex(positions, normals, colors, v, x, z, eps, palette3, c);

  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) write(j * n + i, x0 + i * step, z0 + j * step);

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
  // Coarse blocks reuse the original grid. Fan the edge blocks out to every
  // boundary vertex so changing either neighbour's detail cannot open a gap.
  const full=indices.length;
  for(let j=0;j<segments;){
    const endZ=segments-j<=6?segments:j+5;
    for(let i=0;i<segments;){
      const endX=segments-i<=6?segments:i+5;
      const a=j*n+i,b=j*n+endX,d=endZ*n+i,e=endZ*n+endX;
      if(i&&j&&endX<segments&&endZ<segments)indices.push(a,d,b,b,d,e);
      else{
        const mid=Math.floor((j+endZ)/2)*n+Math.floor((i+endX)/2);
        const edge=(start:number,end:number,step:number)=>{
          for(let k=start;k!==end;k+=step)indices.push(mid,k,k+step);
        };
        edge(a,d,i===0?n:d-a);
        edge(d,e,endZ===segments?1:e-d);
        edge(e,b,endX===segments?-n:b-e);
        edge(b,a,j===0?-1:a-b);
      }
      i=endX;
    }
    j=endZ;
  }
  const geometry = new BufferGeometry();
  // Anchor the print in world space so meteor depressions never stretch a tile seam.
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    uv[i*2] = positions[i*3]! / 17;
    uv[i*2+1] = positions[i*3+2]! / 17;
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  // Two index ranges use the same vertex buffers, including meteor edits.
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
 * coarser interior triangles. One material for all tiles.
 */
export function createTerrainMesh(): Group {
  const { terrainSize } = worldData;
  const size = terrainSize / TERRAIN_TILES;
  const colors: [Color, Color, Color] = [new Color(palette.regolithLight), new Color(palette.regolithMid), new Color(palette.regolithShadow)];
  const material = toon(0xffffff, { vertexColors: true, gradient: 'soft', map: regolithPrint() });
  material.addEventListener('dispose', () => material.map?.dispose());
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

    const eps = Math.min(0.6, (t.size / t.segments) * 0.5);
    let touched = false;
    for (let v = 0; v < position.count; v++) {
      const vx = positions[v * 3]!;
      const vz = positions[v * 3 + 2]!;
      if (Math.abs(vx - x) > reach || Math.abs(vz - z) > reach) continue;
      writeVertex(positions, normal.array as Float32Array, color.array as Float32Array, v, vx, vz, eps, palette3, c);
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
