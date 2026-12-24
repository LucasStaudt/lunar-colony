import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { createRandom } from '../utils/math.ts';

/** Colours of one kind of broken ground: deep in the crack, freshly split, and dust on top. */
export interface RockSkin {
  readonly deep: number;
  readonly fresh: number;
  readonly dust: number;
}

/**
 * Collects flat facets with their own colour into one geometry (one draw for a
 * whole landmark). Faces that look up are dusted with the ground they came
 * out of: that is what makes a slab belong to the Moon instead of standing on it.
 */
export class Facets {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly random: () => number;
  private readonly a = new Color();
  private readonly b = new Color();
  private readonly n = new Vector3();
  private readonly e = new Vector3();

  constructor(seed: number) {
    this.random = createRandom(seed);
  }

  /** Between lo and hi, repeatable. */
  pick(lo: number, hi: number): number {
    return lo + (hi - lo) * this.random();
  }

  /** `light` 0 (deep) to 1 (fresh). `dusty` 0 keeps the top clean. */
  face(p: Vector3, q: Vector3, r: Vector3, skin: RockSkin, light: number, dusty = 1): void {
    this.n.subVectors(q, p).cross(this.e.subVectors(r, p)).normalize();
    this.a.setHex(skin.deep).lerp(this.b.setHex(skin.fresh), Math.max(0, Math.min(1, light + this.pick(-0.13, 0.13))));
    const up = Math.max(0, Math.min(1, (this.n.y - 0.35) / 0.4)) * dusty;
    this.a.lerp(this.b.setHex(skin.dust), up * 0.85);
    for (const v of [p, q, r]) {
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(this.a.r, this.a.g, this.a.b);
    }
  }

  /**
   * A slab split off a bigger sheet: wide and thin, uneven sides, snapped top.
   * It starts `sunk` below `foot` and leans by `tilt` radians towards `yaw`.
   */
  slab(foot: Vector3, height: number, width: number, thick: number, yaw: number, tilt: number, skin: RockSkin, sunk = 1): void {
    const sides = 5 + Math.floor(this.pick(0, 2.99)), turn = this.pick(0, 6.28);
    // Yaw turns the lean direction to +Z of the slab; the broad face looks along it.
    const spin = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
    const lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tilt);
    const m = new Matrix4().compose(foot, spin.multiply(lean), new Vector3(1, 1, 1));
    const reach = Array.from({ length: sides }, () => this.pick(0.78, 1.18));
    const slope = this.pick(0.25, 0.5) * (this.random() < 0.5 ? -1 : 1);
    const ring = (t: number): Vector3[] => reach.map((k, i) => {
      const a = turn + ((i + this.pick(-0.12, 0.12)) / sides) * Math.PI * 2, f = k * (1 - 0.26 * t) * this.pick(0.94, 1.06);
      const x = Math.cos(a) * f * width * 0.5, z = Math.sin(a) * f * thick * 0.5;
      const snapped = t === 1 ? slope * x + this.pick(-0.09, 0.09) * height : 0;
      return new Vector3(x, -sunk + (height + sunk) * t + snapped, z).applyMatrix4(m);
    });
    const rings = [ring(0), ring(this.pick(0.42, 0.6)), ring(1)];
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides, lo = rings[k]!, hi = rings[k + 1]!, light = 0.18 + k * 0.38 + this.pick(-0.1, 0.16);
        this.face(lo[i]!, hi[i]!, lo[j]!, skin, light);
        this.face(lo[j]!, hi[i]!, hi[j]!, skin, light + 0.06);
      }
    }
    const top = rings[2]!, mid = top.reduce((s, v) => s.add(v), new Vector3()).multiplyScalar(1 / sides);
    for (let i = 0; i < sides; i++) this.face(mid, top[(i + 1) % sides]!, top[i]!, skin, 0.95, 0.5);
  }

  /**
   * A crystal that grew here: six uneven faces and an off-centre point, as
   * quartz ends. `axis` is the way it grew; dust only clings near the foot.
   */
  crystal(foot: Vector3, axis: Vector3, height: number, radius: number, skin: RockSkin): void {
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis), spin = this.pick(0, 6.28);
    const wide = Array.from({ length: 6 }, (_, i) => ({ a: spin + ((i + this.pick(-0.24, 0.24)) / 6) * Math.PI * 2, k: this.pick(0.8, 1.14) }));
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(turn).add(foot);
    const ring = (y: number, k: number, jag: number): Vector3[] => wide.map((w) => at(Math.cos(w.a) * w.k * k * radius, y + this.pick(-jag, jag), Math.sin(w.a) * w.k * k * radius));
    const point = Math.min(height * 0.34, radius * 2.5);
    const rings = [ring(-0.8, 1.08, 0), ring((height - point) * 0.4, 1, 0.05 * height), ring(height - point, 0.9, 0.2 * point)];
    const tip = at(this.pick(-0.34, 0.34) * radius, height, this.pick(-0.34, 0.34) * radius);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, tone = this.pick(-0.08, 0.12);
      for (let k = 0; k < 2; k++) {
        const lo = rings[k]!, hi = rings[k + 1]!;
        this.face(lo[i]!, hi[i]!, lo[j]!, skin, 0.08 + k * 0.32 + tone, 0);
        this.face(lo[j]!, hi[i]!, hi[j]!, skin, 0.14 + k * 0.34 + tone, 0);
      }
      this.face(rings[2]![i]!, tip, rings[2]![j]!, skin, 0.85 + tone, 0);
    }
  }

  /** A fallen block: a lump with flats, half sunk. */
  block(at: Vector3, sx: number, sy: number, sz: number, yaw: number, skin: RockSkin, light = 0.4): void {
    const src = new IcosahedronGeometry(1, 1).getAttribute('position'), moved = new Map<string, Vector3>();
    const m = new Matrix4().makeRotationY(yaw).setPosition(at);
    const corner = (i: number): Vector3 => {
      const key = [src.getX(i), src.getY(i), src.getZ(i)].map((v) => v.toFixed(3)).join();
      let v = moved.get(key);
      if (!v) {
        v = new Vector3().fromBufferAttribute(src, i).multiplyScalar(this.pick(0.8, 1.12));
        // Split faces: rock from a roof breaks along flats, it is not a ball.
        v.set(Math.max(-0.74, Math.min(0.74, v.x)) * sx, Math.max(-0.7, Math.min(0.66, v.y)) * sy, Math.max(-0.78, Math.min(0.78, v.z)) * sz);
        moved.set(key, v.applyMatrix4(m));
      }
      return v;
    };
    for (let i = 0; i < src.count; i += 3) this.face(corner(i), corner(i + 1), corner(i + 2), skin, light);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    return g;
  }
}
