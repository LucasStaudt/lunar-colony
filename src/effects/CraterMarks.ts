import { InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { palette } from '../rendering/palette.ts';
import { craterTextures } from '../rendering/paintedTextures.ts';

const UP = new Vector3(0, 1, 0);

export interface Crater {
  x: number;
  z: number;
  /** Radius in metres. */
  r: number;
}

/**
 * Craters left by meteor impacts (playtest: "poderia deixar um buraco no
 * chão"). Painted onto the ground like the footprints: a dark bowl and a
 * bright lip, tilted with the slope. Two draw calls. The oldest goes when the
 * pool is full; the list is saved with the meteor showers.
 */
export class CraterMarks {
  readonly floor: InstancedMesh;
  readonly rim: InstancedMesh;
  readonly craters: Crater[] = [];
  private readonly capacity: number;
  private readonly heightAt: (x: number, z: number) => number;
  private readonly dummy = new Object3D();
  private readonly normal = new Vector3();

  constructor(capacity: number, heightAt: (x: number, z: number) => number) {
    this.capacity = capacity;
    this.heightAt = heightAt;
    const tex = craterTextures();
    const geometry = new PlaneGeometry(2, 2);
    geometry.rotateX(-Math.PI / 2);
    const layer = (color: number, alphaMap: typeof tex.floor, opacity: number, offset: number) =>
      new MeshBasicMaterial({ color, alphaMap, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
    this.floor = new InstancedMesh(geometry, layer(palette.regolithShadow, tex.floor, 0.85, -4), capacity);
    this.rim = new InstancedMesh(geometry, layer(palette.regolithLight, tex.rim, 0.9, -5), capacity);
    for (const m of [this.floor, this.rim]) {
      m.count = 0;
      m.frustumCulled = false;
      m.name = 'craters';
    }
  }

  add(crater: Crater): void {
    this.craters.push(crater);
    if (this.craters.length > this.capacity) this.craters.shift();
    this.rebuild();
  }

  /** From a save: replaces the list. */
  set(list: readonly Crater[]): void {
    this.craters.length = 0;
    for (const c of list.slice(-this.capacity)) this.craters.push(c);
    this.rebuild();
  }

  private rebuild(): void {
    const tilt = new Quaternion();
    this.craters.forEach((c, i) => {
      const e = c.r * 0.5;
      this.normal.set(this.heightAt(c.x - e, c.z) - this.heightAt(c.x + e, c.z), 2 * e, this.heightAt(c.x, c.z - e) - this.heightAt(c.x, c.z + e)).normalize();
      tilt.setFromUnitVectors(UP, this.normal);
      this.dummy.quaternion.copy(tilt);
      this.dummy.position.set(c.x, this.heightAt(c.x, c.z) + 0.03, c.z);
      // Slight turn per crater so the ejecta rays do not all line up.
      this.dummy.rotateY((c.x * 12.9898 + c.z * 78.233) % (Math.PI * 2));
      this.dummy.scale.set(c.r, 1, c.r);
      this.dummy.updateMatrix();
      this.floor.setMatrixAt(i, this.dummy.matrix);
      this.rim.setMatrixAt(i, this.dummy.matrix);
    });
    for (const m of [this.floor, this.rim]) {
      m.count = this.craters.length;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Loading: keeps only well-formed craters. */
export function restoreCraters(raw: unknown): Crater[] {
  if (!Array.isArray(raw)) return [];
  const out: Crater[] = [];
  for (const c of raw) {
    if (typeof c !== 'object' || c === null) continue;
    const { x, z, r } = c as Record<string, unknown>;
    if (typeof x === 'number' && typeof z === 'number' && typeof r === 'number' && [x, z, r].every(Number.isFinite) && r > 0 && r < 10) out.push({ x, z, r });
  }
  return out;
}
