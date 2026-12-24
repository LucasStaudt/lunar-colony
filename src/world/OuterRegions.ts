import { Group, Mesh, Vector3 } from 'three';
import type { GameServices } from '../app/services.ts';
import type { GameState } from '../core/GameState.ts';
import { basaltSites, glassSites } from '../progression/archive.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { Bubbles } from './Bubbles.ts';
import { Facets, type RockSkin } from './brokenRock.ts';
import { Caverns } from './Caverns.ts';
import { type CapsuleCollider, capsuleCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';

type Site = (typeof glassSites)[number] | (typeof basaltSites)[number];

const iceSkin: RockSkin = { deep: 0x5b8ca0, fresh: 0xd2e8ea, dust: palette.regolithMid };
const crustSkin: RockSkin = { deep: 0x55544f, fresh: 0x88857c, dust: palette.regolithMid };
const lavaSkin: RockSkin = { deep: 0x4b494a, fresh: 0x8b8786, dust: 0x8f8c86 };

/** Which way Collins is: that side stays open, so nobody arrives at a wall. */
const homeAngle = (p: Site): number => Math.atan2(-p.x, -p.z);

interface Landmark {
  readonly root: Group;
  readonly site: Site;
  update(done: boolean, time: number, dt: number): void;
}

/**
 * Glass Valley (rebuilt 23/12). An old impact split the frozen ground: sheets
 * of buried ice stand where the blow pushed them, all leaning away from the
 * same point. At that point sits the stone that was cracked open, with the air
 * bubbles still in the ice inside it. That is the geode the scanner tunes.
 */
function glassValley(host: GameServices, site: Site): Landmark {
  const root = new Group(), f = new Facets(211), solids: CapsuleCollider[] = [];
  const base = terrainHeight(site.x, site.z), home = homeAngle(site);
  root.position.set(site.x, base, site.z);
  const ground = (x: number, z: number): number => terrainHeight(site.x + x, site.z + z) - base;
  const slab = (a: number, r: number, h: number, w: number, tilt: number, yaw = a): void => {
    const x = Math.sin(a) * r, z = Math.cos(a) * r, y = ground(x, z), thick = w * f.pick(0.32, 0.46);
    f.slab(new Vector3(x, y, z), h, w, thick, yaw, tilt, iceSkin, 1.1);
    // Loose crust the sheet lifted on its way out.
    for (let i = 0; i < 3; i++) {
      const b = yaw + f.pick(-1.5, 1.5), k = w * f.pick(0.5, 0.85), s = w * f.pick(0.14, 0.27);
      const cx = x + Math.sin(b) * k, cz = z + Math.cos(b) * k;
      f.block(new Vector3(cx, ground(cx, cz) + s * 0.12, cz), s * 1.3, s * 0.8, s, b, crustSkin, 0.6);
    }
    if (h < 1.2) return;
    const reach = Math.sin(tilt) * h * 0.86, radius = Math.max(0.35, w * 0.33);
    solids.push(capsuleCollider(`${site.id}-ice-${solids.length}`, { x: site.x + x, y: base + y, z: site.z + z },
      { x: site.x + x + Math.sin(yaw) * reach, y: base + y + Math.cos(tilt) * h * 0.86, z: site.z + z + Math.cos(yaw) * reach }, radius));
  };
  // Five fans of broken sheets around the blow, tallest in the middle of each.
  for (let k = 0; k < 5; k++) {
    const a = home + 1.12 + k * 1.01 + f.pick(-0.09, 0.09), r = 10.5 + f.pick(-0.6, 2.6);
    slab(a, r, f.pick(3.9, 5.6), f.pick(2.7, 3.5), f.pick(0.42, 0.62));
    slab(a - 0.21, r + f.pick(-0.6, 0.9), f.pick(2.2, 3.2), f.pick(1.9, 2.6), f.pick(0.5, 0.75), a - 0.32);
    slab(a + 0.2, r + f.pick(-0.6, 0.9), f.pick(1.7, 2.7), f.pick(1.7, 2.3), f.pick(0.55, 0.85), a + 0.36);
    slab(a + f.pick(-0.1, 0.1), r + 3.4, f.pick(0.8, 1.1), f.pick(1.1, 1.6), f.pick(0.8, 1.05));
  }
  // The needle: the one sheet that went straight up, behind the geode.
  slab(home + Math.PI, 2.5, 5.4, 1.9, 0.14, home + Math.PI + 0.35);
  slab(home + Math.PI - 0.75, 2.7, 2.3, 1.3, 0.42);
  slab(home + Math.PI + 0.8, 2.6, 1.7, 1.2, 0.5);

  const mouth = new Vector3(Math.sin(home), 0.62, Math.cos(home)).normalize();
  const heart = new Vector3(0, ground(0, 0) + 0.62, 0);
  openGeode(f, heart, 1.65, mouth);
  solids.push(capsuleCollider(`${site.id}-geode`, { x: site.x, y: base + heart.y - 0.3, z: site.z }, { x: site.x, y: base + heart.y + 0.1, z: site.z }, 1.45));

  const mesh = new Mesh(f.build(), toon(0xffffff, { vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const bubbles = new Bubbles(heart, mouth, 1.65);
  const glow = createGlow(palette.moonGlass, 3.2);
  glow.position.copy(heart).addScaledVector(mouth, 1.1);
  root.add(bubbles.mesh, glow);
  host.scene.add(root);
  host.addSolid(solids);
  return {
    root, site,
    update(done, time) {
      bubbles.update(time, done);
      glow.material.opacity = done ? 0.26 : 0.34 + 0.14 * Math.sin(time * 2.2);
    },
  };
}

/** A boulder broken open on one side: stone outside, clean ice in the bowl. */
function openGeode(f: Facets, at: Vector3, radius: number, mouth: Vector3): void {
  const side = new Vector3(0, 1, 0).cross(mouth).normalize(), up = mouth.clone().cross(side);
  const around = 14, rim = 0.92, steps = [0, 0.3, 0.62, rim, 1.28, 1.75, 2.25, 2.75, Math.PI];
  const bump = steps.map((_, k) => Array.from({ length: around }, () => (k < 3 ? f.pick(0.94, 1.04) : f.pick(0.86, 1.13))));
  const point = (k: number, i: number): Vector3 => {
    const t = steps[k]!, a = (i / around) * Math.PI * 2 + (k % 2) * 0.22;
    // Inside the rim the surface sinks instead of bulging.
    const r = radius * bump[k]![k === 0 || k === steps.length - 1 ? 0 : i % around]! * (t < rim ? (Math.cos(rim) / Math.cos(t)) * (0.2 + 0.8 * (t / rim) ** 2) : 1);
    return at.clone().addScaledVector(mouth, Math.cos(t) * r).addScaledVector(side, Math.sin(t) * Math.cos(a) * r).addScaledVector(up, Math.sin(t) * Math.sin(a) * r);
  };
  for (let k = 0; k < steps.length - 1; k++) {
    const ice = steps[k + 1]! <= rim, light = ice ? 0.35 + k * 0.28 : 0.45;
    for (let i = 0; i < around; i++) {
      const p = point(k, i), q = point(k + 1, i), r = point(k + 1, i + 1), s = point(k, i + 1);
      f.face(p, q, r, ice ? iceSkin : crustSkin, light, ice ? 0 : 1);
      f.face(p, r, s, ice ? iceSkin : crustSkin, light, ice ? 0 : 1);
    }
  }
}

/**
 * Basalt Road (rebuilt 23/12). A lava tube whose roof fell in: the dark blocks
 * along both sides are the roof, and the arch is the one piece that held.
 */
function basaltRoad(host: GameServices, site: Site): Landmark {
  const root = new Group(), f = new Facets(184), solids: CapsuleCollider[] = [];
  const base = terrainHeight(site.x, site.z);
  root.position.set(site.x, base, site.z);
  const ground = (x: number, z: number): number => terrainHeight(site.x + x, site.z + z) - base;

  // The span that held: thick feet buried in both slopes, thinner in the middle.
  const around = 9, along = 15, rings: Vector3[][] = [], spine: Vector3[] = [], girth: number[] = [];
  for (let k = 0; k <= along; k++) {
    const a = Math.PI * (k / along), foot = Math.abs(Math.cos(a)) ** 2.2;
    const c = new Vector3(-Math.cos(a) * 8.7, -2.4 + Math.sin(a) ** 0.72 * 9.6 + 0.5 * Math.sin(k * 1.9), 0.9 * Math.sin(k * 0.8));
    const out = new Vector3(-Math.cos(a), Math.sin(a) * 1.1 + 0.12, 0).normalize();
    const deep = 1.15 + 1.75 * foot, wide = 2.1 + 1.9 * foot;
    spine.push(c);
    girth.push((deep + wide) / 2);
    rings.push(Array.from({ length: around }, (_, i) => {
      const b = (i / around) * Math.PI * 2, r = f.pick(0.82, 1.17);
      return c.clone().addScaledVector(out, Math.cos(b) * deep * r).add(new Vector3(0, 0, Math.sin(b) * wide * r));
    }));
  }
  for (let k = 0; k < along; k++) {
    for (let i = 0; i < around; i++) {
      const j = (i + 1) % around, p = rings[k]![i]!, q = rings[k + 1]![i]!, r = rings[k + 1]![j]!, s = rings[k]![j]!;
      const light = i > 2 && i < 7 ? 0.2 : 0.55;
      f.face(p, r, q, lavaSkin, light);
      f.face(p, s, r, lavaSkin, light);
    }
  }
  for (let k = 0; k < along; k++) {
    const p = spine[k]!, q = spine[k + 1]!, r = Math.min(2.2, girth[k]! * 0.74);
    solids.push(capsuleCollider(`${site.id}-arch-${k}`, { x: site.x + p.x, y: base + p.y, z: site.z + p.z }, { x: site.x + q.x, y: base + q.y, z: site.z + q.z }, r));
  }

  // The roof that fell, in two broken lines that leave the road between them.
  const drop = (x: number, z: number, s: number): void => {
    const y = ground(x, z), tall = s * f.pick(0.6, 0.95), long = s * f.pick(1.1, 1.6);
    f.block(new Vector3(x, y + tall * 0.22, z), s, tall, long, f.pick(-0.5, 0.5), lavaSkin, 0.42);
    if (s > 0.8) solids.push(capsuleCollider(`${site.id}-roof-${solids.length}`, { x: site.x + x, y: base + y + tall * 0.1, z: site.z + z - long * 0.3 }, { x: site.x + x, y: base + y + tall * 0.1, z: site.z + z + long * 0.3 }, s * 0.68));
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = (i - 4) * 6.4 + f.pick(-1.6, 1.6);
      if (Math.abs(z) < 4.5) continue;
      const s = f.pick(1.3, 2.7) * (1 - Math.abs(z) / 52), x = side * (7.4 + s * 0.7 + f.pick(0, 1.6));
      drop(x, z, s);
      drop(x - side * (s + f.pick(0.2, 0.7)), z + f.pick(-2.2, 2.2), s * f.pick(0.22, 0.34));
      drop(x + side * (s + f.pick(0.4, 1.2)), z + f.pick(-2, 2), s * f.pick(0.4, 0.6));
    }
  }
  const mesh = new Mesh(f.build(), toon(0xffffff, { vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  host.scene.add(root);
  host.addSolid(solids);

  // The first crossing makes it ring: dust comes down from the underside.
  let seen: boolean | undefined, shaking = 0;
  return {
    root, site,
    update(done, _time, dt) {
      if (seen === false && done) {
        shaking = 2.6;
        host.addTrauma(0.35);
      }
      seen = done;
      if (shaking <= 0) return;
      shaking -= dt;
      const c = spine[Math.floor(Math.random() * (along - 5)) + 3]!;
      host.dust.burst(site.x + c.x, base + c.y - 1.4, site.z + c.z + (Math.random() - 0.5) * 3, 3, 0.35, 0);
    },
  };
}

export class OuterRegions {
  /** The caves only wake with the tree. */
  caves?: Caverns;
  private readonly host: GameServices;
  private readonly sites: readonly Landmark[];
  private last = 0;

  constructor(host: GameServices) {
    this.host = host;
    this.sites = [...glassSites.map((p) => glassValley(host, p)), ...basaltSites.map((p) => basaltRoad(host, p))];
  }

  update(state: GameState, x: number, z: number, time: number, deep: boolean): void {
    if (deep) (this.caves ??= new Caverns(this.host)).update(state, x, z, time);
    const dt = Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    for (const s of this.sites) {
      s.root.visible = (s.site.x - x) ** 2 + (s.site.z - z) ** 2 < 160 ** 2;
      if (s.root.visible) s.update(state.hasFlag(s.site.id), time, dt);
    }
  }
}
