import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from '../../rendering/toon.ts';
import { type MapModelId, mapModels } from './mapModels.ts';

/**
 * Pieces of the map sculpted in Blender (tools/blender/moonhold_mapa.blend).
 * Each one is a single mesh with its colours, wear and corner shading painted
 * per face, so it costs one draw and uses the same light bands as the rest.
 */
export interface PackedModel {
  /** Metres per unit of the stored 16-bit positions. */
  readonly scale: number;
  /** Faces meeting under this angle (radians) shade as one curved surface; 0 = all flat. */
  readonly crease: number;
  /** Base64: Int16 xyz per vertex, Uint16 per corner, Uint8 rgb (sRGB) per face. */
  readonly position: string;
  readonly index: string;
  readonly color: string;
}

function bytes(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Unpacks one model into plain triangles (three corners per face). */
export function unpack(model: PackedModel): BufferGeometry {
  const at = new Int16Array(bytes(model.position).buffer), index = new Uint16Array(bytes(model.index).buffer), rgb = bytes(model.color);
  const position = new Float32Array(index.length * 3), color = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i++) {
    const face = Math.floor(i / 3);
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = at[index[i]! * 3 + k]! * model.scale;
      color[i * 3 + k] = linear[rgb[face * 3 + k]!]!;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return model.crease > 0 ? toCreasedNormals(geometry, model.crease) : geometry;
}

const cache = new Map<MapModelId, BufferGeometry>();

/** Shared geometry of a model (do not edit it in place). */
export function mapGeometry(id: MapModelId): BufferGeometry {
  let g = cache.get(id);
  if (!g) cache.set(id, (g = unpack(mapModels[id])));
  return g;
}

export const mapMaterial = () => toon(0xffffff, { vertexColors: true });

export function mapModel(id: MapModelId): Mesh {
  const mesh = new Mesh(mapGeometry(id), mapMaterial());
  mesh.name = `map-${id}`;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
