import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { Color, Group, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { mapGeometry, mapMaterial } from '../world/models/mapModel.ts';
import type { MapModelId } from '../world/models/mapModels.ts';

/**
 * Saltador ("hopper"): the first lunar creature (GAME_DESIGN §13). A hunched
 * animal, half frog and half hare, under four overlapping plates of real moon
 * rock: at rest the plates are all you see, which is why the first one
 * surprises you. Moving, it shows folded legs, crystal ears and two eyes.
 *
 * Bodies are sculpted in Blender (tools/blender/build.py, `saltador`), origin
 * at the feet, facing +Z, ~0.9 m tall with the crystals. Purely visual:
 * `pose()` takes where it is in a hop; the brain lives elsewhere.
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

/** The rare ones: the same animal in dark volcanic rock. */
export const rareHide = (): MeshToonMaterial => toon(0x8a6f9e, { vertexColors: true });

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
  private readonly eyes: Mesh[] = [];
  private readonly glow: MeshToonMaterial;
  /** Dizzy stars that circle the head while stunned. */
  private readonly stars = new Group();
  private readonly calmColor: Color;
  private readonly rageColor = new Color(palette.signalRed);
  private blinkTimer = 2 + Math.random() * 3;
  private blink = 0;

  constructor(rare = false) {
    const hide = rare ? rareHide() : mapMaterial();
    const glowColor = rare ? palette.mustard : GLOW;
    // Own copy (the toon cache is shared): each one pulses and dims on its own.
    this.glow = toon(glowColor, { emissive: glowColor, emissiveIntensity: 1.3 }).clone();
    this.calmColor = new Color(glowColor);
    const solid = (id: MapModelId, parent: Group): Mesh => {
      const m = new Mesh(mapGeometry(id), hide);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    this.root.add(this.body);
    this.body.position.y = 0.38;
    solid('saltador-body', this.body);

    // Two eyes under the brow plate. Round when calm; they narrow when it is angry.
    this.face.position.set(0, 0.045, 0.385);
    this.body.add(this.face);
    const lidMaterial = toon(rare ? palette.ink : palette.regolithShadow);
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.052, 12, 8), this.glow);
      eye.scale.set(1.05, 0.86, 0.5);
      eye.position.set(side * 0.092, 0, 0);
      eye.userData.noMerge = true; // it narrows with anger
      this.face.add(eye);
      this.eyes.push(eye);
      const lid = new Mesh(new SphereGeometry(0.058, 10, 7), lidMaterial);
      lid.position.copy(eye.position);
      lid.scale.set(1.1, 0.9, 0.62);
      lid.visible = false;
      lid.userData.noMerge = true;
      this.face.add(lid);
      this.lids.push(lid);
    }

    // The crystals: two long ones like ears and a short crest. What glows at night and gives it away.
    this.crystals.position.set(0, 0.2, -0.12);
    this.body.add(this.crystals);
    const crest = new Mesh(mapGeometry('saltador-crystals'), this.glow);
    crest.castShadow = true;
    this.crystals.add(crest);

    const arm = (side: number): Mesh => {
      const m = solid('saltador-arm', this.body);
      m.position.set(side * 0.2, -0.1, 0.24);
      m.scale.x = side;
      return m;
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // Folded hind legs, turning at the hip (the "saltador" part).
    for (const [leg, side] of [[this.footL, -1], [this.footR, 1]] as const) {
      leg.position.set(side * 0.235, 0.345, -0.1);
      leg.scale.x = side;
      this.root.add(leg);
      solid('saltador-leg', leg);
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
    // Angry eyes: narrow and slanted towards the snout.
    this.eyes.forEach((eye, i) => {
      eye.scale.set(1.05 + 0.3 * k, 0.86 - 0.42 * k, 0.5);
      eye.rotation.z = (i ? 1 : -1) * 0.42 * k;
    });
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
    // Legs fold in the crouch, stretch out behind in the air.
    for (const leg of [this.footL, this.footR]) {
      leg.rotation.x = feet * 0.95;
      leg.scale.y = 1 + feet * 0.28 - Math.max(0, squash) * 0.5;
      leg.position.y = 0.345 * (1 - Math.max(0, squash) * 0.5);
    }
    this.armL.rotation.x = -arms * 0.7;
    this.armR.rotation.x = -arms * 0.7;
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
