import { type CapsuleCollider, capsuleCollider, sphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';

/**
 * Collision for the smaller props (playtest 22/12: many of them could be
 * walked through). Pure data. A box is a capsule along its longest side:
 * `half` is half the length of the segment, `y` its height over the ground.
 */
export interface PropShape {
  readonly half: number;
  readonly radius: number;
  readonly y: number;
  /** Set for upright props (poles, posts): top of the segment. */
  readonly top?: number;
}

/** A prop standing on the terrain; local +X (its long side) turned by `yaw`. */
export function propCollider(id: string, x: number, z: number, yaw: number, s: PropShape, floor = terrainHeight(x, z)): CapsuleCollider {
  if (s.top !== undefined) return capsuleCollider(id, { x, y: floor + s.y, z }, { x, y: floor + s.top, z }, s.radius);
  const dx = Math.cos(yaw) * s.half;
  const dz = -Math.sin(yaw) * s.half;
  return capsuleCollider(id, { x: x - dx, y: floor + s.y, z: z - dz }, { x: x + dx, y: floor + s.y, z: z + dz }, s.radius);
}

/** Work station furniture (see `buildProp` in CrewStations.ts for the sizes). */
export const stationShapes = {
  bench: { half: 0.32, radius: 0.27, y: 0.54 },
  desk: { half: 0.26, radius: 0.27, y: 0.72 },
  generator: { half: 0.1, radius: 0.27, y: 0.42 },
  crate: { half: 0.08, radius: 0.25, y: 0.22 },
  bin: { half: 0.05, radius: 0.26, y: 0.18 },
  medcase: { half: 0.08, radius: 0.24, y: 0.3 },
  planter: { half: 0.36, radius: 0.24, y: 0.12 },
  seeds: { half: 0.06, radius: 0.25, y: 0.3 },
  mast: { half: 0, radius: 0.12, y: 0, top: 1.9 },
} as const satisfies Record<string, PropShape>;

/** LUNA-3's burst crate, thruster bell and dish, as offsets from the lander. */
export function crashDebrisColliders(cx: number, cz: number): CapsuleCollider[] {
  const at = (id: string, dx: number, dz: number, lift: number, r: number) =>
    sphereCollider(id, { x: cx + dx, y: terrainHeight(cx + dx, cz + dz) + lift, z: cz + dz }, r);
  return [
    at('crash-luna3-burst', -6.2, 0.6, 0.2, 0.36),
    at('crash-luna3-bell', 2.8, 7.6, 0.3, 0.4),
    at('crash-luna3-dish', -1.8, 6.6, 0.2, 0.42),
  ];
}
