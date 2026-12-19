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
  TorusGeometry,Vector3,MeshBasicMaterial,
} from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { PulsadorModel } from '../tools/PulsadorModel.ts';
import { clamp, dampFactor, lerpAngle } from '../utils/math.ts';
import type { PlayerState } from './PlayerController.ts';
import { equipSuit, type SuitRole } from './SuitGear.ts';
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
interface Leg extends Limb {
  readonly boot: Group;
}

export class PlayerModel {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly torso = new Group();
  private readonly helmet = new Group();
  private readonly legL: Leg;
  private readonly legR: Leg;
  private readonly armL: Limb;
  private readonly armR: Limb;
  private readonly rescueMarks: Group;
  private readonly disk=new Group();
  private wave=0;
  private shock=0;
  startle(){this.shock=.88;}
  scanPulse(){
    this.wave=1;
    return this.disk.getWorldPosition(new Vector3());
  }
  private readonly statusLight: MeshToonMaterial;

  private time = 0;
  private walkPhase = 0;
  /** 0 = normal gait, 1 = a strong limp on the right leg (Lucia's twisted ankle). */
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
  reflectImpact(strength: number): void {
    this.visor.emissiveIntensity = 1 + 14 * strength;
  }

  private readonly visor = toon(palette.visorGold, { emissive: 0x3a2a10, emissiveIntensity: 1 });
  private readonly gloss = toon(palette.cream, { emissive: palette.cream, emissiveIntensity: 0.5, transparent: true, opacity: 0.6 });

  /** `accent` tints stripes/patches: orange for the player, other colours for NPCs. */
  constructor(options: { role?: SuitRole; accent?: number; limp?: number } = {}) {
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

    if(!options.role||options.role==='explorer'){
      this.disk.position.set(0,.035,-.245);
      this.disk.userData.noMerge=true;
      pack.add(this.disk);
      this.part(new CylinderGeometry(.165,.165,.085,16),this.dark,0,0,0,this.disk).rotation.x=Math.PI/2;
      const lens=new MeshBasicMaterial({color:0x76ffe0});
      this.part(new TorusGeometry(.132,.015,6,24),lens,0,0,-.052,this.disk,false);
      this.part(new BoxGeometry(.018,.123,.013),lens,0,.06,-.062,this.disk,false);
      this.part(new SphereGeometry(.03,8,6),lens,0,0,-.068,this.disk,false);
    }

    // Helmet: shell, wide front visor with a gloss streak, side lamp
    this.helmet.position.y = 0.76;
    this.torso.add(this.helmet);
    this.part(new SphereGeometry(0.3, 24, 16), this.suit, 0, 0, 0, this.helmet);
    // phi = π/2 points to +Z (front) in Three's sphere parametrisation.
    const visorWidth = Math.PI * 0.62;
    // Inset rubber seal, crown stripe and twin comms housings.
    this.part(new SphereGeometry(.303,32,16,Math.PI/2-visorWidth/2-.085,visorWidth+.17,.267*Math.PI,.426*Math.PI),this.dark,0,0,.008,this.helmet,false);
    this.part(new SphereGeometry(.304,8,18,1.5*Math.PI-.146,.292,0,1.92),this.accent,0,0,0,this.helmet,false);
    for(const side of [-1,1]){
      this.part(new CylinderGeometry(.105,.105,.055,16),this.dark,side*.286,0,-.015,this.helmet,false).rotation.z=Math.PI/2;
      this.part(new CylinderGeometry(.079,.079,.027,16),this.accent,side*.319,0,-.015,this.helmet,false).rotation.z=Math.PI/2;
      this.part(new CylinderGeometry(.045,.045,.013,12),this.suit,side*.335,0,-.015,this.helmet,false).rotation.z=Math.PI/2;
      for(const y of [-.165,.13]){
        this.part(new CylinderGeometry(.079,.079,.046,12),this.accent,side*.15,y,-.14,pack,false);
      }
      this.part(new BoxGeometry(.043,.18,.04),this.suit,side*.198,-.02,-.19,pack,false);
      this.part(new BoxGeometry(.052,.2,.045),this.dark,side*.178,.384,.202,this.torso,false).rotation.z=-side*.18;
    }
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
    this.pulsador.root.position.set(0.109, -0.13, 0.01);
    this.pulsador.root.scale.set(1.12, 0.94, 1.12);
    this.pulsador.root.visible = false;
    this.armR.lower.add(this.pulsador.root);

    this.rescueMarks = equipSuit(options.role ?? 'explorer', this.torso, this.helmet, this.legR.lower);

    // US-03: one draw call per material per joint instead of one per part
    // (the Pulsador shows and hides on its own, so it stays as it is).
    this.pulsador.root.userData.noMerge = true;
    mergeStaticMeshes(this.root);
  }

  setRescues(count: number): void {
    for (let i = 0; i < this.rescueMarks.children.length; i++) this.rescueMarks.children[i]!.visible = i < count;
  }

  /** The seated suit shares the helmet, life support pack and segmented limbs. */
  seat(): void {
    for (const leg of [this.legL, this.legR]) {
      leg.upper.rotation.x = -1.5;
      leg.lower.rotation.x = 1.15;
    }
    this.armR.upper.rotation.set(-0.71, 0, 0.084);
    this.armR.lower.rotation.x = -0.68;
    this.armL.upper.rotation.set(-0.51, 0, 0.38);
    this.armL.lower.rotation.x = -0.97;
  }

  /**
   * Opening only: getting up after the crash. `k` 0 = flat on the back,
   * 1 = standing. Override the gait after update() until the opening ends.
   */
  applyWakePose(k: number, time: number): void {
    const phase = (a: number, b: number) => {
      const v = clamp((k-a)/(b-a),0,1);
      return v*v*(3-2*v);
    };
    const stir = phase(.01,.14);
    const sit = phase(.12,.42);
    const tuck = phase(.35,.61);
    const brace = phase(.45,.65);
    const stand = phase(.64,.93);
    const settle = phase(.88,1);
    const sway = Math.sin(time*2.6)*.025*(1-stand);
    // The pack supports the shoulders at first. Shift the pelvis forward
    // over the planted boots before extending the knees.
    const hip = .445-.19*sit+.129*brace+.396*stand;
    const travel = -.59+.085*sit+.34*brace+.165*stand;
    this.body.position.set(0,hip-.78,travel);
    this.body.rotation.z = 0;
    this.torso.position.y = .84;
    const pitch = -1.48+.08*stir+1.05*sit+.95*brace-.48*stand-.12*settle+sway;
    this.torso.rotation.set(pitch,.13*(sit-stand),-.11*(sit-brace)+.07*(brace-settle));
    this.helmet.rotation.set(.14+.43*stir-.45*sit-.38*brace+.37*stand-.46*settle,
      .36*(stir-sit)-.16*(tuck-stand),sway);

    // Solve knee flexion from each ankle target in the sagittal plane.
    // Keep soles level independently of shin angle as weight transfers.
    const plant = (leg: Leg, z: number, lift: number, heel: number) => {
      const dz = z-travel;
      const down = hip-.09-lift;
      const d = clamp(Math.hypot(down,dz),.041,.68);
      const knee = Math.acos(clamp((d*d-.36*.36-.32*.32)/(2*.36*.32),-1,1));
      const thigh = -Math.atan2(dz,down)-Math.atan2(.32*Math.sin(knee),.36+.32*Math.cos(knee));
      leg.upper.rotation.x = thigh;
      leg.lower.rotation.x = knee;
      leg.boot.rotation.x = heel-thigh-knee;
    };
    const left = phase(.28,.51);
    const right = phase(.14,.38);
    plant(this.legL, .06*(1-left), .09*(1-left)+.06*Math.sin(left*Math.PI), -1.16*(1-left));
    plant(this.legR, -.04-.05*right+.09*phase(.71,.89), .075*(1-right)+.08*Math.sin(right*Math.PI)+.07*Math.sin(phase(.71,.89)*Math.PI), -.91*(1-right));

    // Left glove braces behind the hip. The other checks the radio,
    // reaches forward for balance and settles by the side.
    const release = phase(.4,.57);
    const check = phase(.03,.18)-phase(.23,.44);
    const leftWorld = -1.02+.76*sit+.36*phase(.18,.36)-.23*release+.17*stand;
    this.armL.upper.rotation.set(leftWorld-pitch,0,-.5+.37*sit+.03*stand);
    this.armL.lower.rotation.x = -.26+.22*sit-.4*release+.19*stand;
    this.armR.upper.rotation.set(-1.03-.56*check+.64*sit-.21*tuck+.6*stand-pitch,0,.57-.36*sit-.11*settle);
    this.armR.lower.rotation.x = -.39-1.46*check-.56*brace+.7*stand;
  }

  /** Back to the normal (gait-driven) pose after the opening. */
  clearWakePose(): void {
    this.body.position.set(0,0,0);
    this.legL.boot.rotation.x = this.legR.boot.rotation.x = 0;
    this.torso.rotation.set(0,0,0);
    this.helmet.rotation.set(0,0,0);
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

    this.wave=Math.max(0,this.wave-dt);
    this.disk.rotation.z=this.wave*Math.PI*3;
    this.disk.scale.setScalar(1+this.wave*.26);
    if(this.shock>0){
      this.shock=Math.max(0,this.shock-dt);
      const k=Math.min(1,(.88-this.shock)*14)*Math.min(1,this.shock*1.9);
      this.torso.rotation.x-=.44*k;
      this.helmet.rotation.x+=.31*k;
      this.armL.upper.rotation.x-=1.32*k;
      this.armR.upper.rotation.x-=1.08*k;
      this.armL.upper.rotation.z-=.62*k;
      this.armR.upper.rotation.z+=.68*k;
      this.body.position.y+=.13*Math.sin(this.shock/.88*Math.PI);
    }
    // Backpack status light: slow heartbeat blink.
    this.statusLight.emissiveIntensity = (this.time % 2.4) < 0.15 ? 3 : 0.6;
  }

  dutyPose(time:number,rest:boolean,scout:boolean){
    const beat=Math.sin(time*(scout?1.7:4.1));
    this.helmet.rotation.x+=rest?.33:scout?-.12:.42;
    this.torso.rotation.x+=rest?.08:scout?0:.24;
    this.torso.rotation.y+=scout&&!rest?beat*.54:0;
    if(rest)return;
    this.armR.upper.rotation.x=scout?-1.28:-1.05+beat*.38;
    this.armR.lower.rotation.x=scout?-1.44:-.7;
    this.armL.upper.rotation.x=-.89;
    this.armL.lower.rotation.x=-.76;
  }

  private createLeg(x: number): Leg {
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
    const boot = new Group();
    boot.position.y = -.32;
    lower.add(boot);
    this.part(new BoxGeometry(.22,.13,.3), this.suitShade, 0,0,.04,boot);
    this.part(new BoxGeometry(.23,.04,.32), this.dark, 0,-.07,.04,boot);
    this.part(new BoxGeometry(.2,.04,.05), this.accent, 0,.02,.19,boot,false);
    return { upper, lower, boot };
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
