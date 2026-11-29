import { type CapsuleCollider, capsuleCollider } from './collision.ts';
import type { PropDef } from './LooseProps.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * Escape pod on the east plateau (M7). Lies on its side next to the red
 * beacon, hatch facing the base, with a heavy slab jammed against it.
 * Pure data shared by visuals, collisions and the rescue logic.
 */
export interface PodLayout {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Direction the hatch faces (towards the base), as atan2(dx, dz). */
  readonly facing: number;
  /** Pod axis yaw (perpendicular to the hatch direction). */
  readonly axisYaw: number;
  readonly length: number;
  readonly radius: number;
  /** Point on the ground in front of the hatch (interaction / exit). */
  readonly hatchX: number;
  readonly hatchZ: number;
  readonly slab: PropDef;
}

export function podLayout(): PodLayout {
  const p = worldData.pod;
  const facing = Math.atan2(worldData.base.x - p.x, worldData.base.z - p.z);
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  const radius = 1.05;
  const ground = terrainHeight(p.x, p.z);
  return {
    x: p.x,
    y: ground + radius * 0.55, // a bit buried
    z: p.z,
    facing,
    axisYaw: facing + Math.PI / 2,
    length: 3.4,
    radius,
    hatchX: p.x + fx * (radius + 1.1),
    hatchZ: p.z + fz * (radius + 1.1),
    slab: { id: 'prop-pod-slab', x: p.x + fx * (radius + 0.55), z: p.z + fz * (radius + 0.55), radius: 0.7, mass: 4 },
  };
}

export function podColliders(l: PodLayout): CapsuleCollider[] {
  const ax = Math.sin(l.axisYaw) * (l.length / 2 - l.radius * 0.6);
  const az = Math.cos(l.axisYaw) * (l.length / 2 - l.radius * 0.6);
  return [capsuleCollider('escape-pod', { x: l.x - ax, y: l.y, z: l.z - az }, { x: l.x + ax, y: l.y, z: l.z + az }, l.radius)];
}

/** The hatch counts as free once the slab has moved this far from where it fell. */
export const SLAB_FREE_DISTANCE = 1.2;
