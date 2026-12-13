import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  type MeshToonMaterial,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { PulsadorModel } from '../tools/PulsadorModel.ts';
import { clamp, dampFactor, lerpAngle } from '../utils/math.ts';
import type { PlayerState } from './PlayerController.ts';
import { playerConfig } from './PlayerConfig.ts';

/** A two-segment limb: root joint → middle joint (knee/elbow). */
interface Limb {
  readonly upper: Group;
  readonly lower: Group;
}

/**
 * Stylised placeholder astronaut built from primitives. Origin at the feet,
 * facing +Z. Purely visual: reads PlayerState, never writes it.
 */
interface WakePose {
  readonly at: number;
  readonly rootX: number;
  readonly bodyY: number;
  readonly torsoX: number;
  readonly torsoZ: number;
  readonly lU: number;
  readonly lL: number;
  readonly rU: number;
  readonly rL: number;
  readonly aLx: number;
  readonly aLz: number;
  readonly aLl: number;
  readonly aRx: number;
  readonly aRz: number;
  readonly aRl: number;
  readonly head: number;
}

export class PlayerModel {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly torso = new Group();
  private readonly helmet = new Group();
  private readonly legL: Limb;
  private readonly legR: Limb;
  private readonly armL: Limb;
  private readonly armR: Limb;
  private readonly statusLight: MeshToonMaterial;

  private time = 0;
  private walkPhase = 0;
  /** 0 = normal gait, 1 = a strong limp on the right leg (Christina's twisted ankle). */
  private readonly limp: number;
  private airBlend = 0;
  private runBlend = 0;
  private squash = 0;
  /** 1 right after a push, decays: right arm thrusts forward. */
  private pushBlend = 0;
  /** 1 right after a pulse-jump, decays: legs tuck, body stretches. */
  private pulseBlend = 0;
  /** 0..1 crouched slide stance. */
  private slideBlend = 0;
  private readonly pulsador = new PulsadorModel();

  // Materials (palette + shared toon bands, ART_BIBLE §5)
  private readonly suit = toon(palette.cream);
  private readonly suitShade = toon(palette.creamShade);
  private readonly accent: ReturnType<typeof toon>;
  private readonly dark = toon(palette.inkSoft);
  private readonly metal = toon(palette.metal);
  /** Gold-film visor, a nod to real EVA helmets. */
  private readonly visor = toon(palette.visorGold, { emissive: 0x3a2a10, emissiveIntensity: 1 });
  private readonly gloss = toon(palette.cream, { emissive: palette.cream, emissiveIntensity: 0.5, transparent: true, opacity: 0.6 });

  /** `accent` tints stripes/patches: orange for the player, other colours for NPCs. */
  constructor(options: { accent?: number; limp?: number } = {}) {
    this.limp = clamp(options.limp ?? 0, 0, 1);
    this.accent = toon(options.accent ?? palette.orange);
    this.root.name = 'player';
    this.root.add(this.body);

    // Legs hang from the hips (y = 0.78).
    this.legL = this.createLeg(-0.13);
    this.legR = this.createLeg(0.13);

    // Pelvis + belt with pouches
    this.part(new CapsuleGeometry(0.2, 0.1, 4, 12), this.suitShade, 0, 0.8, 0, this.body).scale.set(1.25, 1, 0.9);
    this.part(new TorusGeometry(0.235, 0.05, 6, 20), this.dark, 0, 0.86, 0, this.body).rotation.x = Math.PI / 2;
    this.part(new BoxGeometry(0.13, 0.11, 0.08), this.accent, 0.17, 0.85, 0.16, this.body);
    this.part(new BoxGeometry(0.13, 0.11, 0.08), this.accent, -0.17, 0.85, 0.16, this.body);

    // Torso pivots at the waist so it can lean when running.
    this.torso.position.y = 0.84;
    this.body.add(this.torso);
    this.part(new CapsuleGeometry(0.27, 0.26, 6, 16), this.suit, 0, 0.27, 0, this.torso).scale.set(1.1, 1, 0.88);

    // Chest control unit with indicator lights
    this.part(new BoxGeometry(0.3, 0.2, 0.08), this.suitShade, 0, 0.33, 0.235, this.torso);
    const lights: readonly [number, number][] = [
      [-0.08, palette.mustard],
      [0, palette.signalRed],
      [0.08, palette.petrol],
    ];
    for (const [x, color] of lights) {
      this.part(new BoxGeometry(0.045, 0.045, 0.02), toon(color, { emissive: color, emissiveIntensity: 0.9 }), x, 0.37, 0.28, this.torso, false);
    }
    this.part(new BoxGeometry(0.2, 0.03, 0.02), this.accent, 0, 0.28, 0.28, this.torso, false);

    // Shoulder pads + collar ring
    this.part(new SphereGeometry(0.13, 12, 8), this.accent, -0.32, 0.47, 0, this.torso).scale.set(1, 0.8, 1);
    this.part(new SphereGeometry(0.13, 12, 8), this.accent, 0.32, 0.47, 0, this.torso).scale.set(1, 0.8, 1);
    this.part(new TorusGeometry(0.19, 0.055, 8, 20), this.metal, 0, 0.6, 0, this.torso).rotation.x = Math.PI / 2;

    // Backpack: life-support box, two tanks, vent and a blinking status light
    const pack = new Group();
    pack.position.set(0, 0.32, -0.29);
    this.torso.add(pack);
    this.part(new BoxGeometry(0.46, 0.54, 0.22), this.suit, 0, 0, 0, pack);
    this.part(new BoxGeometry(0.4, 0.06, 0.24), this.accent, 0, 0.2, 0, pack);
    for (const x of [-0.15, 0.15]) {
      this.part(new CapsuleGeometry(0.075, 0.38, 4, 10), this.metal, x, -0.02, -0.14, pack);
    }
    this.part(new BoxGeometry(0.16, 0.1, 0.04), this.dark, 0, -0.18, -0.12, pack, false);
    // Own material instance (not cached): its intensity is animated.
    this.statusLight = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 2, opacity: 0.999 }).clone();
    this.part(new SphereGeometry(0.03, 8, 6), this.statusLight, 0.17, 0.25, -0.05, pack, false);
    this.part(new CylinderGeometry(0.012, 0.012, 0.3, 4), this.metal, -0.17, 0.4, -0.04, pack, false);

    // Helmet: shell, wide front visor with a gloss streak, side lamp
    this.helmet.position.y = 0.76;
    this.torso.add(this.helmet);
    this.part(new SphereGeometry(0.3, 24, 16), this.suit, 0, 0, 0, this.helmet);
    // phi = π/2 points to +Z (front) in Three's sphere parametrisation.
    const visorWidth = Math.PI * 0.62;
    const visorGeometry = new SphereGeometry(0.305, 24, 12, Math.PI / 2 - visorWidth / 2, visorWidth, Math.PI * 0.3, Math.PI * 0.36);
    this.part(visorGeometry, this.visor, 0, 0, 0.012, this.helmet, false);
    const glossGeometry = new SphereGeometry(0.31, 8, 4, Math.PI / 2 - 0.55, 0.22, Math.PI * 0.33, Math.PI * 0.12);
    this.part(glossGeometry, this.gloss, 0, 0, 0.012, this.helmet, false);
    this.part(new TorusGeometry(0.29, 0.03, 6, 24), this.accent, 0, -0.06, 0, this.helmet, false).rotation.x = Math.PI / 2;
    const lamp = this.part(new CylinderGeometry(0.05, 0.05, 0.09, 10), this.suitShade, 0.29, 0.05, 0.08, this.helmet);
    lamp.rotation.z = Math.PI / 2;
    const lampLens = toon(palette.cream, { emissive: palette.mustard, emissiveIntensity: 1.5 });
    this.part(new SphereGeometry(0.035, 8, 6), lampLens, 0.3, 0.05, 0.13, this.helmet, false);

    // Arms hang from the shoulders.
    this.armL = this.createArm(-0.37);
    this.armR = this.createArm(0.37);

    // Pulsador strapped to the outside of the right forearm (hidden until found).
    this.pulsador.root.position.set(0.075, -0.13, 0.01);
    this.pulsador.root.scale.setScalar(0.85);
    this.pulsador.root.visible = false;
    this.armR.lower.add(this.pulsador.root);

    // US-03: one draw call per material per joint instead of one per part
    // (the Pulsador shows and hides on its own, so it stays as it is).
    this.pulsador.root.userData.noMerge = true;
    mergeStaticMeshes(this.root);
  }

  /**
   * Opening only: getting up after the crash. `k` 0 = flat on the back,
   * 1 = standing. Goes through sitting up (leaning on the arms), kneeling on
   * one knee (hand on the knee), then a wobbly stand — overrides the gait
   * pose, so call it after update(). `time` adds the dazed sway.
   */
  applyWakePose(k: number, time: number): void {
    const poses: readonly WakePose[] = [
      // flat on the back, limbs loose
      { at: 0, rootX: -1.5, bodyY: 0.12, torsoX: 0, torsoZ: 0, lU: 0.05, lL: 0.1, rU: -0.1, rL: 0.25, aLx: 0.1, aLz: -0.35, aLl: 0.2, aRx: -0.15, aRz: 0.45, aRl: 0.3, head: 0 },
      // sitting up, propped on both hands behind
      { at: 0.32, rootX: 0, bodyY: -0.6, torsoX: -0.35, torsoZ: 0.05, lU: -1.45, lL: 0.35, rU: -1.25, rL: 0.9, aLx: 0.85, aLz: -0.35, aLl: -0.1, aRx: 0.85, aRz: 0.35, aRl: -0.1, head: 0.25 },
      // one knee down, right hand on the raised knee
      { at: 0.62, rootX: 0, bodyY: -0.4, torsoX: 0.4, torsoZ: -0.08, lU: -1.5, lL: 1.55, rU: 0.35, rL: 1.6, aLx: 0.2, aLz: -0.25, aLl: 0.3, aRx: -0.9, aRz: 0.05, aRl: 0.9, head: -0.15 },
      // up, knees still soft
      { at: 0.85, rootX: 0, bodyY: -0.08, torsoX: 0.18, torsoZ: 0.06, lU: -0.3, lL: 0.4, rU: -0.2, rL: 0.35, aLx: 0.1, aLz: -0.3, aLl: 0.4, aRx: 0.1, aRz: 0.3, aRl: 0.4, head: 0.1 },
      { at: 1, rootX: 0, bodyY: 0, torsoX: 0, torsoZ: 0, lU: 0, lL: 0, rU: 0, rL: 0, aLx: 0, aLz: -0.12, aLl: 0.15, aRx: 0, aRz: 0.12, aRl: 0.15, head: 0 },
    ];
    let i = 0;
    while (i < poses.length - 2 && k > poses[i + 1]!.at) i++;
    const a = poses[i]!;
    const b = poses[i + 1]!;
    const x = Math.min(1, Math.max(0, (k - a.at) / (b.at - a.at)));
    const e = x * x * (3 - 2 * x);
    const m = (key: keyof Omit<WakePose, 'at'>): number => a[key] + (b[key] - a[key]) * e;
    // Dazed: a slow sway that fades once standing.
    const daze = (1 - Math.max(0, (k - 0.3) / 0.7) * 0.6) * (k > 0.05 ? 1 : 0);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.x = m('rootX');
    this.body.position.y = m('bodyY');
    this.torso.rotation.x = m('torsoX') + Math.sin(time * 1.7) * 0.05 * daze;
    this.torso.rotation.z = m('torsoZ') + Math.sin(time * 1.1) * 0.08 * daze;
    this.legL.upper.rotation.x = m('lU');
    this.legL.lower.rotation.x = m('lL');
    this.legR.upper.rotation.x = m('rU');
    this.legR.lower.rotation.x = m('rL');
    this.armL.upper.rotation.set(m('aLx'), 0, m('aLz'));
    this.armL.lower.rotation.x = m('aLl');
    this.armR.upper.rotation.set(m('aRx'), 0, m('aRz'));
    this.armR.lower.rotation.x = m('aRl');
    this.helmet.rotation.x = m('head') + Math.sin(time * 2.3) * 0.06 * daze;
  }

  /** Back to the normal (gait-driven) pose after the opening. */
  clearWakePose(): void {
    this.root.rotation.x = 0;
    this.torso.rotation.z = 0;
    this.helmet.rotation.x = 0;
  }

  setPulsadorVisible(visible: boolean): void {
    this.pulsador.root.visible = visible;
  }

  setPulsadorCharges(charges: number, max = 2): void {
    this.pulsador.setMaxCharges(max);
    this.pulsador.setCharges(charges);
  }

  playPush(): void {
    this.pushBlend = 1;
  }

  playPulse(): void {
    this.pulseBlend = 1;
  }

  /** Called once per rendered frame with the interpolation factor. */
  update(state: PlayerState, alpha: number, dt: number): void {
    this.time += dt;
    const prev = state.previousPosition;
    const cur = state.position;
    this.root.position.set(
      prev.x + (cur.x - prev.x) * alpha,
      prev.y + (cur.y - prev.y) * alpha,
      prev.z + (cur.z - prev.z) * alpha,
    );
    this.root.rotation.y = lerpAngle(state.previousFacing, state.facing, alpha);

    const speed = Math.hypot(state.velocity.x, state.velocity.z);
    const runTarget = clamp((speed - playerConfig.walkSpeed) / (playerConfig.runSpeed - playerConfig.walkSpeed), 0, 1);
    this.runBlend += (runTarget - this.runBlend) * dampFactor(8, dt);
    this.airBlend += ((state.grounded ? 0 : 1) - this.airBlend) * dampFactor(10, dt);
    if (state.landingSpeed > 1) this.squash = Math.min(0.16, state.landingSpeed * 0.035);
    this.squash += (0 - this.squash) * dampFactor(9, dt);
    this.pushBlend += (0 - this.pushBlend) * dampFactor(5, dt);
    this.pulseBlend += (0 - this.pulseBlend) * dampFactor(4, dt);
    this.slideBlend += ((state.sliding ? 1 : 0) - this.slideBlend) * dampFactor(10, dt);

    // Gait: thighs swing, knees bend on the forward swing, arms counter-swing.
    // A limp hurries off the hurt leg: the phase runs faster while it bears weight.
    const limp = this.limp;
    if (state.grounded && speed > 0.1) this.walkPhase += dt * (2.5 + speed * 1.45) * (1 + limp * 0.6 * Math.max(0, -Math.sin(this.walkPhase)));
    const ground = 1 - this.airBlend;
    const stride = Math.min(speed / playerConfig.walkSpeed, 1.3) * ground;
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase);
    const swing = 0.55 + this.runBlend * 0.25;

    // Air pose depends on rising vs falling.
    const rising = clamp(state.velocity.y / playerConfig.jumpSpeed, -1, 1);
    const air = this.airBlend;

    this.legL.upper.rotation.x = -s * swing * stride - air * 0.55;
    this.legR.upper.rotation.x = s * swing * stride + air * 0.15;
    this.legL.lower.rotation.x = Math.max(0, c) * 0.9 * stride + air * 0.85;
    this.legR.lower.rotation.x = Math.max(0, -c) * 0.9 * stride + air * 0.45;
    // Pulse-jump: knees up, like being kicked from below.
    const tuck = this.pulseBlend;
    this.legL.upper.rotation.x -= tuck * 0.5;
    this.legR.upper.rotation.x -= tuck * 0.7;
    this.legL.lower.rotation.x += tuck * 0.6;
    this.legR.lower.rotation.x += tuck * 0.8;

    // Limp: the hurt (right) leg stays stiff and takes a short step.
    if (limp > 0) {
      this.legR.upper.rotation.x *= 1 - limp * 0.45;
      this.legR.lower.rotation.x *= 1 - limp * 0.75;
    }

    const armSwing = 0.5 + this.runBlend * 0.35;
    this.armL.upper.rotation.x = s * armSwing * stride - air * 0.2;
    this.armR.upper.rotation.x = -s * armSwing * stride - air * 0.2;
    this.armL.upper.rotation.z = -0.1 - air * (0.9 + rising * 0.4);
    this.armR.upper.rotation.z = 0.1 + air * (0.9 + rising * 0.4);
    const elbow = -0.25 - this.runBlend * 0.7 - air * 0.3;
    this.armL.lower.rotation.x = elbow;
    this.armR.lower.rotation.x = elbow;
    // Push: snap the right arm straight out in front, then ease back.
    const push = Math.min(1, this.pushBlend * 1.6);
    this.armR.upper.rotation.x += (-1.45 - this.armR.upper.rotation.x) * push;
    this.armR.upper.rotation.z += (0.05 - this.armR.upper.rotation.z) * push;
    this.armR.lower.rotation.x += (0 - this.armR.lower.rotation.x) * push;

    // Torso: lean into runs, breathe when idle, small counter-twist while walking.
    const idle = 1 - Math.min(speed / 0.5, 1);
    this.torso.rotation.x = this.runBlend * 0.22 * ground + air * -0.08;
    this.torso.rotation.y = -s * 0.08 * stride;
    this.torso.position.y = 0.84 + Math.sin(this.time * 2.2) * 0.008 * idle;
    this.helmet.rotation.x = -this.torso.rotation.x * 0.6;

    // Slide: low crouch, leaning back, arms out for balance (blended over the gait).
    const k = this.slideBlend;
    if (k > 0.001) {
      const mix = (from: number, to: number): number => from + (to - from) * k;
      this.legL.upper.rotation.x = mix(this.legL.upper.rotation.x, -1.0);
      this.legL.lower.rotation.x = mix(this.legL.lower.rotation.x, 0.5);
      this.legR.upper.rotation.x = mix(this.legR.upper.rotation.x, -0.35);
      this.legR.lower.rotation.x = mix(this.legR.lower.rotation.x, 1.35);
      this.armL.upper.rotation.z = mix(this.armL.upper.rotation.z, -1.15);
      this.armR.upper.rotation.z = mix(this.armR.upper.rotation.z, 1.15);
      this.armL.upper.rotation.x = mix(this.armL.upper.rotation.x, -0.3);
      this.armR.upper.rotation.x = mix(this.armR.upper.rotation.x, 0.2);
      this.torso.rotation.x = mix(this.torso.rotation.x, -0.3);
      this.helmet.rotation.x = -this.torso.rotation.x * 0.6;
    }

    // Body bob (two bounces per stride) and landing squash. Limping: a deep
    // dip and a lean towards the good side each time the hurt leg takes weight,
    // the left arm out for balance, and some weight off the right leg at rest.
    const bob = Math.abs(s) * 0.045 * stride * (1 - k);
    const bearing = Math.max(0, -s) * stride * limp;
    this.body.position.y = bob - this.squash * 0.45 - k * 0.28 - bearing * 0.13;
    this.body.rotation.z = limp * (bearing * 0.24 + idle * 0.06);
    if (limp > 0) {
      this.armL.upper.rotation.z -= limp * (0.25 + bearing * 0.35);
      this.legR.lower.rotation.x += limp * idle * 0.25;
      this.helmet.rotation.z = -limp * bearing * 0.1;
    }
    const stretch = this.pulseBlend * 0.08;
    this.body.scale.set(1 + this.squash * 0.35 - stretch * 0.5, 1 - this.squash + stretch, 1 + this.squash * 0.35 - stretch * 0.5);

    // Backpack status light: slow heartbeat blink.
    this.statusLight.emissiveIntensity = (this.time % 2.4) < 0.15 ? 3 : 0.6;
  }

  private createLeg(x: number): Limb {
    const upper = new Group();
    upper.position.set(x, 0.78, 0);
    this.body.add(upper);
    this.part(new CapsuleGeometry(0.12, 0.2, 4, 10), this.suit, 0, -0.17, 0, upper);
    this.part(new TorusGeometry(0.115, 0.035, 6, 14), this.accent, 0, -0.08, 0, upper, false).rotation.x = Math.PI / 2;

    const lower = new Group();
    lower.position.y = -0.36;
    upper.add(lower);
    this.part(new SphereGeometry(0.11, 10, 8), this.suitShade, 0, 0, 0, lower); // knee
    this.part(new CapsuleGeometry(0.11, 0.18, 4, 10), this.suit, 0, -0.17, 0, lower);
    // Boot: chunky body + dark sole, slightly forward.
    this.part(new BoxGeometry(0.22, 0.13, 0.3), this.suitShade, 0, -0.32, 0.04, lower);
    this.part(new BoxGeometry(0.23, 0.04, 0.32), this.dark, 0, -0.39, 0.04, lower);
    this.part(new BoxGeometry(0.2, 0.04, 0.05), this.accent, 0, -0.3, 0.19, lower, false);
    return { upper, lower };
  }

  private createArm(x: number): Limb {
    const upper = new Group();
    upper.position.set(x, 0.44, 0);
    this.torso.add(upper);
    this.part(new CapsuleGeometry(0.085, 0.16, 4, 10), this.suit, 0, -0.14, 0, upper);
    this.part(new TorusGeometry(0.085, 0.03, 6, 14), this.accent, 0, -0.1, 0, upper, false).rotation.x = Math.PI / 2;

    const lower = new Group();
    lower.position.y = -0.28;
    upper.add(lower);
    this.part(new SphereGeometry(0.08, 8, 6), this.suitShade, 0, 0, 0, lower); // elbow
    this.part(new CapsuleGeometry(0.08, 0.14, 4, 10), this.suit, 0, -0.13, 0, lower);
    this.part(new CylinderGeometry(0.095, 0.09, 0.07, 10), this.accent, 0, -0.24, 0, lower); // cuff
    this.part(new SphereGeometry(0.1, 10, 8), this.dark, 0, -0.33, 0.01, lower).scale.set(1, 1.1, 0.85); // glove
    return { upper, lower };
  }

  private part(geometry: BufferGeometry, material: Material, x: number, y: number, z: number, parent: Object3D, castShadow = true): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    parent.add(mesh);
    return mesh;
  }
}
