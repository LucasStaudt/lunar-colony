import type { BufferGeometry } from 'three';
import { terrainHeight } from './terrainHeight.ts';

/**
 * Lays a flat decal (a geometry lying in XZ, centred on the origin) onto the
 * ground: turns it by `yaw`, moves it to (x, z) and sets every vertex just
 * above the terrain under it. The geometry must be subdivided finely enough
 * (~0.7 m) to follow the slope. Playtest 13/12: a flat scorch mark floated up
 * to 0.9 m above the dips around LUNA-3 and read as a shadow in mid-air.
 * The result is in world coordinates: put the mesh at the origin.
 */
export function drapeOnGround<T extends BufferGeometry>(geometry: T, x: number, z: number, yaw: number, lift: number): T {
  const pos = geometry.getAttribute('position');
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    pos.setXYZ(i, wx, terrainHeight(wx, wz) + lift, wz);
  }
  pos.needsUpdate = true;
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/** Subdivisions for a side of `length` metres (about 0.7 m each). */
export function decalSegments(length: number): number {
  return Math.max(2, Math.ceil(length / 0.7));
}
