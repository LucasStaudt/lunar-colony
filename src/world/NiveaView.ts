import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, RingGeometry, TubeGeometry, Vector3,
} from 'three';
import { enamel, lit, piece } from '../rendering/OrbitModels.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { type CapsuleCollider, capsuleCollider, type ColumnCollider } from './collision.ts';
import { planetGround } from './planetGround.ts';
import { geyserWater, glowMaterial, planetSkin, relicFoot, scatter, scatterByRegion, type Spot } from './planetKit.ts';
import { mapGeometry, mapModel } from './models/mapModel.ts';
import { chamberFloor, lake, lakeDistance, nivea, niveaGround, niveaPaint, niveaSites, niveaVertex, peak, ship, spires, ventCycle, ventPhase, vents, crags } from './niveaLand.ts';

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
  private readonly pools: MeshBasicMaterial[] = [];
  private readonly water = geyserWater(vents.map((v) => ({ x: v.x, y: niveaGround(v.x, v.z), z: v.z })), ventCycle, 3.7, 1.3);
  private readonly cores = new Map<string, { mesh: Mesh; material: MeshBasicMaterial; y: number }>();
  private readonly dish = new Group();
  private readonly beam: Mesh;
  private readonly seeds = glowMaterial(0xffb765);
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
    this.crags();
    for (const s of niveaSites) {
      const y = s.id === 'nivea-lake' ? chamberFloor(lakeDistance(s.x, s.z)) : niveaGround(s.x, s.z);
      const material = lit(0xffd27a);
      const mesh = piece(this.root, new OctahedronGeometry(0.6), material, s.x, y + 1.7, s.z);
      mesh.scale.y = 1.5;
      const foot = relicFoot(material);
      foot.position.set(s.x, y, s.z);
      this.root.add(foot);
      this.solids.push(capsuleCollider(s.id, { x: s.x, y, z: s.z }, { x: s.x, y: y + 1.4, z: s.z }, 0.7));
      this.cores.set(s.id, { mesh, material, y: y + 1.7 });
    }
  }

  private ground(): void {
    const spec = {
      half: nivea.half, cells: nivea.cells, tiles: TILES, vertex: niveaVertex,
      material: planetSkin('ice'),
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
    const props = new Group(), root = enamel(0x27546a), blooms: Spot[] = [], falls: Spot[] = [];
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4, l = 11 + (i % 9) * 2.1, x = lake.x + Math.sin(a) * l, z = lake.z + Math.cos(a) * l;
      if (Math.hypot(x - niveaSites[1].x, z - niveaSites[1].z) < 4.5) continue;
      if (i % 3 !== 0) blooms.push({ x, y: chamberFloor(l) - 0.05, z, yaw: i, s: 0.9 + (i % 4) * 0.42, tilt: 0.1 * Math.sin(i) });
      else falls.push({ x, y: lake.level - 0.72, z, yaw: i, s: 0.9 + (i % 5) * 0.4 });
    }
    scatter(g, 'ice-bloom', blooms);
    scatter(g, 'ice-bloom-light', blooms, glowMaterial(0x7ff0ff));
    scatter(g, 'ice-fall', falls);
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
    const spots: Spot[] = [];
    for (const [i, s] of spires.entries()) {
      const y = niveaGround(s.x, s.z), body = s.height * 0.72;
      // Flat tops: every spire can be landed on.
      spots.push({ x: s.x, y, z: s.z, yaw: i, s: s.radius, sy: body + 0.1 });
      this.columns.push({ id: `spire-${i}`, x: s.x, z: s.z, radius: s.radius * 0.86, top: y + body + 0.1 });
      this.blockers.push(capsuleCollider(`spire-${i}`, { x: s.x, y, z: s.z }, { x: s.x, y: y + Math.max(0.1, body - s.radius), z: s.z }, s.radius));
    }
    scatterByRegion(this.root, ['ice-spire-1', 'ice-spire-2', 'ice-spire-3'], spots, 110);
  }

  private crags(): void {
    const spots: Spot[] = [];
    for (const [i, k] of crags.entries()) {
      const y = niveaGround(k.x, k.z);
      spots.push({ x: k.x, y: y - 0.12 * k.size, z: k.z, yaw: k.yaw, s: k.size });
      const c = capsuleCollider(`crag-${i}`, { x: k.x, y, z: k.z }, { x: k.x, y: y + 0.45 * k.size, z: k.z }, 0.6 * k.size);
      this.solids.push(c);
      this.blockers.push(c);
    }
    scatterByRegion(this.root, ['ice-crag-1', 'ice-crag-2'], spots, 130);
  }

  private seedShip(): void {
    // A husk that split on impact: nose under the ice, stern in the air.
    const g = new Group(), dirX = Math.sin(ship.yaw), dirZ = Math.cos(ship.yaw), y = niveaGround(ship.x, ship.z);
    const cx = ship.x - dirZ * 9, cz = ship.z + dirX * 9, tilt = 0.5;
    g.position.set(cx, y + 3.5, cz);
    g.rotation.set(-tilt, ship.yaw, 0, 'YXZ');
    g.add(mapModel('seed-ship'), new Mesh(mapGeometry('seed-ship-light'), this.seeds));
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
    const plates: Spot[] = [];
    for (let i = 0; i < 14; i++) {
      const a = i * 0.47 + 0.4, r = 10.5 + (i % 3) * 2.6, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      if (Math.hypot(x - ship.x, z - ship.z) < 6) continue;
      plates.push({ x, y: niveaGround(x, z) - 0.2, z, yaw: a + 1.4, s: 1.1 + (i % 4) * 0.35, tilt: 0.25 });
    }
    scatter(this.root, 'ice-crag-2', plates);
  }

  private mirror(): Mesh {
    const y = niveaGround(peak.x, peak.z), base = new Group();
    base.position.set(peak.x + 3.4, y, peak.z + 3.4);
    for (const side of [-1, 1]) {
      const post = mapModel('mirror-post');
      post.position.set(side * 3.5 * 0.7, 0, -side * 3.5 * 0.7);
      post.rotation.y = side;
      base.add(post);
      this.solids.push(capsuleCollider('mirror' + side, { x: base.position.x + post.position.x, y, z: base.position.z + post.position.z }, { x: base.position.x + post.position.x, y: y + 5, z: base.position.z + post.position.z }, 0.45));
    }
    this.root.add(base);
    this.dish.position.set(base.position.x, y + 5, base.position.z);
    // Faces the colony at the origin once it is turned.
    this.dish.rotation.order = 'YXZ';
    this.dish.rotation.y = Math.atan2(-peak.x, -peak.z);
    const disc = piece(this.dish, new CylinderGeometry(3, 3, 0.18, 24), new MeshBasicMaterial({ color: 0xd8fbff }), 0, 0, 0);
    disc.rotation.x = Math.PI / 2;
    this.dish.add(mapModel('mirror-frame'));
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
    for (const [i, v] of vents.entries()) {
      const y = niveaGround(v.x, v.z), pool = glowMaterial(0x9beeff), g = new Group();
      g.position.set(v.x, y, v.z);
      g.rotation.y = i * 1.7;
      g.add(mapModel('geyser'), new Mesh(mapGeometry('geyser-light'), pool));
      this.root.add(g);
      this.pools.push(pool);
    }
    this.root.add(this.water.points);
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
    this.pools.forEach((pool, i) => {
      const { warn, blow } = ventPhase(i, time);
      pool.color.setHex(0x3f9cc8).lerp(snowWhite, blow ? 1 : warn * (0.75 + 0.25 * Math.sin(time * 18)));
    });
    this.water.draw(time);
    this.water.points.visible = !below;
    this.seeds.color.setHex(has('nivea-ship') ? 0x8effdc : 0xffb765);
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
