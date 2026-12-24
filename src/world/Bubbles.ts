import { IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { palette } from '../rendering/palette.ts';
import { createRandom } from '../utils/math.ts';

const COUNT = 26;
/** How many of them keep leaving once the geode is tuned. */
const LOOSE = 12;

/** Air caught in the ice of the geode; after the scan some of it rises and thins out. */
export class Bubbles {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial({ color: palette.moonGlass }), COUNT);
  private readonly seats: { at: Vector3; size: number; phase: number }[] = [];
  private readonly m = new Matrix4();

  constructor(heart: Vector3, mouth: Vector3, radius: number) {
    const random = createRandom(77), side = new Vector3(0, 1, 0).cross(mouth).normalize(), up = mouth.clone().cross(side);
    for (let i = 0; i < COUNT; i++) {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / COUNT) * radius * 0.62;
      const deep = 0.14 + 0.52 * (r / (radius * 0.62)) ** 2;
      const at = heart.clone().addScaledVector(mouth, radius * deep).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      this.seats.push({ at, size: 0.05 + random() ** 2 * 0.13, phase: random() });
    }
    this.mesh.frustumCulled = false;
    this.update(0, false);
  }

  update(time: number, loose: boolean): void {
    this.seats.forEach(({ at, size, phase }, i) => {
      let y = 0, s = size * (1 + 0.08 * Math.sin(time * 2 + phase * 9));
      if (loose && i % 2 === 0 && i / 2 < LOOSE) {
        const k = (time * 0.16 + phase) % 1;
        y = k * 3.4;
        s = size * (1 + k * 1.1) * Math.min(1, (1 - k) * 2.2);
      }
      this.mesh.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(at.x + (y ? Math.sin(time + phase * 20) * 0.12 : 0), at.y + y, at.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
