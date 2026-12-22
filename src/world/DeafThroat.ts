import { BufferGeometry, CatmullRomCurve3, Color, DodecahedronGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { createRandom } from '../utils/math.ts';
import { capsuleCollider, type CapsuleCollider } from './collision.ts';
import { throatPath } from './regions.ts';
import { terrainHeight } from './terrainHeight.ts';

type Flat = { x: number; z: number };

/** Ribs in pairs across the approach: [along the path 0..1, height, half width]. */
const ribs = [[0.06, 4.6, 5.4], [0.3, 6, 5.9], [0.54, 7.4, 6.2], [0.78, 8.6, 6.6]] as const;

const curve = new CatmullRomCurve3(throatPath.map((p) => new Vector3(p.x, 0, p.z)));

/** A crooked line on the ground from `a` to `b`. */
function crooked(a: Flat, b: Flat, sway: number, random: () => number): Flat[] {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(3, Math.round(length / 1.1));
  const nx = -(b.z - a.z) / length;
  const nz = (b.x - a.x) / length;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    const k = i === 0 || i === steps ? 0 : (random() - 0.5) * sway;
    return { x: a.x + (b.x - a.x) * u + nx * k, z: a.z + (b.z - a.z) * u + nz * k };
  });
}

/** A strip laid on the ground along `line`, tapering to nothing at the far end. */
function strip(line: readonly Flat[], width: number, lift: number, out: number[]): void {
  const edge = (i: number, side: number): number[] => {
    const p = line[i]!;
    const before = line[Math.max(0, i - 1)]!;
    const after = line[Math.min(line.length - 1, i + 1)]!;
    const len = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    const u = i / (line.length - 1);
    const w = width * (0.55 + 0.45 * Math.sin(i * 2.3)) * (1 - u * 0.92) * side;
    const x = p.x - ((after.z - before.z) / len) * w;
    const z = p.z + ((after.x - before.x) / len) * w;
    return [x, terrainHeight(x, z) + lift, z];
  };
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1)];
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
}

function sheet(points: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  return g;
}

/** A horn: six-sided tube that thins out to a point. */
function horn(path: readonly Vector3[], radius: number): BufferGeometry {
  const line = new CatmullRomCurve3([...path]);
  const n = 12;
  const rings = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const p = line.getPoint(u);
    const t = line.getTangent(u);
    const side = new Vector3(0, 1, 0).cross(t).normalize();
    const up = t.clone().cross(side);
    const r = radius * (1 - u) ** 0.75 * (1 + 0.16 * (i % 2)) + 0.03;
    return Array.from({ length: 6 }, (_, k) => {
      const a = (k * Math.PI) / 3 + i * 0.12;
      return p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    });
  });
  const points: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
    const m = (k + 1) % 6;
    const [a, b, c, d] = [rings[i]![k]!, rings[i]![m]!, rings[i + 1]![m]!, rings[i + 1]![k]!];
    for (const v of [a, b, c, a, c, d]) points.push(v.x, v.y, v.z);
  }
  const g = sheet(points);
  g.computeVertexNormals();
  return g;
}

function ribPath(u: number, side: number, height: number, half: number): Vector3[] {
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u);
  const nx = -t.z * side;
  const nz = t.x * side;
  return ([[1.12, -0.7], [1.16, height * 0.36], [0.92, height * 0.72], [0.36, height]] as const).map(([k, y]) => {
    const x = p.x + nx * half * k + t.x * y * 0.16;
    const z = p.z + nz * half * k + t.z * y * 0.16;
    return new Vector3(x, terrainHeight(p.x + nx * half * 1.12, p.z + nz * half * 1.12) + y, z);
  });
}

export function throatColliders(): CapsuleCollider[] {
  return ribs.flatMap(([u, height, half], i) => [-1, 1].flatMap((side) => {
    const path = ribPath(u, side, height, half);
    return [0, 1].map((k) => capsuleCollider(`throat-rib-${i}-${side}-${k}`, path[k]!, path[k + 1]!, 0.5 - k * 0.12));
  }));
}

const alive = new Color(0xff3b20);
const cooled = new Color(0x3d8f78);

/**
 * The way down to the nest: scorched ground, red fissures that beat like a
 * heart and stone ribs closing over the path. Once the Devourer is gone the
 * fissures cool to the green of the roots.
 */
export class DeafThroat {
  readonly root = new Group();
  private readonly glow = new MeshBasicMaterial({ color: alive, side: DoubleSide });
  private readonly vein = new MeshBasicMaterial({ color: alive });

  constructor() {
    this.root.name = 'deaf-throat';
    this.root.userData.noMerge = true;
    const random = createRandom(7311);
    const stone = toon(0x3a2f45);
    const bone = toon(0x5d4552);
    const scar: number[] = [];
    const fire: number[] = [];
    const crack = (a: Flat, b: Flat, width: number, sway: number): Flat[] => {
      const line = crooked(a, b, sway, random);
      strip(line, width * 2.5, 0.05, scar);
      strip(line, width, 0.085, fire);
      return line;
    };
    // Two main fissures flank the path. Branches run outwards, so the middle stays readable.
    for (const side of [-1, 1]) {
      const points = [0, 0.25, 0.5, 0.75, 0.97].map((u) => {
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u);
        const off = side * (2.5 + 0.7 * Math.sin(u * 9));
        return { x: p.x - t.z * off, z: p.z + t.x * off };
      });
      for (let i = points.length - 1; i > 0; i--) {
        const line = crack(points[i]!, points[i - 1]!, 0.16 + i * 0.05, 1.3);
        for (let b = 1; b < line.length - 1; b += 2) {
          const from = line[b]!;
          const u = i / (points.length - 1);
          const t = curve.getTangentAt(Math.min(1, u));
          const reach = 3.5 + random() * 8;
          const lean = (random() - 0.3) * 4;
          const to = { x: from.x - t.z * side * reach - t.x * lean, z: from.z + t.x * side * reach - t.z * lean };
          const branch = crack(from, to, 0.12 + random() * 0.09, 1.5);
          const mid = branch[Math.floor(branch.length / 2)]!;
          crack(mid, { x: mid.x + (random() - 0.5) * 6, z: mid.z + (random() - 0.5) * 6 }, 0.08, 1);
        }
      }
    }
    this.root.add(new Mesh(sheet(scar), new MeshBasicMaterial({ color: 0x1c1520, side: DoubleSide })));
    this.root.add(new Mesh(sheet(fire), this.glow));

    const still = new Group();
    const shard = new DodecahedronGeometry(1);
    for (const [i, [u, height, half]] of ribs.entries()) for (const side of [-1, 1]) {
      const path = ribPath(u, side, height, half);
      still.add(new Mesh(horn(path, 0.62), i % 2 ? stone : bone));
      // A red seam up the inside of each rib.
      const p = curve.getPointAt(u);
      const seam = path.map((v) => v.clone().add(new Vector3(p.x - v.x, 0, p.z - v.z).normalize().multiplyScalar(0.36)));
      still.add(new Mesh(horn(seam.slice(0, 3), 0.17), this.vein));
      for (let k = 0; k < 4; k++) {
        const x = path[0]!.x + (random() - 0.5) * 2.6;
        const z = path[0]!.z + (random() - 0.5) * 2.6;
        const r = 0.25 + random() * 0.42;
        const m = new Mesh(shard, k % 2 ? stone : bone);
        m.position.set(x, terrainHeight(x, z) + r * 0.2, z);
        m.scale.set(r, r * 1.3, r);
        m.rotation.set(random(), random() * 6, random());
        still.add(m);
      }
    }
    mergeStaticMeshes(still);
    for (const m of still.children) m.castShadow = true;
    this.root.add(still);
  }

  update(distance: number, time: number, quiet: boolean): void {
    this.root.visible = distance < 175;
    if (!this.root.visible) return;
    // Lub-dub, then a pause. Afterwards only a slow breath is left.
    const phase = time % 1.9;
    const beat = Math.exp(-(((phase - 0.18) / 0.1) ** 2)) + 0.7 * Math.exp(-(((phase - 0.5) / 0.12) ** 2));
    const k = quiet ? 0.6 + 0.12 * Math.sin(time * 0.8) : 0.5 + 0.8 * beat;
    this.glow.color.copy(quiet ? cooled : alive).multiplyScalar(k);
    this.vein.color.copy(quiet ? cooled : alive).multiplyScalar(k * 0.8);
  }
}
