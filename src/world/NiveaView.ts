import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, RingGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { bar, enamel, lit, piece } from '../rendering/OrbitModels.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { type CapsuleCollider, capsuleCollider, type ColumnCollider } from './collision.ts';
import { planetGround } from './planetGround.ts';
import { chamberFloor, lake, lakeDistance, nivea, niveaGround, niveaPaint, niveaSites, niveaVertex, peak, ship, spires, ventPhase, vents } from './niveaLand.ts';

const TILES = 9;
const pale = new Color(0x9edbe6), deepBlue = new Color(0x1f5f9c), snowWhite = new Color(0xe9fbff), glaze = new Color(0x6fc3e6), shade = new Color(0x74b5cf);

/** Everything beyond the colony on Nívea. Heights and places live in `niveaLand`. */
export class NiveaView {
  readonly root = new Group();
  readonly columns: ColumnCollider[] = [];
  readonly solids: CapsuleCollider[] = [];
  /** What the camera must not pass through. */
  readonly blockers: CapsuleCollider[] = [];
  /** Ice above the chamber: hidden while the camera is below it. */
  private readonly sheet = new Group();
  private readonly chamber = new Group();
  private readonly plume: ReturnType<typeof createGlow>[] = [];
  private readonly puffs: { rim: MeshBasicMaterial; jet: Mesh }[] = [];
  private readonly cores = new Map<string, { mesh: Mesh; material: MeshBasicMaterial; y: number }>();
  private readonly dish = new Group();
  private readonly beam: Mesh;
  private readonly beaconLight = createGlow(0xffd27a, 9);
  private turn = 0;

  constructor() {
    this.root.name = 'nivea-land';
    this.root.userData.noMerge = true;
    this.ground();
    this.under();
    this.groves();
    this.seedShip();
    this.beam = this.mirror();
    this.blowers();
    for (const s of niveaSites) {
      const y = s.id === 'nivea-lake' ? chamberFloor(lakeDistance(s.x, s.z)) : niveaGround(s.x, s.z);
      const material = lit(0xffd27a);
      const mesh = piece(this.root, new OctahedronGeometry(0.6), material, s.x, y + 1.7, s.z);
      mesh.scale.y = 1.5;
      const foot = new Group();
      foot.position.set(s.x, y, s.z);
      piece(foot, new CylinderGeometry(0.75, 1.15, 0.7, 7), enamel(0x3f5f78), 0, 0.3, 0);
      piece(foot, new TorusGeometry(0.85, 0.07, 5, 14), enamel(0xb67d52), 0, 0.68, 0).rotation.x = Math.PI / 2;
      mergeStaticMeshes(foot);
      this.root.add(foot);
      this.solids.push(capsuleCollider(s.id, { x: s.x, y, z: s.z }, { x: s.x, y: y + 1.4, z: s.z }, 0.7));
      this.cores.set(s.id, { mesh, material, y: y + 1.7 });
    }
  }

  private ground(): void {
    const spec = {
      half: nivea.half, cells: nivea.cells, tiles: TILES, vertex: niveaVertex,
      material: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      paint: (x: number, z: number, h: number, out: Color) => {
        const { deep, snow, sheet } = niveaPaint(x, z, h);
        out.copy(pale).lerp(shade, 0.25 + 0.25 * Math.sin(x * 0.05) * Math.cos(z * 0.06)).lerp(snowWhite, snow * 0.85).lerp(deepBlue, deep * 0.9).lerp(glaze, sheet * 0.9);
      },
    };
    const inner = lake.hole + 3;
    planetGround(spec, this.root, (x, z) => lakeDistance(x, z) >= lake.roof - 2);
    planetGround(spec, this.sheet, (x, z) => { const l = lakeDistance(x, z); return l < lake.roof - 2 && l >= inner; });
    // A clean edge around the hole, thick enough to read as ice.
    const lip = piece(this.sheet, new RingGeometry(lake.hole, inner + 2.6, 40, 1), enamel(0xd9f7ff), lake.x, lake.level + 0.09, lake.z);
    lip.rotation.x = -Math.PI / 2;
    // Pressure cracks run out from it.
    const crack = lit(0xc9f4ff);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.3 * Math.sin(i * 5), points: Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const r = lake.hole + 2 + k * (5 + (i % 3) * 1.6), b = a + 0.13 * Math.sin(k * 2.1 + i);
        points.push(new Vector3(lake.x + Math.sin(b) * r, lake.level + 0.1, lake.z + Math.cos(b) * r));
      }
      piece(this.sheet, new TubeGeometry(new CatmullRomCurve3(points), 18, 0.07, 3), crack, 0, 0, 0);
    }
    this.root.add(this.sheet);
  }

  private under(): void {
    const g = this.chamber, rings = 22, around = 44;
    const position: number[] = [], color: number[] = [], index: number[] = [], c = new Color();
    for (let r = 0; r <= rings; r++) for (let a = 0; a <= around; a++) {
      const l = (r / rings) * lake.roof, t = (a / around) * Math.PI * 2, h = chamberFloor(l);
      position.push(lake.x + Math.sin(t) * l, h, lake.z + Math.cos(t) * l);
      c.set(0x2b7fb0).lerp(snowWhite, 0.55 * Math.exp(-l / 9)).lerp(deepBlue, Math.min(0.7, l / 48) + 0.1 * Math.sin(a * 3 + r));
      color.push(c.r, c.g, c.b);
      if (r < rings && a < around) {
        const p = r * (around + 1) + a, q = p + around + 1;
        index.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    g.add(new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    // Daylight glowing through the roof.
    const roof = piece(g, new RingGeometry(lake.hole, lake.roof, 44, 5), new MeshBasicMaterial({ color: 0x5fb9e4 }), lake.x, lake.level - 0.7, lake.z);
    roof.rotation.x = Math.PI / 2;
    const wall = piece(g, new CylinderGeometry(lake.hole, lake.hole, 0.9, 40, 1, true), new MeshBasicMaterial({ color: 0xbdf1ff, side: DoubleSide }), lake.x, lake.level - 0.35, lake.z);
    wall.name = 'hole-edge';
    const props = new Group(), crystal = lit(0x7ff0ff), root = enamel(0x27546a);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, l = 12 + (i % 7) * 2.3, x = lake.x + Math.sin(a) * l, z = lake.z + Math.cos(a) * l;
      if (Math.hypot(x - niveaSites[1].x, z - niveaSites[1].z) < 4.5) continue;
      const up = i % 3 !== 0, h = 0.9 + (i % 4) * 0.7;
      const m = piece(props, new OctahedronGeometry(1), i % 2 ? crystal : root, x, up ? chamberFloor(l) + h * 0.5 : lake.level - 0.9 - h * 0.6, z);
      m.scale.set(0.34, h, 0.34);
      m.rotation.z = 0.24 * Math.sin(i);
    }
    // Roots hang from the ice and all lean to the chamber's heart.
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, l = 24, from = new Vector3(lake.x + Math.sin(a) * l, lake.level - 0.8, lake.z + Math.cos(a) * l);
      const to = new Vector3(niveaSites[1].x, chamberFloor(14) + 0.2, niveaSites[1].z);
      const mid = from.clone().lerp(to, 0.45).add(new Vector3(0, -6.5, 0));
      piece(props, new TubeGeometry(new CatmullRomCurve3([from, mid, to]), 16, 0.16, 5), root, 0, 0, 0);
    }
    mergeStaticMeshes(props);
    g.add(props);
    this.root.add(g);
    for (let i = 0; i < 4; i++) {
      const glow = createGlow(0x9be9ff, 6);
      glow.position.set(lake.x, 0, lake.z);
      this.plume.push(glow);
      this.root.add(glow);
    }
  }

  private groves(): void {
    const mats = [enamel(0x5fa6cf), enamel(0x86c9e2), enamel(0x3f7fb4)], tip = enamel(0xf0ffff);
    const near = new Map<string, Group>();
    for (const [i, s] of spires.entries()) {
      const key = `${Math.round(s.x / 70)},${Math.round(s.z / 70)}`;
      let g = near.get(key);
      if (!g) near.set(key, (g = new Group()));
      const y = niveaGround(s.x, s.z), body = s.height * 0.72;
      const m = piece(g, new CylinderGeometry(s.radius * 0.72, s.radius, body + 1.5, 6), mats[i % 3]!, s.x, y + body / 2 - 0.75, s.z);
      m.rotation.y = i;
      // Flat tops: every spire can be landed on.
      piece(g, new CylinderGeometry(s.radius * 0.76, s.radius * 0.76, 0.24, 6), tip, s.x, y + body, s.z).rotation.y = i;
      if (i % 2) piece(g, new ConeGeometry(s.radius * 0.24, s.height * 0.3, 5), tip, s.x + s.radius * 0.75, y + s.height * 0.1, s.z + s.radius * 0.5).rotation.z = s.tilt * 3;
      this.columns.push({ id: `spire-${i}`, x: s.x, z: s.z, radius: s.radius * 0.86, top: y + body + 0.1 });
      this.blockers.push(capsuleCollider(`spire-${i}`, { x: s.x, y, z: s.z }, { x: s.x, y: y + Math.max(0.1, body - s.radius), z: s.z }, s.radius));
    }
    for (const g of near.values()) {
      mergeStaticMeshes(g);
      this.root.add(g);
    }
  }

  private seedShip(): void {
    // A husk that split on impact: nose under the ice, stern in the air.
    const g = new Group(), dirX = Math.sin(ship.yaw), dirZ = Math.cos(ship.yaw), y = niveaGround(ship.x, ship.z);
    const cx = ship.x - dirZ * 9, cz = ship.z + dirX * 9, tilt = 0.5;
    g.position.set(cx, y + 3.5, cz);
    g.rotation.set(-tilt, ship.yaw, 0, 'YXZ');
    const husk = enamel(0x4a3a55), rib = enamel(0xb67d52), inside = lit(0xffb765), leaf = enamel(0x2f7d74);
    const hull = piece(g, new SphereGeometry(1, 20, 14, 0.5, Math.PI * 2 - 1.0), husk, 0, 0, 0);
    hull.scale.set(5, 4.6, 17);
    const core = piece(g, new SphereGeometry(1, 14, 10), inside, 0, 0, 0);
    core.scale.set(3.1, 2.9, 13.4);
    for (let i = -4; i <= 4; i++) {
      const k = Math.sqrt(Math.max(0.05, 1 - (i * 3.4 / 17) ** 2));
      const ring = piece(g, new TorusGeometry(1, 0.05, 6, 28), rib, 0, 0, i * 3.4);
      ring.scale.set(5.15 * k, 4.75 * k, 7);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, curve = new CatmullRomCurve3([[0.8, 12.5], [3.4, 17], [4.6, 22], [3.2, 27]].map(([r, z]) => new Vector3(Math.sin(a) * r!, Math.cos(a) * r!, z!)));
      piece(g, new TubeGeometry(curve, 12, 0.42, 6), i % 2 ? rib : leaf, 0, 0, 0);
    }
    mergeStaticMeshes(g);
    this.root.add(g);
    const along = (k: number) => ({ x: cx + dirX * Math.cos(tilt) * k, y: y + 3.5 + Math.sin(tilt) * k, z: cz + dirZ * Math.cos(tilt) * k });
    for (const [a, b, r] of [[-9, -2, 4.1], [-2, 6, 4.5], [6, 13, 3.2]] as const) {
      const part = capsuleCollider('seed-ship' + a, along(a), along(b), r);
      this.solids.push(part);
      this.blockers.push(part);
    }
    const stern = along(27);
    this.beaconLight.position.set(stern.x, stern.y, stern.z);
    this.root.add(this.beaconLight);
    // Plates of ice pushed up around the hull.
    const plates = new Group(), slab = enamel(0xc4ecf7);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.55 + 0.4, r = 12 + (i % 3) * 2.5, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      if (Math.hypot(x - ship.x, z - ship.z) < 6) continue;
      const p = bar(plates, slab, x, niveaGround(x, z) + 0.3, z, 3.2, 0.5, 2.3);
      p.rotation.set(0.5 * Math.cos(a), a, 0.45);
    }
    mergeStaticMeshes(plates);
    this.root.add(plates);
  }

  private mirror(): Mesh {
    const y = niveaGround(peak.x, peak.z), frame = enamel(0xb67d52), stone = enamel(0x4c4850);
    const base = new Group();
    base.position.set(peak.x + 3.4, y, peak.z + 3.4);
    for (const side of [-1, 1]) {
      const post = piece(base, new CylinderGeometry(0.26, 0.5, 5.4, 6), stone, side * 3.5 * 0.7, 2.5, -side * 3.5 * 0.7);
      this.solids.push(capsuleCollider('mirror' + side, { x: base.position.x + post.position.x, y, z: base.position.z + post.position.z }, { x: base.position.x + post.position.x, y: y + 5, z: base.position.z + post.position.z }, 0.45));
    }
    mergeStaticMeshes(base);
    this.root.add(base);
    this.dish.position.set(base.position.x, y + 5, base.position.z);
    // Faces the colony at the origin once it is turned.
    this.dish.rotation.order = 'YXZ';
    this.dish.rotation.y = Math.atan2(-peak.x, -peak.z);
    const disc = piece(this.dish, new CylinderGeometry(3, 3, 0.18, 24), new MeshBasicMaterial({ color: 0xd8fbff }), 0, 0, 0);
    disc.rotation.x = Math.PI / 2;
    piece(this.dish, new TorusGeometry(3.05, 0.2, 6, 24), frame, 0, 0, 0);
    this.root.add(this.dish);
    const from = this.dish.position.clone(), to = new Vector3(0, 4, 8), length = from.distanceTo(to);
    const beam = new Mesh(new CylinderGeometry(2.8, 1.5, length, 12, 1, true), new MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
    beam.position.copy(from).lerp(to, 0.5);
    beam.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), from.clone().sub(to).normalize());
    beam.visible = false;
    this.root.add(beam);
    return beam;
  }

  private blowers(): void {
    for (const v of vents) {
      const y = niveaGround(v.x, v.z), rim = lit(0x9beeff), g = new Group();
      g.position.set(v.x, y, v.z);
      piece(g, new TorusGeometry(1.5, 0.16, 6, 20), rim, 0, 0.12, 0).rotation.x = Math.PI / 2;
      const jet = piece(g, new ConeGeometry(1.2, 9, 10, 1, true), new MeshBasicMaterial({ color: 0xd9faff, transparent: true, opacity: 0.4, depthWrite: false, side: DoubleSide }), 0, 4.5, 0);
      jet.rotation.x = Math.PI;
      this.root.add(g);
      this.puffs.push({ rim, jet });
    }
  }

  update(time: number, dt: number, has: (id: string) => boolean, below: boolean, at: { x: number; z: number }): void {
    this.sheet.visible = !below;
    this.plume.forEach((p, i) => {
      const k = (time * 0.12 + i / 4) % 1;
      p.position.y = lake.level - 2 + k * 30;
      p.position.x = lake.x + Math.sin(k * 5 + i) * 1.6;
      p.scale.setScalar(5 + k * 13);
      p.material.opacity = 0.34 * Math.sin(k * Math.PI);
      p.visible = !below;
    });
    this.puffs.forEach(({ rim, jet }, i) => {
      const { warn, blow } = ventPhase(i, time);
      rim.color.setHex(blow ? 0xffffff : 0x4f9fc4).lerp(snowWhite, blow ? 0 : warn);
      jet.visible = blow || warn > 0.35;
      jet.scale.set(blow ? 1 : 0.35, blow ? 1 : 0.18 * warn, blow ? 1 : 0.35);
      jet.position.y = 4.5 * jet.scale.y;
    });
    for (const [id, c] of this.cores) {
      const done = has(id);
      c.material.color.setHex(done ? 0x70ffde : 0xffd27a);
      c.mesh.rotation.y = time;
      c.mesh.position.y = c.y + 0.12 * Math.sin(time * 2);
      c.mesh.scale.set(done ? 0.55 : 1, done ? 0.8 : 1.5, done ? 0.55 : 1);
    }
    const done = has('nivea-mirror');
    this.turn += ((done ? 1 : 0) - this.turn) * (1 - Math.exp(-dt * 1.4));
    this.dish.rotation.x = -1.15 + 1.38 * this.turn;
    // From inside, the shaft of light would only fog the view.
    this.beam.visible = this.turn > 0.9 && Math.hypot(at.x - peak.x, at.z - peak.z) > 30 && Math.hypot(at.x, at.z - 8) > 9;
    this.beaconLight.material.color.setHex(has('nivea-ship') ? 0x70ffde : 0xffd27a);
    this.beaconLight.material.opacity = 0.35 + 0.5 * Math.max(0, Math.sin(time * 1.6)) ** 3;
  }

  /** At once, for a world entered after the mirror was already turned. */
  settle(has: (id: string) => boolean): void {
    this.turn = has('nivea-mirror') ? 1 : 0;
  }
}
