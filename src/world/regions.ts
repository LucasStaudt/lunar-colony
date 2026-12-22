import { smoothstep } from '../utils/math.ts';

/**
 * The environments beyond Gagarin as places: where each one is, how strongly
 * a point belongs to it (ground paint, sound, map), and the optional stops. Pure data and maths: no Three.js here.
 */
export type RegionId = 'shepard' | 'yaping' | 'throat';

/** Approach to the nest: from the foot of Yaping down to the stone jaw. */
export const throatPath = [
  { x: 95, z: 103 },
  { x: 103, z: 110 },
  { x: 108.5, z: 119 },
  { x: 110, z: 132 },
] as const;

/** Distance to the approach path. */
export function throatDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < throatPath.length; i++) {
    const a = throatPath[i - 1]!;
    const b = throatPath[i]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a.x - u * dx, z - a.z - u * dz));
  }
  return best;
}

/** 0..1: scorched ground of the Deaf Throat. */
export function throatWeight(x: number, z: number): number {
  if (x < 74 || x > 138 || z < 82 || z > 206) return 0;
  const d = z > 132 ? Math.hypot(x - 110, Math.max(0, z - 185)) : throatDistance(x, z);
  // Yaping keeps its own colour.
  const yaping = smoothstep(17, 27, Math.hypot(x - 70, z - 96));
  return (1 - smoothstep(9, 24, d + 2 * Math.sin(x * 0.5) + 1.6 * Math.cos(z * 0.43))) * yaping;
}

export interface Region {
  readonly id: RegionId;
  readonly nameKey: 'regionShepard' | 'regionYaping' | 'nestName';
  /** Where the name is written on the field map, and how wide the wash is. */
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly color: string;
}

export const regions: readonly Region[] = [
  { id: 'shepard', nameKey: 'regionShepard', x: -104, z: 30, radius: 32, color: '#2f9a74' },
  { id: 'yaping', nameKey: 'regionYaping', x: 70, z: 96, radius: 29, color: '#8a62c8' },
  { id: 'throat', nameKey: 'nestName', x: 108, z: 124, radius: 24, color: '#c43a2c' },
];

export function regionFlag(id: RegionId): string {
  return `region-${id}`;
}

/** The environment a point is in, or undefined on the plain grey ground. */
export function regionAt(x: number, z: number): RegionId | undefined {
  if (throatWeight(x, z) > 0.45) return 'throat';
  if (Math.hypot(x - 70, z - 96) < 28) return 'yaping';
  if (Math.hypot(x + 104, z - 30) < 28) return 'shepard';
  return undefined;
}

/** Side stops on the emptiest walks (measured: 50 to 90 m without anything). */
export const wayside = {
  lookout: { id: 'way-lookout', x: 117, z: -130 },
  hearth: { id: 'way-hearth', x: 143, z: -8 },
  capsule: { id: 'way-capsule', x: -40, z: 113 },
  needle: { id: 'way-needle', x: 97, z: 109 },
} as const;
