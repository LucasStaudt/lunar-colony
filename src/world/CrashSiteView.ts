import { mergeOwnedStatic } from '../rendering/mergeStatic.ts';
import { BoxGeometry, Euler, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, type Sprite, SphereGeometry, Vector3 } from 'three';
import { crateTexture, scorchTexture } from '../rendering/paintedTextures.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { type CapsuleCollider, capsuleCollider, sphereCollider } from './collision.ts';
import { decalSegments, drapeOnGround } from './groundDecal.ts';
import { crashDebrisColliders } from './propColliders.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

const UP = new Vector3(0, 1, 0);

/** Where the bigger debris lies, as offsets from the lander (x, z). Kept off the path to the base. */
const TANK = { dx: -3.2, dz: -2.6, yaw: 0.5 };
const SOLAR = { dx: 6.6, dz: 0.8 };

/**
 * LUNA-3, the player's lander: on its side with a snapped leg, a scorch
 * fan, scattered cargo, a smoke plume that rises and thins (no air: it
 * spreads and falls, it doesn't billow) and sparks from a torn panel.
 * Playtest 13/12 ("mais destroços… ar de abandono"): torn hull panels, a
 * rolled-off fuel tank, a broken solar wing, cables, a thruster bell, a
 * burst crate, the furrow it dug sliding in and a field of small pieces.
 * The scorch is a soft painted mark (the old hard ellipse read as a
 * broken shadow).
 */
export class CrashSiteView {
  readonly root = new Group();
  private readonly smoke: { sprite: Sprite; age: number; life: number; vx: number; vz: number; vy: number }[] = [];
  private readonly sparks: Sprite[] = [];
  private readonly random = createRandom(303);
  private smokeTimer = 0;
  private readonly origin: { x: number; y: number; z: number };

  constructor() {
    const c = worldData.crashSite;
    const y = terrainHeight(c.x, c.z);
    this.origin = { x: c.x, y, z: c.z };
    this.root.name = 'crash-luna3';

    // Soft scorch under the lander, and the furrow it dug sliding in.
    const mark = (seed: number, x: number, z: number, w: number, d: number, rot: number, opacity: number): void => {
      const geometry = new PlaneGeometry(w, d, decalSegments(w), decalSegments(d));
      geometry.rotateX(-Math.PI / 2);
      drapeOnGround(geometry, x, z, rot, 0.06);
      const m = new Mesh(
        geometry,
        new MeshBasicMaterial({ color: palette.ink, alphaMap: scorchTexture(seed), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      );
      m.userData.noMerge = true;
      this.root.add(m);
    };
    mark(31, c.x, c.z, 11, 8, c.yaw, 0.55);
    mark(47, c.x + 3.4, c.z + 6.2, 4, 11, Math.atan2(0.5, 0.85), 0.4);

    const body = new Group();
    body.position.set(c.x, y + 1.05, c.z);
    body.rotation.set(0, c.yaw, 1.15); // on its side
    this.root.add(body);
    const cream = toon(palette.cream);
    const orange = toon(palette.orange);
    const ink = toon(palette.inkSoft);
    const metal = toon(palette.metal);
    const add = (mesh: Mesh, x: number, y2: number, z: number, parent: Group = body): Mesh => {
      mesh.position.set(x, y2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    add(new Mesh(new CylinderGeometry(1.2, 1.35, 1.6, 8), cream), 0, 0, 0);
    add(new Mesh(new CylinderGeometry(1.36, 1.36, 0.22, 8), orange), 0, -0.55, 0);
    add(new Mesh(new CylinderGeometry(0.7, 1.15, 0.7, 8), cream), 0, 1.1, 0);
    add(new Mesh(new CylinderGeometry(0.35, 0.35, 0.12, 12), ink), 0, 1.5, 0); // docking hatch
    add(new Mesh(new CylinderGeometry(.44,.44,.08,12), orange),0,1.46,0);
    add(new Mesh(new BoxGeometry(.44,.09,.085), metal),0,1.6,0).rotation.y=.7;
    add(new Mesh(new BoxGeometry(.64,.49,.11), ink),.7,.3,.98);
    for (const a of [.45,2.3,4.1]) {
      const crack = add(new Mesh(new BoxGeometry(.019,.17,.012),ink),
        .7 - Math.sin(a)*.08,.3 + Math.cos(a)*.08,1.08);
      crack.rotation.z=a;
    }
    add(new Mesh(new BoxGeometry(0.5, 0.36, 0.05), toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 0.4 })), 0.7, 0.3, 1.05); // cracked window
    add(new Mesh(new CylinderGeometry(0.5, 0.8, 0.6, 10), toon(palette.inkSoft)), 0, -1.05, 0); // engine bell
    // Legs: two still attached (bent), one snapped off lying nearby.
    for (const a of [0.4, 2.5]) {
      const leg = add(new Mesh(new CylinderGeometry(0.06, 0.06, 1.8, 5), metal), Math.cos(a) * 1.2, -0.9, Math.sin(a) * 1.2);
      leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    const snapped = add(new Mesh(new CylinderGeometry(0.06, 0.06, 1.8, 5), metal), c.x + 2.6, y + 0.08, c.z - 1.2, this.root);
    snapped.rotation.set(Math.PI / 2, 0.8, 0);
    add(new Mesh(new CylinderGeometry(0.22, 0.22, 0.05, 10), metal), c.x + 3.3, y + 0.05, c.z - 1.9, this.root);
    // Torn panel + cargo thrown out.
    const panel = add(new Mesh(new BoxGeometry(1.2, 0.05, 0.8), orange), c.x - 2.4, y + 0.25, c.z + 1.8, this.root);
    panel.rotation.set(0.3, 0.9, 0.4);
    const crate = toon(0xffffff, { map: crateTexture('L3') });
    add(new Mesh(new BoxGeometry(0.55, 0.55, 0.55), crate), c.x + 1.8, y + 0.27, c.z + 2.6, this.root).rotation.y = 0.5;
    add(new Mesh(new BoxGeometry(0.4, 0.4, 0.4), crate), c.x - 3.2, y + 0.2, c.z - 0.6, this.root).rotation.set(0.4, 1.2, 0.2);

    this.addDebris(c.x, c.z, { cream, orange, ink, metal, crate });

    for (let i = 0; i < 3; i++) {
      const spark = createGlow(palette.mustard, 0.5);
      spark.material.opacity = 0;
      spark.position.set(c.x - 0.9 + i * 0.25, y + 1.6, c.z + 0.7);
      this.root.add(spark);
      this.sparks.push(spark);
    }
    for (let i = 0; i < 14; i++) {
      const puff = createGlow(palette.regolithShadow, 1);
      puff.material.blending = NormalBlending;
      puff.material.opacity = 0;
      this.root.add(puff);
      this.smoke.push({ sprite: puff, age: 99, life: 1, vx: 0, vz: 0, vy: 0 });
    }
    // US-03: fewer draw calls (parts kept in fields stay separate).
    mergeOwnedStatic(this, this.root);
  }

  /** The wreckage field around the lander (static: merged into a few draws). */
  private addDebris(cx: number, cz: number, m: { cream: Mesh['material']; orange: Mesh['material']; ink: Mesh['material']; metal: Mesh['material']; crate: Mesh['material'] }): void {
    const root = this.root;
    /** A piece lying on the ground at an offset from the lander, `sink` metres into the dust. */
    const place = (mesh: Mesh, dx: number, dz: number, lift: number, rx: number, ry: number, rz: number, shadow = true): Mesh => {
      const x = cx + dx;
      const z = cz + dz;
      mesh.position.set(x, terrainHeight(x, z) + lift, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };
    const petrolDark = toon(palette.petrolDark);

    // Torn hull panels, one still with its orange stripe.
    place(new Mesh(new BoxGeometry(1.7, 0.06, 1.1), m.cream), -4.6, 3.6, 0.18, 0.22, 0.6, -0.12);
    place(new Mesh(new BoxGeometry(1.5, 0.07, 0.24), m.orange), -4.5, 3.5, 0.24, 0.22, 0.6, -0.12);
    place(new Mesh(new BoxGeometry(1.2, 0.06, 0.9), m.cream), 5.4, 4.8, 0.25, -0.35, 2.1, 0.3);
    place(new Mesh(new BoxGeometry(0.7, 0.05, 0.5), m.cream), 1.6, 8.4, 0.08, 0.1, 1.2, 0.05);

    // Fuel tank that rolled off: a capsule with an orange band and a valve.
    const tank = new Group();
    const tankBody = new Mesh(new CylinderGeometry(0.45, 0.45, 1.2, 12), m.metal);
    tankBody.rotation.z = Math.PI / 2;
    const endA = new Mesh(new SphereGeometry(0.45, 12, 6), m.metal);
    endA.position.x = 0.6;
    const endB = endA.clone();
    endB.position.x = -0.6;
    const band = new Mesh(new CylinderGeometry(0.47, 0.47, 0.16, 12), m.orange);
    band.rotation.z = Math.PI / 2;
    band.position.x = 0.25;
    const valve = new Mesh(new CylinderGeometry(0.07, 0.07, 0.3, 6), m.ink);
    valve.position.set(-0.2, 0.5, 0);
    for (const part of [tankBody, endA, endB, band, valve]) {
      part.castShadow = true;
      part.receiveShadow = true;
      tank.add(part);
    }
    const tx = cx + TANK.dx;
    const tz = cz + TANK.dz;
    tank.position.set(tx, terrainHeight(tx, tz) + 0.36, tz);
    tank.rotation.set(0, TANK.yaw, 0.18);
    root.add(tank);

    // Broken solar wing: frame + dark cells, one corner dug into the dust.
    const solar = new Group();
    const frame = new Mesh(new BoxGeometry(2.2, 0.06, 1.1), m.metal);
    solar.add(frame);
    for (const [x, z] of [[-0.55, -0.27], [0.0, -0.27], [-0.55, 0.27], [0.0, 0.27], [0.55, 0.27]] as const) {
      const cell = new Mesh(new BoxGeometry(0.5, 0.03, 0.48), petrolDark);
      cell.position.set(x, 0.04, z);
      solar.add(cell);
    }
    const strut = new Mesh(new CylinderGeometry(0.04, 0.04, 1.4, 5), m.metal);
    strut.rotation.z = Math.PI / 2;
    strut.position.set(-1.6, 0, 0.1);
    solar.add(strut);
    for (const part of solar.children as Mesh[]) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
    const sx = cx + SOLAR.dx;
    const sz = cz + SOLAR.dz;
    solar.position.set(sx, terrainHeight(sx, sz) + 0.32, sz);
    solar.rotation.set(0.5, 2.6, -0.25);
    root.add(solar);

    // Thruster bell and a dish antenna, thrown clear.
    place(new Mesh(new ConeGeometry(0.42, 0.75, 10, 1, true), m.ink), 2.8, 7.6, 0.3, 1.25, 0.4, 0);
    place(new Mesh(new CylinderGeometry(0.55, 0.12, 0.2, 12), m.cream), -1.8, 6.6, 0.18, 0.9, 0, 0.5);

    // A burst crate and its lid.
    place(new Mesh(new BoxGeometry(0.6, 0.45, 0.6), m.crate), -6.2, 0.6, 0.2, 0.05, 0.3, 0.12);
    place(new Mesh(new BoxGeometry(0.62, 0.06, 0.62), m.crate), -5.2, 1.7, 0.05, 0.08, 1.1, 0.4);

    // Cables torn out of the lander, trailing on the ground.
    let px = -0.8;
    let pz = 1.2;
    for (const [nx, nz] of [[-1.6, 2.4], [-1.9, 3.6], [-1.4, 4.6]] as const) {
      const len = Math.hypot(nx - px, nz - pz);
      const cable = new Mesh(new CylinderGeometry(0.035, 0.035, len, 4), m.ink);
      place(cable, (px + nx) / 2, (pz + nz) / 2, 0.05, 0, Math.atan2(nx - px, nz - pz), 0, false);
      cable.rotation.set(Math.PI / 2, 0, 0);
      cable.rotateOnWorldAxis(UP, Math.atan2(nx - px, nz - pz));
      px = nx;
      pz = nz;
    }

    // A field of small pieces (deterministic, so it is the same every game).
    const random = createRandom(909);
    const smallBox = new BoxGeometry(1, 1, 1);
    const mats = [m.cream, m.metal, m.ink, m.cream, m.orange];
    for (let i = 0; i < 18; i++) {
      const ang = random() * Math.PI * 2;
      const dist = 3 + random() * 7;
      const dx = Math.cos(ang) * dist;
      const dz = Math.sin(ang) * dist;
      // Keep the walk from the wake spot to the base clear of clutter underfoot.
      if (dz < -3 && dx > -5 && dx < 5) continue;
      const piece = new Mesh(smallBox, mats[i % mats.length]);
      const s = 0.12 + random() * 0.28;
      piece.scale.set(s * (1 + random()), s * 0.35, s);
      place(piece, dx, dz, s * 0.1, random() * 0.6, random() * Math.PI, random() * 0.6, s > 0.25);
    }
  }

  static colliders(): CapsuleCollider[] {
    const c = worldData.crashSite;
    const y = terrainHeight(c.x, c.z);
    const ax = Math.cos(c.yaw) * 0.9;
    const az = -Math.sin(c.yaw) * 0.9;
    const tx = c.x + TANK.dx;
    const tz = c.z + TANK.dz;
    const tankY = terrainHeight(tx, tz) + 0.4;
    const half = { x: Math.cos(TANK.yaw) * 0.6, z: -Math.sin(TANK.yaw) * 0.6 };
    // The solar wing rests tilted, its high edge at waist height. The small pieces lie flat: walked over.
    const sx = c.x + SOLAR.dx;
    const sz = c.z + SOLAR.dz;
    const along = new Vector3(0.85, 0, 0).applyEuler(new Euler(0.5, 2.6, -0.25));
    const sy = terrainHeight(sx, sz) + 0.32;
    return [
      ...crashDebrisColliders(c.x, c.z),
      capsuleCollider('crash-luna3-solar', { x: sx - along.x, y: sy - along.y, z: sz - along.z }, { x: sx + along.x, y: sy + along.y, z: sz + along.z }, 0.3),
      capsuleCollider('crash-luna3', { x: c.x - ax, y: y + 1.0, z: c.z - az }, { x: c.x + ax, y: y + 1.0, z: c.z + az }, 1.25),
      sphereCollider('crash-luna3-crate', { x: c.x + 1.8, y: y + 0.3, z: c.z + 2.6 }, 0.4),
      capsuleCollider('crash-luna3-tank', { x: tx - half.x, y: tankY, z: tz - half.z }, { x: tx + half.x, y: tankY, z: tz + half.z }, 0.45),
    ];
  }

  update(dt: number): void {
    const r = this.random;
    // Smoke: a slow trickle of puffs that rise, spread and fade.
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.35;
      const puff = this.smoke.find((p) => p.age >= p.life);
      if (puff) {
        puff.age = 0;
        puff.life = 3.5 + r() * 2;
        puff.vx = (r() - 0.5) * 0.3;
        puff.vz = (r() - 0.5) * 0.3;
        puff.vy = 0.7 + r() * 0.4;
        puff.sprite.position.set(this.origin.x - 0.4, this.origin.y + 1.7, this.origin.z + 0.3);
      }
    }
    for (const p of this.smoke) {
      if (p.age >= p.life) {
        p.sprite.material.opacity = 0;
        continue;
      }
      p.age += dt;
      const t = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * (1 - t * 0.7) * dt;
      p.sprite.position.z += p.vz * dt;
      p.sprite.scale.setScalar(0.8 + t * 3.2);
      p.sprite.material.opacity = 0.42 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * (1 - t);
    }
    // Sparks: random crackle from the torn panel.
    for (const s of this.sparks) s.material.opacity = r() < 0.06 ? 1 : Math.max(0, s.material.opacity - dt * 8);
  }
}
