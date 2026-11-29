import { BufferAttribute, Color, Mesh, PlaneGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { clamp, fbm, smoothstep } from '../utils/math.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/** Builds the low-poly regolith mesh from the shared height function. */
export function createTerrainMesh(): Mesh {
  const { terrainSize, terrainSegments } = worldData;
  const geometry = new PlaneGeometry(terrainSize, terrainSize, terrainSegments, terrainSegments);
  geometry.rotateX(-Math.PI / 2);

  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const light = new Color(palette.regolithLight);
  const mid = new Color(palette.regolithMid);
  const dark = new Color(palette.regolithShadow);
  const c = new Color();

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const h = terrainHeight(x, z);
    positions.setY(i, h);

    // Painted regolith: broad light/mid patches, darker crater floors,
    // and a few deliberate dark "brush" blotches. Lighting adds the bands.
    const patch = smoothstep(-0.12, 0.12, fbm(x * 0.05 + 11, z * 0.05 - 7, 3));
    const blotch = smoothstep(0.16, 0.24, fbm(x * 0.11 - 3, z * 0.11 + 5, 2));
    const low = clamp(-h * 0.12, 0, 1);
    c.copy(mid).lerp(light, patch * 0.85);
    c.lerp(dark, Math.max(blotch * 0.3, low * 0.3));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = toon(0xffffff, { vertexColors: true, gradient: 'soft' });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'terrain';
  mesh.receiveShadow = true;
  return mesh;
}
