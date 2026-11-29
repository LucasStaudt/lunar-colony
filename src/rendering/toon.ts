import { DataTexture, LinearFilter, MeshToonMaterial, NearestFilter, RedFormat, type Texture } from 'three';

/**
 * Shared cel-shading setup (ART_BIBLE.md §1, §8): every lit surface uses the
 * same three light bands so the whole world reads as one printed illustration.
 */
/**
 * Light ramps, sampled at (N·L * 0.5 + 0.5).
 *  - 'bands': three hard bands for structures, characters and props.
 *  - 'soft': a smooth ramp for terrain. With a low sun, hard bands turned every
 *    gentle slope facing away into a big flat dark patch that read like a bug.
 */
export type GradientKind = 'bands' | 'soft';
const gradients = new Map<GradientKind, DataTexture>();

function gradientMap(kind: GradientKind): DataTexture {
  const cached = gradients.get(kind);
  if (cached) return cached;
  const data = kind === 'bands' ? new Uint8Array([70, 165, 255]) : new Uint8Array([70, 95, 135, 185, 225, 248, 255, 255]);
  const texture = new DataTexture(data, data.length, 1, RedFormat);
  texture.minFilter = kind === 'bands' ? NearestFilter : LinearFilter;
  texture.magFilter = kind === 'bands' ? NearestFilter : LinearFilter;
  texture.needsUpdate = true;
  gradients.set(kind, texture);
  return texture;
}

export interface ToonOptions {
  gradient?: GradientKind;
  map?: Texture;
  vertexColors?: boolean;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  alphaTest?: number;
  depthWrite?: boolean;
  polygonOffset?: boolean;
}

const cache = new Map<string, MeshToonMaterial>();

/**
 * Returns a shared toon material. Plain colour materials are cached, so call
 * sites can ask for `toon(palette.cream)` freely without allocating copies.
 */
export function toon(color: number, options: ToonOptions = {}): MeshToonMaterial {
  const cacheable = options.map === undefined;
  const key = cacheable ? `${color}|${JSON.stringify(options)}` : '';
  if (cacheable) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const material = new MeshToonMaterial({
    color,
    gradientMap: gradientMap(options.gradient ?? 'bands'),
    map: options.map ?? null,
    vertexColors: options.vertexColors ?? false,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 1,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    alphaTest: options.alphaTest ?? 0,
    depthWrite: options.depthWrite ?? true,
    polygonOffset: options.polygonOffset ?? false,
    polygonOffsetFactor: options.polygonOffset ? -2 : 0,
    polygonOffsetUnits: options.polygonOffset ? -2 : 0,
  });
  if (cacheable) cache.set(key, material);
  return material;
}

/** Releases the shared gradient and cached materials (teardown / hot reload). */
export function disposeToon(): void {
  for (const m of cache.values()) m.dispose();
  cache.clear();
  for (const g of gradients.values()) g.dispose();
  gradients.clear();
}
