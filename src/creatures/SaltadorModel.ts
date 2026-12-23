import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { Color, DodecahedronGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

/**
 * Saltador ("hopper"): the first lunar creature (GAME_DESIGN §13), a living
 * chunk of moonstone. At rest it is a faceted grey rock like the ones around
 * it (which is why the first one surprises you); when it moves you see the
 * glowing crystals on its back, two narrow glowing slits in a dark crack of a
 * face, and chunky stone feet. A hooked shell covers the jaw.
 *
 * Built from low-poly primitives (flat facets, like the scenery rocks),
 * origin at the feet, facing +Z, ~0.8 m tall with the crystals.
 * Purely visual: `pose()` takes where it is in a hop; the brain lives elsewhere.
 */

/** What every creature body offers to Creature (the brain lives there). */
export interface CreatureModel {
  readonly root: Group;
  /** hop: 0 standing → crouch (0–0.2) → air (0.2–0.8) → landing (0.8–1). */
  pose(hop: number, elapsed: number, dt: number): void;
  setStunned(on: boolean, elapsed: number): void;
  /** Optional: frightened look (the Pedrisco curls into a ball). */
  setFleeing?(on: boolean): void;
  /** Optional: moved this far on the ground this frame (rolling). */
  roll?(distance: number): void;
  /** Optional: angry look (0 calm, 0.5 angry, 1 about to lunge). */
  setRage?(level: number, elapsed: number): void;
}

/** Pale moon-glass glow for the common ones (eyes and crystals). */
const GLOW = palette.moonGlass;

export class SaltadorModel implements CreatureModel {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly face = new Group();
  private readonly footL = new Group();
  private readonly footR = new Group();
  private readonly armL: Mesh;
  private readonly armR: Mesh;
  /** The crystal cluster on the back (wobbles like the old antenna). */
  private readonly crystals = new Group();
  private readonly lids: Mesh[] = [];
  private readonly glow: MeshToonMaterial;
  /** Dizzy stars that circle the head while stunned. */
  private readonly stars = new Group();
  private readonly calmColor: Color;
  private readonly rageColor = new Color(palette.signalRed);
  private blinkTimer = 2 + Math.random() * 3;
  private blink = 0;

  constructor(rare = false) {
    const stone = toon(rare ? palette.inkSoft : palette.regolithMid);
    const stoneDark = toon(rare ? palette.ink : palette.regolithShadow);
    const crack = toon(palette.ink);
    const glowColor = rare ? palette.mustard : GLOW;
    // Own copy (the toon cache is shared): each one pulses and dims on its own.
    this.glow = toon(glowColor, { emissive: glowColor, emissiveIntensity: 1.3 }).clone();
    this.calmColor = new Color(glowColor);

    this.root.add(this.body);
    this.body.position.y = 0.38;

    faunaPart(this.body,'hare',undefined,rare);
    // Face: a dark crack across the front with two narrow glowing slits.
    this.face.position.set(0, 0.04, 0.30);
    this.body.add(this.face);
    const recess = new Mesh(new SphereGeometry(0.2, 12, 8), crack);
    recess.scale.set(1.26, 0.68, 0.47);
    this.face.add(recess);
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.058, 12, 8), this.glow);
      eye.scale.set(1.52,.32,.32);
      eye.rotation.z = side * .36;
      eye.position.set(side * 0.1, 0.01, 0.083);
      this.face.add(eye);
      // Eyelid: a stone shell over the eye, shown while blinking or stunned.
      const lid = new Mesh(new SphereGeometry(0.064, 12, 8), stone);
      lid.position.copy(eye.position);
      lid.scale.set(1.51,.49,.5);lid.rotation.z=eye.rotation.z;
      lid.visible = false;
      this.face.add(lid);
      this.lids.push(lid);
    }

    // Crystals growing out of the back: what glows at night and gives it away.
    this.crystals.position.set(0, 0.2, -0.12);
    this.body.add(this.crystals);
    faunaPart(this.crystals,'ears',this.glow,rare);
    if (rare) {
      for (const side of [-1, 1]) {
        const spur = new Mesh(new OctahedronGeometry(0.06), this.glow);
        spur.scale.y = 1.8;
        spur.position.set(side * 0.23, 0.132, -0.04);
        spur.rotation.z = -side;
        this.crystals.add(spur);
      }
    }

    // Little pebble arms.
    const arm = (side: number): Mesh => {
      const m = new Mesh(new IcosahedronGeometry(0.075, 0), stoneDark);
      m.position.set(side * 0.33, -0.1, 0.12);
      m.castShadow = true;
      this.body.add(m);
      return m;
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // Chunky stone feet (the "saltador" part): flat slabs that push off.
    for (const [foot, side] of [[this.footL, -1], [this.footR, 1]] as const) {
      foot.position.set(side * 0.232, 0.112, 0.02);
      foot.scale.set(1.23, 1.15, 1.22);
      const band = new Mesh(new DodecahedronGeometry(0.124), toon(rare ? palette.mustard : palette.petrol));
      band.position.set(0, 0.005, 0.035);
      band.scale.set(1, 0.54, 1.48);
      foot.add(band);
      this.root.add(foot);
      const block = new Mesh(new DodecahedronGeometry(0.13, 0), stoneDark);
      block.scale.set(0.95, 0.7, 1.45);
      block.position.set(0, -0.02, 0.06);
      block.castShadow = true;
      foot.add(block);
    }

    const starMaterial = new MeshBasicMaterial({ color: palette.mustard });
    for (let i = 0; i < 3; i++) {
      const star = new Mesh(new OctahedronGeometry(0.06, 0), starMaterial);
      star.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.3, 0, Math.sin((i / 3) * Math.PI * 2) * 0.3);
      this.stars.add(star);
    }
    this.stars.position.y = 0.55;
    this.stars.visible = false;
    this.body.add(this.stars);

    // US-03: merge the stone and crystal parts per joint (the arms move on their own).
    this.armL.userData.noMerge = true;
    this.armR.userData.noMerge = true;
    mergeStaticMeshes(this.root);
  }

  /** Stunned: wobbling on the spot, stars round the head, eyes shut, crystals dim. */
  setStunned(on: boolean, elapsed: number): void {
    this.stars.visible = on;
    if (on) {
      this.stars.rotation.y = elapsed * 4;
      this.body.rotation.z = Math.sin(elapsed * 3) * 0.25;
      for (const lid of this.lids) lid.visible = true;
      this.glow.emissiveIntensity = 0.35;
    } else {
      this.body.rotation.z = Math.sin(elapsed * 1.7) * 0.055;
    }
  }

  /** Pretending to be a rock: eyes shut, crystals almost out (after pose). */
  setAsleep(on: boolean): void {
    if (!on) return;
    for (const lid of this.lids) lid.visible = true;
    this.glow.emissiveIntensity = 0.12;
  }

  /** Angry: eyes and crystals turn coral and flare (after pose, which sets the calm pulse). */
  setRage(level: number, elapsed: number): void {
    const k = level <= 0 ? 0 : level >= 1 ? 1 : 0.65;
    this.glow.emissive.copy(this.calmColor).lerp(this.rageColor, k);
    this.glow.color.copy(this.glow.emissive);
    if (level >= 1) this.glow.emissiveIntensity = 1.8 + Math.sin(elapsed * 30) * 0.5;
  }

  /**
   * hop: 0 standing → crouch (0–0.2) → launch/air (0.2–0.8) → land squash (0.8–1).
   */
  pose(hop: number, elapsed: number, dt: number): void {
    let squash = 0;
    let feet = 0;
    let arms = 0;
    if (hop <= 0) {
      // Idle: a slow "breathing" settle, like a stone shifting.
      squash = Math.sin(elapsed * 2.0) * 0.025;
    } else if (hop < 0.2) {
      squash = (hop / 0.2) * 0.2; // crouch
      arms = hop / 0.2;
    } else if (hop < 0.8) {
      const k = (hop - 0.2) / 0.6;
      squash = -0.12 * Math.sin(k * Math.PI); // stretch in the air
      feet = Math.sin(k * Math.PI);
      arms = 1 - k;
    } else {
      const k = (hop - 0.8) / 0.2;
      squash = 0.18 * Math.sin(k * Math.PI); // heavy landing
    }
    this.body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    this.body.position.y = 0.38 * (1 - squash * 0.6);
    // Feet swing back while airborne.
    for (const foot of [this.footL, this.footR]) foot.rotation.x = -feet * 0.8;
    this.armL.position.y = -0.1 + arms * 0.12;
    this.armR.position.y = -0.1 + arms * 0.12;
    // Crystals lag behind the body: a small springy wobble, and a slow pulse of light.
    this.crystals.rotation.x = -squash * 1.2 + Math.sin(elapsed * 3.1) * 0.04;
    this.crystals.rotation.z = Math.sin(elapsed * 2.3) * 0.05;
    this.glow.emissiveIntensity = 1.15 + Math.sin(elapsed * 3) * 0.3;

    // Blink every few seconds.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 0.16;
      this.blinkTimer = 2 + Math.random() * 4;
    }
    this.blink = Math.max(0, this.blink - dt);
    for (const lid of this.lids) lid.visible = this.blink > 0;
  }
}

import {faunaPart} from '../creatures/Fauna.ts';
