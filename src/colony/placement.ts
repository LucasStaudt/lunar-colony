import { type CapsuleCollider, capsuleCollider } from '../world/collision.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import type { BuildingDefinition } from './buildingDefinitions.ts';

export type BuildPad = (typeof worldData.buildPads)[number];

export const PAD_SIZE = 3.4;
const PAD_THICKNESS = 0.5;

export function findPad(padId: string): BuildPad | undefined {
  return worldData.buildPads.find((p) => p.id === padId);
}

/**
 * Height of the pad's top surface. The slab sits on the highest corner so it
 * never floats; the lower corners are buried in the regolith.
 */
export function padTopY(pad: BuildPad): number {
  const h = PAD_SIZE / 2;
  let top = terrainHeight(pad.x, pad.z);
  for (const [dx, dz] of [[-h, -h], [h, -h], [h, h], [-h, h]] as const) top = Math.max(top, terrainHeight(pad.x + dx, pad.z + dz));
  return top + 0.06;
}

export function padSlabCenterY(pad: BuildPad): number {
  return padTopY(pad) - PAD_THICKNESS / 2;
}

export { PAD_THICKNESS };

export function buildingYaw(pad: BuildPad, rotation: 0 | 1 | 2 | 3): number {
  return pad.yaw + (rotation * Math.PI) / 2;
}

/** Definition colliders transformed to world space for a pad and rotation. */
export function worldColliders(def: BuildingDefinition, pad: BuildPad, rotation: 0 | 1 | 2 | 3, idPrefix: string): CapsuleCollider[] {
  const yaw = buildingYaw(pad, rotation);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const y0 = padTopY(pad);
  const toWorld = (x: number, y: number, z: number) => ({ x: pad.x + x * c + z * s, y: y0 + y, z: pad.z - x * s + z * c });
  return def.colliders.map((cap, i) =>
    capsuleCollider(`${idPrefix}-${i}`, toWorld(cap.ax, cap.ay, cap.az), toWorld(cap.bx, cap.by, cap.bz), cap.radius),
  );
}
