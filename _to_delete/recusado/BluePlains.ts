import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { toon } from '../rendering/toon.ts';
import { capsuleCollider, type CapsuleCollider } from './collision.ts';
import { swells } from './regions.ts';
import { terrainHeight } from './terrainHeight.ts';

/** Cross-section of a breaking swell, 1 m tall. x: the way it falls. First and last points are buried. */
const outline = [
  [-1.9, -0.2], [-1.3, 0.07], [-0.78, 0.3], [-0.36, 0.6], [0.02, 0.88], [0.44, 1.02],
  [0.9, 0.97], [1.26, 0.72], [1.36, 0.46], [1.16, 0.6], [0.84, 0.74], [0.46, 0.66], [0.22, 0.42], [0.2, 0.16], [0.5, -0.02], [0.85, -0.2],
] as const;
/** The outline with its corners rounded: three points per span. */
const profile: readonly (readonly [number, number])[] = outline.slice(0, -1).flatMap((p1, i) => {
  const p0 = outline[Math.max(0, i - 1)]!;
  const p2 = outline[i + 1]!;
  const p3 = outline[Math.min(outline.length - 1, i + 2)]!;
  return [0, 1 / 3, 2 / 3].map((u) => [0, 1].map((k) => 0.5 * (2 * p1[k]! + (p2[k]! - p0[k]!) * u
    + (2 * p0[k]! - 5 * p1[k]! + 4 * p2[k]! - p3[k]!) * u * u + (3 * p1[k]! - p0[k]! - 3 * p2[k]! + p3[k]!) * u ** 3)) as unknown as [number, number]);
});
/** Index of the falling edge in `profile`. */
const LIP = 24;
/** The thin edge that catches the light, just before the drop. */
const lip = [LIP - 2, LIP - 1, LIP] as const;
const STEPS = 24;

interface Swell { x: number; z: number; yaw: number; length: number; height: number }

/** Tall shoulder at one end, long tail at the other, as a wave that breaks sideways. */
function swellHeight(s: number): number {
  return Math.sin(Math.PI * Math.min(1, Math.max(0, s)) ** 0.66) ** 0.7;
}

/** Point of the swell in world space. `s` 0..1 along the crest. */
function place(w: Swell, s: number, px: number, py: number): [number, number, number] {
  const envelope = swellHeight(s);
  const chop = 1 + 0.08 * Math.sin(s * 9 + w.x) + 0.035 * Math.sin(s * 23 + w.z);
  const h = w.height * envelope * chop;
  const along = (s - 0.5) * w.length;
  // The crest bows forward in the middle and trails at the ends.
  const across = px * h * 0.92 + w.length * 0.16 * (1 - 4 * (s - 0.5) ** 2);
  const sin = Math.sin(w.yaw);
  const cos = Math.cos(w.yaw);
  const x = w.x + across * sin + along * cos;
  const z = w.z + across * cos - along * sin;
  return [x, terrainHeight(x, z) + py * h - (1 - envelope) * 0.5, z];
}

const deep = new Color(0x1f4a76);
const face = new Color(0x3b79a8);
const pale = new Color(0xb8e2ee);

function body(w: Swell): BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const c = new Color();
  const quad = (s0: number, s1: number, i: number): void => {
    const [a, b] = [profile[i]!, profile[i + 1]!];
    const corners = [place(w, s0, a[0], a[1]), place(w, s1, a[0], a[1]), place(w, s1, b[0], b[1]), place(w, s0, b[0], b[1])];
    // Layers of cooled lava: hollow dark, back lighter towards the crest.
    const y = (a[1] + b[1]) / 2;
    c.copy(deep).lerp(face, i < LIP ? 0.25 + Math.max(0, y) * 0.75 : 0.04);
    if (i < LIP && i % 4 === 1) c.lerp(pale, 0.4);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      points.push(...corners[k]!);
      colors.push(c.r, c.g, c.b);
    }
  };
  for (let j = 0; j < STEPS; j++) for (let i = 0; i < profile.length - 1; i++) quad(j / STEPS, (j + 1) / STEPS, i);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function foam(w: Swell): BufferGeometry {
  const points: number[] = [];
  // Same stations along the crest as the stone, pushed a little off its skin.
  const at = (s: number, k: number): [number, number, number] => {
    const p = profile[lip[k]!]!;
    const drip = k === lip.length - 1 ? 0.02 + 0.1 * Math.abs(Math.sin(s * 37 + w.x)) : 0;
    return place(w, s, p[0] + 0.03, p[1] + 0.035 - drip);
  };
  for (let j = 1; j < STEPS - 1; j++) for (let k = 0; k < lip.length - 1; k++) {
    const [s0, s1] = [j / STEPS, (j + 1) / STEPS];
    const q = [at(s0, k), at(s1, k), at(s1, k + 1), at(s0, k + 1)];
    for (const n of [0, 1, 2, 0, 2, 3]) points.push(...q[n]!);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  return g;
}

/** What the player bumps into: the back, the wall and the lip. The hollow under the crest stays open. */
export function swellColliders(): CapsuleCollider[] {
  const list: CapsuleCollider[] = [];
  swellSet().forEach((w, n) => {
    const low = n % 2 === 1;
    const parts = low ? 3 : 4;
    for (let j = 0; j < parts; j++) {
      const s0 = 0.08 + (0.84 * j) / parts;
      const s1 = 0.08 + (0.84 * (j + 1)) / parts;
      const h = w.height * swellHeight((s0 + s1) * 0.5);
      const add = (id: string, x: number, y: number, r: number): void => {
        const [ax, ay, az] = place(w, s0, x, y);
        const [bx, by, bz] = place(w, s1, x, y);
        list.push(capsuleCollider(`swell-${n}-${j}-${id}`, { x: ax, y: ay, z: az }, { x: bx, y: by, z: bz }, r * h));
      };
      add('back', -0.9, -0.08, 0.3);
      add('wall', -0.18, 0.28, 0.36);
      if (low) continue;
      add('crest', 0.34, 0.78, 0.22);
      add('lip', 1, 0.8, 0.14);
    }
  });
  return list;
}

/** Each swell pulls a lower one behind it. */
function swellSet(): Swell[] {
  return swells.flatMap((w) => {
    const back = w.height * 1.55 + 2.2;
    const x = w.x - Math.sin(w.yaw) * back;
    const z = w.z - Math.cos(w.yaw) * back;
    return [w, { x, z, yaw: w.yaw + 0.14, length: w.length * 0.62, height: w.height * 0.42 }];
  });
}

/** Silhouette of the blue plains: a sea of lava that set in mid-swell. */
export class BluePlains {
  readonly root = new Group();
  private readonly waves: { group: Group; foam: MeshBasicMaterial; x: number; z: number; delay: number }[] = [];
  private lit = 0;

  constructor() {
    this.root.name = 'blue-plains';
    this.root.userData.noMerge = true;
    const rock = toon(0xffffff, { vertexColors: true }).clone();
    rock.side = DoubleSide;
    const set = swellSet();
    for (let i = 0; i < set.length; i += 2) {
      const group = new Group();
      const edge = new MeshBasicMaterial({ color: 0xc9f1fa, side: DoubleSide });
      for (const w of [set[i]!, set[i + 1]!]) {
        const stone = new Mesh(body(w), rock);
        stone.receiveShadow = true;
        group.add(stone, new Mesh(foam(w), edge));
      }
      this.root.add(group);
      this.waves.push({ group, foam: edge, x: set[i]!.x, z: set[i]!.z, delay: 0 });
    }
  }

  /** The singing stone answers: the light runs from (x, z) through every crest. */
  wake(x: number, z: number, instant = false): void {
    for (const w of this.waves) w.delay = instant ? 0 : Math.hypot(w.x - x, w.z - z) / 42;
    this.lit = instant ? 100 : 0.001;
  }

  update(x: number, z: number, time: number, dt: number, daylight: number): void {
    if (this.lit > 0) this.lit += dt;
    for (const [i, w] of this.waves.entries()) {
      w.group.visible = Math.hypot(x - w.x, z - w.z) < 170;
      if (!w.group.visible) continue;
      const since = this.lit > 0 ? this.lit - w.delay : -1;
      // Resting: pale by day, dim at night. Awake: a slow tide of light.
      const rest = 0.3 + 0.62 * daylight;
      const flash = since > 0 ? Math.exp(-since * 1.4) : 0;
      const tide = since > 0 ? 0.14 * Math.sin(time * 0.9 - i * 0.8) : 0;
      const k = Math.max(rest, since > 0 ? 0.86 + tide : 0) + flash;
      w.foam.color.setRGB(0.5 * k + flash, 0.86 * k, 0.95 * k);
    }
  }
}
