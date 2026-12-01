import { InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, type Texture, Vector3 } from 'three';
import { palette } from '../rendering/palette.ts';

const UP = new Vector3(0, 1, 0);

/**
 * Prints pressed into the regolith (boot prints, and the rover's tyre tracks). On the Moon they do not fade, so the
 * newest replace the oldest only when the pool is full. One draw call.
 */
export class Footprints {
  readonly mesh: InstancedMesh;
  private readonly capacity: number;
  private readonly heightAt: (x: number, z: number) => number;
  private cursor = 0;
  private used = 0;
  private readonly dummy = new Object3D();
  private readonly normal = new Vector3();
  private readonly tilt = new Quaternion();
  private readonly yawQ = new Quaternion();

  constructor(capacity: number, alphaMap: Texture, heightAt: (x: number, z: number) => number, opacity = 0.75, size = { width: 0.24, length: 0.42 }) {
    this.capacity = capacity;
    this.heightAt = heightAt;
    const geometry = new PlaneGeometry(size.width, size.length);
    geometry.rotateX(-Math.PI / 2);
    const material = new MeshBasicMaterial({
      color: palette.regolithShadow,
      alphaMap,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'footprints';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /** Stamps one print at (x, z) facing `yaw` (radians, 0 = +Z). */
  stamp(x: number, z: number, yaw: number): void {
    const e = 0.15;
    const h = this.heightAt(x, z);
    // Align with the slope so prints sit flat on crater walls.
    this.normal.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
    this.tilt.setFromUnitVectors(UP, this.normal);
    this.yawQ.setFromAxisAngle(UP, yaw);
    this.dummy.quaternion.copy(this.tilt).multiply(this.yawQ);
    this.dummy.position.set(x, h + 0.015, z);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(this.cursor, this.dummy.matrix);
    this.cursor = (this.cursor + 1) % this.capacity;
    this.used = Math.min(this.used + 1, this.capacity);
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
