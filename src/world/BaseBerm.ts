import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { fbm } from '../utils/math.ts';
import { baseLayout } from './structureLayout.ts';

/**
 * Regolith piled against the habitat, open at the door. On the Moon this is
 * what shields a crew from radiation and meteorites. Local to the base group.
 */
export function createBerm(): Mesh {
  const { reach, height, gap } = baseLayout.berm;
  const inner = baseLayout.habitat.radius - 0.1;
  const rows = 7, columns = 64;
  const position: number[] = [], color: number[] = [], index: number[] = [];
  const light = new Color(palette.regolithLight), mid = new Color(palette.regolithMid), c = new Color();
  for (let i = 0; i <= columns; i++) {
    // Angle 0 is the door (local +Z).
    const a = gap + (i / columns) * (Math.PI * 2 - gap * 2);
    const end = Math.min(1, Math.min(i, columns - i) / 5);
    const lump = 1 + 0.55 * fbm(Math.sin(a) * 2.1 + 9, Math.cos(a) * 2.1 - 4, 3);
    const top = height * lump * end * (2 - end);
    const width = (reach - inner) * (0.82 + 0.3 * (lump - 0.8)) * (0.45 + 0.55 * end);
    for (let j = 0; j <= rows; j++) {
      const k = j / rows;
      const r = inner + k * width;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      const grain = fbm(x * 1.7, z * 1.7, 3);
      const y = top * (1 - k) ** 1.25 * (1 + 0.35 * grain) - 0.05 * k;
      position.push(x, y + 0.05, z);
      c.copy(mid).lerp(light, Math.min(1, Math.max(0, 0.45 + grain * 1.6)));
      color.push(c.r, c.g, c.b);
      if (i < columns && j < rows) {
        const p = i * (rows + 1) + j, q = p + rows + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, toon(0xffffff, { vertexColors: true, gradient: 'soft' }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.noMerge = true;
  return mesh;
}
