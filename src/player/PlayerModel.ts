import {SeedSuit} from './SeedSuit.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import {
  BoxGeometry,
  type BufferGeometry,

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
 * Articulated astronaut with Blender shell. Origin at the feet,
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
  private oxygen=1;
  private dialLight?:MeshBasicMaterial;
  setAirGauge(fraction:number,level:'ok'|'low'|'critical'){
    this.oxygen=clamp(fraction,0,1);
    this.dialLight?.color.setHex(level==='critical'?0xff4331:level==='low'?0xffad32:0x76ffe0);
  }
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
  private moving = 0;
  private lead = 1;
  private groundedLast = true;
  private gesture = 0;
  private workBlend = 0;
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
  mountLance(){
    const gold=new MeshBasicMaterial({color:0xffbe55});
    const glow=new MeshBasicMaterial({color:0x73fff0});
    const lens=new Mesh(new CylinderGeometry(.045,.014,.32,6),glow);
    lens.position.set(0,-.44,.035);
    this.pulsador.root.add(lens);
    for(const side of [-1,1]){
      const tine=new Mesh(new CylinderGeometry(.046,.003,.35,5),gold);
      tine.position.set(.083*side,-.41,.035);
      tine.rotation.z=-side*.2;
      this.pulsador.root.add(tine);
    }
    return lens;
  }

  // Materials (palette + shared toon bands, ART_BIBLE §5)
  private readonly dark = toon(palette.inkSoft);
  readonly seedSuit=new SeedSuit();
  /** Gold-film visor, a nod to real EVA helmets. */
  reflectImpact(strength: number): void {
    this.seedSuit.visor.emissiveIntensity = 1 + 14 * strength;
  }

  /** `accent` tints stripes/patches: orange for the player, other colours for NPCs. */
  constructor(options: { role?: SuitRole; accent?: number; limp?: number } = {}) {
    this.limp = clamp(options.limp ?? 0, 0, 1);

    this.root.name = 'player';
    this.root.add(this.body);

    // Legs hang from the hips (y = 0.78).
    this.legL = this.createLeg(-0.13);
    this.legR = this.createLeg(0.13);

    // Torso pivots at the waist so it can lean when running.
    this.torso.position.y = 0.84;
    this.body.add(this.torso);
    this.helmet.position.y=.76;
    this.torso.add(this.helmet);
    const pack = new Group();
    pack.position.set(0,.32,-.29);
    this.torso.add(pack);
    // Own material instance (not cached): its intensity is animated.
    this.statusLight = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 2, opacity: 0.999 }).clone();
    this.part(new SphereGeometry(0.03, 8, 6), this.statusLight, 0.17, 0.25, -0.109, pack, false);


    if(!options.role||options.role==='explorer'){
      this.disk.position.set(0,.035,-.245);
      this.disk.userData.noMerge=true;
      pack.add(this.disk);
      this.part(new CylinderGeometry(.165,.165,.085,16),this.dark,0,0,0,this.disk).rotation.x=Math.PI/2;
      const lens=this.dialLight=new MeshBasicMaterial({color:0x76ffe0});
      this.part(new TorusGeometry(.132,.015,6,24),lens,0,0,-.052,this.disk,false);
      this.part(new BoxGeometry(.018,.123,.013),lens,0,.06,-.062,this.disk,false);
      this.part(new SphereGeometry(.03,8,6),lens,0,0,-.068,this.disk,false);
      const emblem=this.seedSuit.emblem;
      pack.add(emblem);
      emblem.position.set(0,.035,-.321);
      for(const side of [-1,1]){
        const leaf=this.part(new SphereGeometry(.049,10,6),new MeshBasicMaterial({color:0xbfff51}),side*.044,.027,0,emblem,false);
        leaf.scale.set(1,.45,.33);
        leaf.rotation.z=side*.6;
      }
    }

    // Arms hang from the shoulders.
    this.armL = this.createArm(-0.37);
    this.armR = this.createArm(0.37);

    this.seedSuit.mount(this.torso,this.helmet,options.accent??palette.orange,!options.role||options.role==='explorer',{
      thigh:[this.legL.upper,this.legR.upper],shin:[this.legL.lower,this.legR.lower],boot:[this.legL.boot,this.legR.boot],
      sleeve:[this.armL.upper,this.armR.upper],glove:[this.armL.lower,this.armR.lower]
    });
    // Pulsador strapped to the outside of the right forearm (hidden until found).
    this.pulsador.root.position.set(0.091, -0.13, 0.01);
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

    const limp = this.limp;
    const run = this.runBlend;
    const air = this.airBlend, ground = 1-air;
    const pace = clamp(speed/1.15,0,1);
    this.moving += (pace-this.moving)*dampFactor(13,dt);
    const stride = this.moving*ground*(1-this.slideBlend);
    // One full cycle per two steps. Cap cadence for the accelerated debug sprint.
    const length = .16+.14*clamp(speed/playerConfig.walkSpeed,0,1)+.045*run;
    const cadence = Math.min(14.6, speed*Math.PI/(2*length));
    if(state.grounded) this.walkPhase+=dt*cadence*(1+limp*.44*Math.max(0,-Math.sin(this.walkPhase)));
    const s=Math.sin(this.walkPhase),c=Math.cos(this.walkPhase);
    if(!state.grounded&&this.groundedLast)this.lead=s<0?-1:1;
    if(state.grounded&&!this.groundedLast)this.squash=Math.max(.064,this.squash);
    this.groundedLast=state.grounded;
    const rising=clamp(state.velocity.y/playerConfig.jumpSpeed,-1,1);
    const float=1-rising*rising;
    const dip=this.squash*.68;
    const bob=(.028*run*c*c-.084*s*s-.012)*stride;
    // Solve the two links to each boot. The stance foot stays flat, the other clears the ground.
    this.stepLeg(this.legL,s,c,1,length,stride,bob-dip,air,rising,float);
    this.stepLeg(this.legR,-s,-c,-1,length,stride,bob-dip,air,rising,float);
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

    const armSwing=(.42+.33*run)*stride;
    const reach=.26+.44*float;
    this.armL.upper.rotation.x=s*armSwing+air*(-.26+.39*this.lead);
    this.armR.upper.rotation.x=-s*armSwing+air*(-.26-.39*this.lead);
    this.armL.upper.rotation.z=-.105-air*reach;
    this.armR.upper.rotation.z=.105+air*reach;
    const elbow=-.2-run*.81*ground-air*(.28+.23*rising);
    this.armL.lower.rotation.x=elbow-.12*c*stride;
    this.armR.lower.rotation.x=elbow+.12*c*stride;
    // Push: snap the right arm straight out in front, then ease back.
    const push = Math.min(1, this.pushBlend * 1.6);
    this.armR.upper.rotation.x += (-1.45 - this.armR.upper.rotation.x) * push;
    this.armR.upper.rotation.z += (0.05 - this.armR.upper.rotation.z) * push;
    this.armR.lower.rotation.x += (0 - this.armR.lower.rotation.x) * push;

    // Torso: lean into runs, breathe when idle, small counter-twist while walking.
    const idle = 1 - Math.min(speed / 0.5, 1);
    this.torso.rotation.x = (.04+run*.24)*stride + dip*1.55 + air*(.05+.16*rising);
    this.torso.rotation.y = -s * (.085+.065*run) * stride;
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
    this.body.position.x = -.026*s*stride;
    const bearing = Math.max(0, -s) * stride * limp;
    this.body.position.y = bob - dip - k * 0.28 - bearing * 0.13;
    this.body.rotation.z = -.032*s*stride + limp * (bearing * 0.24 + idle * 0.06);
    if (limp > 0) {
      this.armL.upper.rotation.z -= limp * (0.25 + bearing * 0.35);
      this.legR.lower.rotation.x += limp * idle * 0.25;
      this.helmet.rotation.z = -limp * bearing * 0.1;
    }
    const stretch = this.pulseBlend * 0.08;
    this.body.scale.set(1 + this.squash * 0.35 - stretch * 0.5, 1 + stretch, 1 + this.squash * 0.35 - stretch * 0.5);

    this.wave=Math.max(0,this.wave-dt);
    this.disk.rotation.z=(1-this.oxygen)*Math.PI*1.5+this.wave*Math.PI*3;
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

  private stepLeg(leg:Leg,s:number,c:number,side:number,length:number,stride:number,
    height:number,air:number,rising:number,float:number){
    const lift=Math.max(0,c);
    const forward=length*s*stride;
    const drop=.68+height-(.125+.115*this.runBlend)*lift*lift*stride;
    const knee=Math.acos(clamp((forward*forward+drop*drop-.36**2-.32**2)/(2*.36*.32),-1,1));
    const thigh=-Math.atan2(forward,drop)-Math.atan2(.32*Math.sin(knee),.36+.32*Math.cos(knee));
    const lead=this.lead===side;
    const tuck=clamp(.64+.38*rising+.28*float,0,1);
    leg.upper.rotation.x=thigh*(1-air)+air*(lead?-.11-.85*tuck:.06+.17*rising);
    leg.lower.rotation.x=knee*(1-air)+air*(lead?.19+.98*tuck:.13+.69*tuck);
    leg.boot.rotation.x=(.25*lift*stride-thigh-knee)*(1-air)+air*(.23+.16*rising);
  }

  // Layer gestures on top of the normal gait and ease them out when a shift changes.
  crewPose(dt:number,time:number,gesture:number,working:boolean){
    this.gesture+=(gesture-this.gesture)*dampFactor(9,dt);
    this.workBlend+=((working?1:0)-this.workBlend)*dampFactor(8,dt);
    const g=this.gesture,w=this.workBlend;
    const reach=Math.sin(time*Math.PI*.8);
    this.armR.upper.rotation.x-=g*1.85+w*(.92+.26*reach);
    this.armR.upper.rotation.z+=g*(.46+.24*Math.sin(time*6));
    this.armR.lower.rotation.x-=g*.74+w*(.68-.4*reach);
    this.armL.upper.rotation.x-=w*(.9-.17*reach);
    this.armL.lower.rotation.x-=w*.48;
    this.torso.rotation.x+=w*(.21+.06*reach);
    this.helmet.rotation.x+=w*.26+g*.084*Math.sin(time*4);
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
    const lower = new Group();
    lower.position.y = -0.36;
    upper.add(lower);
    const boot = new Group();
    boot.position.y = -.32;
    lower.add(boot);
    return { upper, lower, boot };
  }

  private createArm(x: number): Limb {
    const upper = new Group();
    upper.position.set(x, 0.44, 0);
    this.torso.add(upper);
    const lower = new Group();
    lower.position.y = -0.28;
    upper.add(lower);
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
