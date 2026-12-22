import type { CapsuleCollider } from './collision.ts';
import { propCollider, stationShapes } from './propColliders.ts';
import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, type Scene, SphereGeometry } from 'three';
import { bar, cyan } from '../rendering/OrbitModels.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import type { CrewTask } from '../player/PlayerModel.ts';
import { terrainHeight } from './terrainHeight.ts';

/**
 * Playtest 19/12 ("os bonecos ficam mexendo no nada"): each resident of
 * Collins has three work stations with a real object in front of them, a
 * tool in hand and a small effect that shows the work happening. Order of
 * members: Cado, Guga, Lucia, Anne (as Residents receives them).
 *
 *  Cado  — welding at the bench (sparks) · tightening the generator · notes on a crate
 *  Guga  — the radio desk (blinking lights) · the small dish above his head · binoculars at the horizon
 *  Lucia — sieving regolith into a bin (dust) · resting the ankle on a crate · the med case
 *  Anne  — watering the planter (drops) · kneeling in the soil · the seed crate
 *
 * At night everyone goes to their `night` station (Guga stays on the radio).
 */
type Prop = 'bench' | 'generator' | 'crate' | 'desk' | 'mast' | 'none' | 'bin' | 'medcase' | 'planter' | 'seeds';
type Effect = 'sparks' | 'lights' | 'dust' | 'drops' | 'dish' | null;
export interface Station {
  /** Where the person stands. */
  x: number;
  z: number;
  /** Direction the person faces (radians, model +Z forward). */
  facing: number;
  task: CrewTask;
  prop: Prop;
  effect: Effect;
}
interface MemberStations {
  day: [Station, Station, Station];
  night: number;
  /** Seated job at the night station (sitting on the crate). */
  nightTask: CrewTask;
}

const st = (x: number, z: number, facing: number, task: CrewTask, prop: Prop, effect: Effect = null): Station => ({ x, z, facing, task, prop, effect });

/** Same stand spots as before (clear ground near each one's building); props go in front. */
export const crewStations: readonly MemberStations[] = [
  { // Cado, by the workshop
    day: [st(0.7, 20.8, 1.6, 'weld', 'bench', 'sparks'), st(0.4, 23.1, 0.4, 'wrench', 'generator'), st(2, 21.5, 2.4, 'notes', 'crate')],
    night: 2, nightTask: 'rest',
  },
  { // Guga, under the relay tower
    day: [st(12, 16.7, -1.4, 'console', 'desk', 'lights'), st(15, 20, 0.3, 'reach', 'mast', 'dish'), st(19, 18.5, 1.9, 'scan', 'none')],
    night: 0, nightTask: 'console',
  },
  { // Lucia, by the habitat
    day: [st(4.8, 7.5, -2.2, 'sieve', 'bin', 'dust'), st(7, 7.7, 2.6, 'rest', 'crate'), st(6.2, 9, -0.6, 'notes', 'medcase')],
    night: 1, nightTask: 'rest',
  },
  { // Anne, by the greenhouse
    day: [st(1.7, 3.5, 2.3, 'water', 'planter', 'drops'), st(1.6, 5.6, 1.8, 'kneel', 'planter'), st(2, 7, 1.2, 'notes', 'seeds')],
    night: 2, nightTask: 'rest',
  },
];

/** Prop position: in front of the person (or under them, for a seat). */
export function propSpot(s: Station): { x: number; z: number; seat: boolean } {
  const seat = s.prop === 'crate' && s.task === 'rest';
  const d = seat ? -0.05 : s.prop === 'mast' ? 0.55 : 0.78;
  return { x: s.x + Math.sin(s.facing) * d, z: s.z + Math.cos(s.facing) * d, seat };
}

// Bake the opaque workstation colours together. Leave the display and
// the live effects separate so the dish, lights and sparks can animate.
const navy=toon(0x173445), steel=toon(0x678597), rust=toon(0xe2642a), shell=toon(0xf6e6c9);
function buildProp(kind: Prop): Group {
  const g = new Group();
  switch (kind) {
    case 'bench':
      bar(g, steel, 0, 0.72, 0, 1.1, 0.07, 0.5);
      for (const x of [-0.48, 0.48]) bar(g, navy, x, 0.36, 0, 0.07, 0.72, 0.42);
      bar(g, rust, -0.15, 0.8, 0, 0.42, 0.08, 0.3);
      bar(g, steel, 0.3, 0.79, 0.05, 0.18, 0.06, 0.18);
      break;
    case 'generator':
      bar(g, navy, 0, 0.32, 0, 0.66, 0.64, 0.5);
      bar(g, rust, 0, 0.66, 0, 0.7, 0.06, 0.54);
      bar(g, steel, 0, 0.36, 0.26, 0.5, 0.36, 0.03);
      for (const x of [-0.2, 0, 0.2]) bar(g, shell, x, 0.36, 0.28, 0.06, 0.06, 0.03);
      break;
    case 'crate':
      bar(g, rust, 0, 0.22, 0, 0.62, 0.44, 0.5);
      bar(g, navy, 0, 0.45, 0, 0.64, 0.04, 0.52);
      break;
    case 'desk':
      bar(g, steel, 0, 0.74, 0, 1.0, 0.06, 0.5);
      for (const x of [-0.44, 0.44]) bar(g, navy, x, 0.37, 0, 0.06, 0.74, 0.44);
      bar(g, navy, 0, 0.95, -0.12, 0.7, 0.36, 0.22);
      bar(g, cyan, 0, 0.98, -0.005, 0.5, 0.2, 0.01);
      break;
    case 'mast':
      bar(g, steel, 0, 0.95, 0, 0.07, 1.9, 0.07);
      for (const a of [0, 2.1, 4.2]) {
        const leg = bar(g, navy, Math.sin(a) * 0.22, 0.12, Math.cos(a) * 0.22, 0.05, 0.3, 0.05);
        leg.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      }
      break;
    case 'bin':
      bar(g, navy, 0, 0.2, 0, 0.56, 0.4, 0.5);
      bar(g, steel, 0, 0.41, 0, 0.6, 0.03, 0.54);
      bar(g, navy, 0, 0.36, 0, 0.48, 0.02, 0.42).material = toon(palette.regolithShadow);
      break;
    case 'medcase':
      bar(g, shell, 0, 0.34, 0, 0.5, 0.36, 0.34);
      bar(g, rust, 0, 0.34, 0.172, 0.08, 0.24, 0.01);
      bar(g, rust, 0, 0.34, 0.172, 0.24, 0.08, 0.01);
      bar(g, navy, 0, 0.18, 0, 0.6, 0.36, 0.44);
      break;
    case 'planter': {
      bar(g, navy, 0, 0.16, 0, 1.2, 0.32, 0.5);
      bar(g, navy, 0, 0.3, 0, 1.12, 0.02, 0.42).material = toon(palette.regolithShadow);
      const leaf = toon(0x8fd65a);
      for (let i = 0; i < 5; i++) {
        const sprout = new Mesh(new SphereGeometry(0.07, 6, 4), leaf);
        sprout.scale.set(1, 1.6, 1);
        sprout.position.set(-0.44 + i * 0.22, 0.38, (i % 2) * 0.1 - 0.05);
        g.add(sprout);
      }
      break;
    }
    case 'seeds':
      bar(g, shell, 0, 0.25, 0, 0.6, 0.5, 0.44);
      bar(g, rust, 0, 0.5, 0, 0.62, 0.04, 0.46);
      for (let i = 0; i < 3; i++) bar(g, toon(0xbfff51), -0.18 + i * 0.18, 0.56, 0.05, 0.1, 0.08, 0.1);
      break;
    case 'none':
      break;
  }
  g.traverse((o) => {
    if ((o as Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

interface LiveEffect {
  kind: Exclude<Effect, null>;
  x: number;
  y: number;
  z: number;
  facing: number;
  parts: Mesh[];
  /** Spinning part (the dish). */
  spin?: Group;
}

/**
 * Builds every station's prop (hidden until its owner lives in the base)
 * and runs the small work effects while someone is at the station.
 */
export class CrewStations {
  /** One group of props per member, shown when that person is home. */
  readonly memberProps: Group[] = [];
  private readonly effects: LiveEffect[][] = [];

  constructor(scene: Scene) {
    const spark = new MeshBasicMaterial({ color: 0xffe08a, blending: AdditiveBlending, transparent: true, depthWrite: false });
    const blink = new MeshBasicMaterial({ color: 0x77ffe1 });
    const dust = toon(palette.regolithLight);
    const drop = new MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.85 });
    const dot = new SphereGeometry(1, 5, 4);
    for (const member of crewStations) {
      const root = new Group();
      root.visible = false;
      const live: LiveEffect[] = [];
      for (const s of member.day) {
        const p = propSpot(s);
        const prop = buildProp(s.prop);
        prop.position.set(p.x, terrainHeight(p.x, p.z), p.z);
        prop.rotation.y = s.facing + Math.PI;
        let spin: Group | undefined;
        if (s.prop === 'mast') {
          spin = new Group();
          spin.position.y = 1.95;
          const dish = new Mesh(new SphereGeometry(0.32, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), toon(palette.cream));
          dish.rotation.x = Math.PI / 2 + 0.4;
          dish.userData.noMerge = true;
          spin.add(dish);
          spin.userData.noMerge = true;
          prop.add(spin);
        }
        // Bake the station transform once and batch by resident (visibility).
        prop.updateMatrix();
        for (const child of [...prop.children]) {
          child.applyMatrix4(prop.matrix);
          root.add(child);
        }
        if (s.effect) {
          const e: LiveEffect = { kind: s.effect, x: p.x, y: prop.position.y, z: p.z, facing: s.facing, parts: [], spin };
          const count = s.effect === 'lights' ? 3 : s.effect === 'dish' ? 0 : 6;
          for (let i = 0; i < count; i++) {
            const m = new Mesh(dot, s.effect === 'sparks' ? spark : s.effect === 'lights' ? blink : s.effect === 'dust' ? dust : drop);
            m.userData.noMerge = true;
            m.visible = false;
            root.add(m);
            e.parts.push(m);
          }
          live.push(e);
        }
      }
      mergeStaticMeshes(root);
      scene.add(root);
      this.memberProps.push(root);
      this.effects.push(live);
    }
  }

  /** What the player bumps into at member `i`'s stations. Residents sit on and walk past these, so they are not statics. */
  solids(i: number): CapsuleCollider[] {
    return crewStations[i]!.day.flatMap((s, k) => {
      if (s.prop === 'none') return [];
      const p = propSpot(s);
      return [propCollider(`crew-prop-${i}-${k}`, p.x, p.z, s.facing + Math.PI, stationShapes[s.prop])];
    });
  }

  /** Stand spot, facing and job for member `i` at `step` (0–2), day or night. */
  station(i: number, step: number, night: boolean): Station & { task: CrewTask } {
    const m = crewStations[i]!;
    const s = m.day[night ? m.night : step]!;
    const seat = propSpot(s);
    if (night) return { ...s, task: m.nightTask, ...(m.nightTask === 'rest' ? { x: seat.x, z: seat.z } : {}) };
    return s.task === 'rest' ? { ...s, x: seat.x, z: seat.z } : s;
  }

  /**
   * One frame. `at[i]` is the station index member i is working at right
   * now (or -1: walking, away, not home). Effects only run there.
   */
  update(time: number, at: readonly number[]): void {
    this.effects.forEach((list, i) => {
      const step = at[i] ?? -1;
      const active = step >= 0 ? crewStations[i]!.day[step]!.effect : null;
      for (const e of list) {
        const on = e.kind === active;
        if (e.spin) e.spin.rotation.y = on ? Math.sin(time * 0.6) * 0.5 : e.spin.rotation.y;
        e.parts.forEach((m, k) => {
          m.visible = on;
          if (!on) return;
          // Points in front of the person, toward the prop.
          const fx = Math.sin(e.facing);
          const fz = Math.cos(e.facing);
          switch (e.kind) {
            case 'sparks': {
              const life = (time * 3 + k / 6) % 1;
              const a = k * 2.4 + Math.floor(time * 3) * 1.7;
              m.position.set(e.x + Math.cos(a) * life * 0.35, e.y + 0.84 + life * 0.25 - life * life * 0.5, e.z + Math.sin(a) * life * 0.35);
              m.scale.setScalar(0.025 * (1 - life) + 0.005);
              break;
            }
            case 'lights': {
              const on2 = Math.sin(time * (3 + k * 1.7) + k) > 0.2;
              m.position.set(e.x - fz * (k - 1) * 0.18 - fx * 0.0, e.y + 0.8, e.z + fx * (k - 1) * 0.18);
              m.scale.setScalar(on2 ? 0.03 : 0.012);
              break;
            }
            case 'dust': {
              const life = (time * 1.4 + k / 6) % 1;
              m.position.set(e.x - fx * 0.2 + Math.sin(k * 3) * 0.12, e.y + 0.95 - life * 0.55, e.z - fz * 0.2 + Math.cos(k * 3) * 0.12);
              m.scale.setScalar(0.02);
              break;
            }
            case 'drops': {
              const life = (time * 1.8 + k / 6) % 1;
              const along = (k % 3) * 0.12 - 0.12;
              m.position.set(e.x - fx * 0.25 + fz * along, e.y + 0.85 - life * 0.5, e.z - fz * 0.25 - fx * along);
              m.scale.set(0.012, 0.03, 0.012);
              break;
            }
          }
        });
      }
    });
  }
}
