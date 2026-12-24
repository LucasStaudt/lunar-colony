import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, TubeGeometry, Vector3,
} from 'three';
import { enamel, lit, piece } from '../rendering/OrbitModels.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { fbm, smoothstep } from '../utils/math.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { type CapsuleCollider, capsuleCollider, sphereCollider } from './collision.ts';
import { planetGround } from './planetGround.ts';
import { emberSmoke, glowMaterial, lavaMaterial, planetSkin, relicFoot, scatter, scatterByRegion, type Spot } from './planetKit.ts';
import { mapGeometry, mapModel } from './models/mapModel.ts';
import { boulders, embers, embersX, fumaroles, hoodoos, inTunnel, tunnel, tunnelHalf, tunnelTop, tunnelX, vesper, vesperGround, vesperHeight, vesperSites, vesperVertex } from './vesperLand.ts';

const sand = new Color(0xe3985b), pale = new Color(0xf6c486), rust = new Color(0xb9502f), wine = new Color(0x7c2f2e), char = new Color(0x4a2a33);

/** Everything beyond the colony on Véspera. Heights and places live in `vesperLand`. */
export class VesperView {
  readonly root = new Group();
  readonly solids: CapsuleCollider[] = [];
  /** What the camera must not pass through. */
  readonly blockers: CapsuleCollider[] = [];
  private readonly cores = new Map<string, { mesh: Mesh; material: MeshBasicMaterial; y: number }>();
  private readonly wheel = new Group();
  private readonly vaneGlow = createGlow(0xffd27a, 8);
  private readonly river = lavaMaterial();
  private readonly smoke = emberSmoke(fumaroles.map((f) => ({ x: f.x, y: vesperGround(f.x, f.z) + 1.5 * f.size, z: f.z })));
  private readonly embers = glowMaterial(0xff8a3a);
  private readonly melt = glowMaterial(0xff8a3a);
  private readonly heat = new MeshBasicMaterial({ color: 0xff8a3a });
  private readonly sparks: { glow: ReturnType<typeof createGlow>; z: number; seed: number }[] = [];
  private spin = 0;

  constructor() {
    this.root.name = 'vesper-land';
    this.root.userData.noMerge = true;
    planetGround({
      half: vesper.half, cells: vesper.cells, tiles: 9, vertex: vesperVertex,
      material: planetSkin('dust'),
      paint: (x, z, h, out) => {
        const e = 1.7, slope = Math.hypot(vesperGround(x + e, z) - vesperGround(x - e, z), vesperGround(x, z + e) - vesperGround(x, z - e)) / (2 * e);
        const cliff = smoothstep(0.7, 1.5, slope);
        out.copy(sand).lerp(pale, 0.6 * smoothstep(-0.1, 0.2, fbm(x * 0.03, z * 0.03, 3)) + 0.25 * smoothstep(3, 9, h) * (1 - cliff));
        // Strata: the same bands run through every wall of the planet.
        const band = 0.5 + 0.5 * Math.sin(h * 1.15 + 0.6 * fbm(x * 0.04, z * 0.04, 2));
        out.lerp(rust, cliff * (0.55 + 0.4 * band)).lerp(wine, cliff * 0.65 * smoothstep(0.55, 0.95, 1 - band));
        if (Math.abs(z) < 240) out.lerp(char, 0.8 * (1 - smoothstep(embers.half - 1, embers.half + 6, Math.abs(x - embersX(z)))));
      },
    }, this.root, (x, z) => {
      // Open the two mouths: the wall in front of the passage is not drawn.
      if (z < tunnel.from || z > tunnel.to || Math.abs(x - tunnelX(z)) > tunnelHalf(z) + 0.6) return true;
      const h = vesperGround(x, z), e = vesper.half / vesper.cells;
      // The sheet of cliff over the mouth covers everything between the floor and the top of the mesa.
      const highest = Math.max(...[-e, e].flatMap((a) => [vesperGround(x + a, z - e), vesperGround(x + a, z + e)]));
      return h > 20 || (h < tunnel.floor + 0.35 && highest < tunnel.floor + 2);
    });
    this.passage();
    this.emberRiver();
    this.rocks();
    this.chimneys();
    this.windFlower();
    this.colossus();
    for (const s of vesperSites) {
      const y = vesperHeight(s.x, s.z, s.id === 'vesper-forge' ? 1 : Infinity), material = lit(0xffd27a);
      const mesh = piece(this.root, new OctahedronGeometry(0.6), material, s.x, y + 1.9, s.z);
      mesh.scale.y = 1.5;
      const foot = relicFoot(material);
      foot.position.set(s.x, y, s.z);
      this.root.add(foot);
      this.solids.push(capsuleCollider(s.id, { x: s.x, y, z: s.z }, { x: s.x, y: y + 1.5, z: s.z }, 0.75));
      this.cores.set(s.id, { mesh, material, y: y + 1.9 });
    }
  }

  private passage(): void {
    const from = tunnel.from + 9, to = tunnel.to - 9, rows = 46, around = 14;
    const position: number[] = [], color: number[] = [], index: number[] = [], c = new Color();
    for (let r = 0; r <= rows; r++) {
      const z = from + (r / rows) * (to - from), cx = tunnelX(z), w = tunnelHalf(z) + 0.4, top = tunnelTop(z);
      for (let a = 0; a <= around; a++) {
        const t = (a / around) * Math.PI, bump = 1 + 0.07 * Math.sin(r * 2.3 + a * 1.7);
        const y = Math.max(-0.3, Math.sin(t) ** 0.62 * top * bump);
        position.push(cx + Math.cos(t) * w * bump, tunnel.floor + y, z);
        c.copy(wine).lerp(rust, 0.35 + 0.35 * Math.sin(y * 1.15 + r)).lerp(char, 0.35);
        color.push(c.r, c.g, c.b);
        if (r < rows && a < around) {
          const p = r * (around + 1) + a, q = p + around + 1;
          index.push(p, p + 1, q, p + 1, q + 1, q);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.root.add(new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide })));
    // Floor inside, with two seams of ember that show the way.
    const props = new Group(), dark = enamel(0x6b3a35);
    const strip = (offset: number, width: number, lift: number, material: MeshBasicMaterial | ReturnType<typeof enamel>): void => {
      const pos: number[] = [], idx: number[] = [];
      for (let r = 0; r <= 60; r++) {
        const z = from - 3 + (r / 60) * (to - from + 6), x = tunnelX(z) + offset * (tunnelHalf(z) - 1.1);
        const half = width || tunnelHalf(z) + 0.6;
        pos.push(x - half, tunnel.floor + lift, z, x + half, tunnel.floor + lift, z);
        if (r < 60) { const p = r * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      props.add(new Mesh(g, material));
    };
    strip(0, 0, 0.03, dark);
    strip(-1, 0.22, 0.09, this.heat);
    strip(1, 0.22, 0.09, this.heat);
    const skin = planetSkin('dust');
    skin.side = DoubleSide;
    // The cliff above each mouth: the same surface as the ground, clipped by the arch.
    for (const [out, way] of [[tunnel.to + 8, -1], [tunnel.from - 8, 1]] as const) {
      const pos: number[] = [], col: number[] = [], idx: number[] = [], nu = 18, nv = 7, mid = tunnelX(way < 0 ? to : from), w = tunnelHalf(way < 0 ? to : from) + 1.6;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = -1 + (2 * i) / nu, x = mid + u * w, arch = tunnel.floor + Math.max(2.6, Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(u) * 1.12) ** 2)) ** 0.62 * tunnelTop(way < 0 ? to : from));
        const y = arch + (24.4 - arch) * (j / nv);
        let z = out;
        for (let k = 0; k < 160 && vesperGround(x, z) < y; k++) z += way * 0.2;
        pos.push(x, y, z);
        const band = 0.5 + 0.5 * Math.sin(y * 1.15 + 0.6 * fbm(x * 0.04, z * 0.04, 2));
        c.copy(sand).lerp(rust, 0.55 + 0.4 * band).lerp(wine, 0.65 * smoothstep(0.55, 0.95, 1 - band));
        col.push(c.r, c.g, c.b);
        if (i < nu && j < nv) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.root.add(new Mesh(g, skin));
    }
    // A mouth of worn rock at each end.
    for (const [z, turn] of [[from + 0.5, Math.PI], [to - 0.5, 0]] as const) {
      const mouth = mapModel('tunnel-mouth');
      mouth.position.set(tunnelX(z), tunnel.floor, z);
      mouth.rotation.y = turn;
      this.root.add(mouth);
    }
    // The forge: a cold crucible and the pillars of its hall.
    const site = vesperSites[0], pillars: Spot[] = [];
    for (let i = 0; i < 5; i++) {
      const z = -145 + i * 5, side = i % 2 ? 1 : -1, x = tunnelX(z) + side * (tunnelHalf(z) - 1.2);
      pillars.push({ x, y: tunnel.floor, z, yaw: i * 1.7, s: 0.95, sy: tunnelTop(z) * 0.86 });
      this.solids.push(capsuleCollider('forge-pillar' + i, { x, y: tunnel.floor, z }, { x, y: tunnel.floor + 6, z }, 0.95));
    }
    const bx = site.x - 0.4, bz = site.z - 4.6;
    scatter(this.root, 'forge-pillar', pillars);
    const forge = new Group();
    forge.position.set(bx, tunnel.floor, bz);
    forge.add(mapModel('crucible'), new Mesh(mapGeometry('crucible-light'), this.melt));
    this.root.add(forge);
    this.solids.push(capsuleCollider('crucible', { x: bx, y: tunnel.floor, z: bz }, { x: bx, y: tunnel.floor + 0.7, z: bz }, 1.9));
    for (let i = 0; i < 9; i++) {
      const z = -124 - i * 2.6, side = i % 2 ? 1 : -1;
      piece(props, new OctahedronGeometry(0.4 + (i % 3) * 0.2), this.heat, tunnelX(z) + side * (tunnelHalf(z) - 0.5), tunnel.floor + 2.2 + (i % 4) * 1.2, z).scale.y = 1.8;
    }
    // The glow is animated, so those pieces keep their own material.
    props.traverse((o) => { if (o instanceof Mesh && o.material === this.heat) o.userData.noMerge = true; });
    mergeStaticMeshes(props);
    this.root.add(props);
  }

  private emberRiver(): void {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = 160;
    for (let i = 0; i <= n; i++) {
      const z = -238 + (i / n) * 476, x = embersX(z);
      pos.push(x - embers.half - 0.6, embers.level, z, x + embers.half + 0.6, embers.level, z);
      uv.push(0, z, 1, z);
      if (i < n) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    this.root.add(new Mesh(g, this.river));
    for (let i = 0; i < 12; i++) {
      const glow = createGlow(0xff8a3a, 7), z = -210 + i * 38;
      glow.position.set(embersX(z), 0, z);
      this.root.add(glow);
      this.sparks.push({ glow, z, seed: i * 1.7 });
    }
  }

  private rocks(): void {
    const spots: Spot[] = [];
    for (const [i, b] of boulders.entries()) {
      const y = vesperGround(b.x, b.z);
      spots.push({ x: b.x, y: y - 0.05 * b.radius, z: b.z, yaw: i * 1.3, s: b.radius });
      const c = sphereCollider('dust-rock-' + i, { x: b.x, y: y + b.radius * 0.3, z: b.z }, b.radius * 0.97);
      this.solids.push(c);
      this.blockers.push(c);
    }
    scatterByRegion(this.root, ['dust-rock-1', 'dust-rock-2', 'dust-rock-3'], spots, 130);
  }

  /** Stones the wind left standing, and the vents that breathe along the river. */
  private chimneys(): void {
    const tall: [Spot[], Spot[]] = [[], []];
    for (const [i, h] of hoodoos.entries()) {
      const y = vesperGround(h.x, h.z), height = (h.kind ? 5.2 : 7.4) * h.radius;
      tall[h.kind].push({ x: h.x, y, z: h.z, yaw: h.yaw, s: h.radius });
      const c = capsuleCollider('hoodoo-' + i, { x: h.x, y: y + 0.4, z: h.z }, { x: h.x, y: y + height - 1.4 * h.radius, z: h.z }, 1.2 * h.radius);
      this.solids.push(c);
      this.blockers.push(c);
    }
    scatter(this.root, 'hoodoo-1', tall[0]);
    scatter(this.root, 'hoodoo-2', tall[1]);
    const cones = fumaroles.map((f, i) => ({ x: f.x, y: vesperGround(f.x, f.z), z: f.z, yaw: i * 2.1, s: f.size }));
    scatter(this.root, 'fumarole', cones);
    scatter(this.root, 'fumarole-light', cones, this.embers);
    cones.forEach((f, i) => this.solids.push(capsuleCollider('fumarole-' + i, { x: f.x, y: f.y - 0.6 * f.s, z: f.z }, { x: f.x, y: f.y + 0.75 * f.s, z: f.z }, 0.95 * f.s)));
    this.root.add(this.smoke.points);
  }

  private windFlower(): void {
    // A Nári wind wheel on the last step: seen from the colony, turning slowly.
    const s = vesperSites[1], x = s.x - 3.5, z = s.z + 4, y = vesperGround(x, z), mast = mapModel('wind-mast');
    mast.position.set(x, y, z);
    this.root.add(mast);
    this.solids.push(capsuleCollider('wind-mast', { x, y, z }, { x, y: y + 9, z }, 0.55));
    this.wheel.position.set(x, y + 11, z);
    this.wheel.rotation.order = 'YXZ';
    this.wheel.rotation.y = Math.atan2(-x, -z);
    this.wheel.add(mapModel('wind-wheel'));
    this.root.add(this.wheel);
    this.vaneGlow.position.copy(this.wheel.position);
    this.root.add(this.vaneGlow);
  }

  private colossus(): void {
    // Something enormous lay down here. The dunes kept the ribs and the skull.
    const s = vesperSites[2], bone = enamel(0xf3e2c2), old = enamel(0xcfae84), g = new Group(), yaw = 0.5;
    const at = (side: number, along: number) => ({ x: s.x + Math.cos(yaw) * side + Math.sin(yaw) * along, z: s.z - Math.sin(yaw) * side + Math.cos(yaw) * along });
    const spine: Vector3[] = [];
    for (let i = 0; i < 9; i++) {
      const along = -20 + i * 5.2, size = 8.6 - Math.abs(i - 3.4) * 1.05, c = at(0, along), y = vesperGround(c.x, c.z);
      spine.push(new Vector3(c.x, y + size * 1.22, c.z));
      for (const side of [-1, 1]) {
        if (i === 6 && side > 0) continue; // One fell long ago.
        const pts = [[0, 1.22], [0.62, 1.12], [1, 0.62], [0.98, 0.1], [0.78, -0.22]].map(([u, v]) => {
          const p = at(side * u! * size * 0.8, along + (1 - v!) * 1.1);
          return new Vector3(p.x, y + v! * size, p.z);
        });
        piece(g, new TubeGeometry(new CatmullRomCurve3(pts), 12, 0.42, 6), i % 2 ? bone : old, 0, 0, 0);
        const foot = at(side * size * 0.79, along + 0.9), top = at(side * size * 0.79, along + 0.5);
        const c2 = capsuleCollider(`rib-${i}${side}`, { x: foot.x, y: y - 0.5, z: foot.z }, { x: top.x, y: y + size * 0.6, z: top.z }, 0.5);
        this.solids.push(c2);
        this.blockers.push(c2);
      }
    }
    piece(g, new TubeGeometry(new CatmullRomCurve3(spine), 40, 0.75, 7), bone, 0, 0, 0);
    const head = at(0, 29), hy = vesperGround(head.x, head.z), skull = new Group();
    skull.position.set(head.x, hy + 2.6, head.z);
    skull.rotation.set(0.22, yaw, 0.08);
    skull.add(mapModel('colossus-skull'));
    this.root.add(skull);
    mergeStaticMeshes(g);
    this.root.add(g);
    const nose = at(0, 33.5);
    const c = capsuleCollider('skull', { x: head.x, y: hy + 2.6, z: head.z }, { x: nose.x, y: hy + 1.6, z: nose.z }, 3.2);
    this.solids.push(c);
    this.blockers.push(c);
  }

  update(time: number, dt: number, has: (id: string) => boolean): void {
    this.river.uniforms.clock!.value = time;
    this.smoke.draw(time);
    this.embers.color.setRGB(1, 0.42 + 0.12 * Math.sin(time * 2.1), 0.1);
    const warm = has('vesper-forge') ? 1 : 0.62 + 0.08 * Math.sin(time * 1.3);
    this.heat.color.setRGB(warm, warm * 0.2, 0.02);
    this.melt.color.setRGB(warm, warm * 0.34, 0.05);
    for (const s of this.sparks) {
      const k = (time * 0.13 + s.seed) % 1;
      s.glow.position.y = embers.level + k * 7;
      s.glow.material.opacity = 0.34 * Math.sin(k * Math.PI);
    }
    this.spin += dt * (has('vesper-wind') ? 1.5 : 0.22);
    this.wheel.rotation.z = this.spin;
    this.vaneGlow.material.color.setHex(has('vesper-wind') ? 0x70ffde : 0xffd27a);
    this.vaneGlow.material.opacity = 0.3 + 0.45 * Math.max(0, Math.sin(time * 1.4)) ** 3;
    for (const [id, c] of this.cores) {
      const done = has(id);
      c.material.color.setHex(done ? 0x70ffde : 0xffd27a);
      c.mesh.rotation.y = time;
      c.mesh.position.y = c.y + 0.12 * Math.sin(time * 2);
      c.mesh.scale.set(done ? 0.55 : 1, done ? 0.8 : 1.5, done ? 0.55 : 1);
    }
  }

  /** True where the camera would sit inside rock. */
  static solid(x: number, y: number, z: number, bodyY: number, bodyX: number, bodyZ: number): boolean {
    if (inTunnel(bodyX, bodyZ, bodyY)) {
      const inside = inTunnel(x, z, y) && y < tunnel.floor + tunnelTop(z) * 0.86 && Math.abs(x - tunnelX(z)) < tunnelHalf(z) - 0.5;
      return !inside && vesperGround(x, z) > y - 0.2;
    }
    return vesperHeight(x, z, y) - 0.9 > y;
  }
}
