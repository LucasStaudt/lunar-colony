import {exhaust,plumeColor} from '../rendering/JetWash.ts';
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
import { buildTool, type ToolKind } from './HandTools.ts';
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

/** What a crew member is doing at a work station (world/CrewStations.ts). */
export type CrewTask = 'weld' | 'wrench' | 'console' | 'reach' | 'scan' | 'sieve' | 'water' | 'kneel' | 'notes' | 'rest';
const taskTool: Record<CrewTask, ToolKind | null> = {
  weld: 'torch', wrench: 'wrench', console: null, reach: 'wrench', scan: 'binoculars',
  sieve: 'sieve', water: 'can', kneel: 'trowel', notes: 'tablet', rest: null,
};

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
  private tool: Group | null = null;
  private toolKind: ToolKind | null = null;
  private readonly tools = new Map<ToolKind, Group>();
  /** 0 = normal gait, 1 = a strong limp on the right leg (Lucia's twisted ankle). */
  private readonly role: SuitRole;
  private readonly limp: number;
  private jets?:Group;
  private plume?:Group;

  private exhaust?:ReturnType<typeof exhaust>;
  private flame?:MeshBasicMaterial;
  private flightPose(k:number){
    const blend=(a:number,b:number)=>a+(b-a)*k;
    this.torso.rotation.x=blend(this.torso.rotation.x,.94);
    this.helmet.rotation.x=blend(this.helmet.rotation.x,-.77);
    for(const arm of [this.armL,this.armR]){
      arm.upper.rotation.x=blend(arm.upper.rotation.x,.23);
      arm.upper.rotation.z=blend(arm.upper.rotation.z,arm===this.armL?-.32:.32);
      arm.lower.rotation.x=blend(arm.lower.rotation.x,-.17);
    }
    for(const leg of [this.legL,this.legR]){
      leg.upper.rotation.x=blend(leg.upper.rotation.x,leg===this.legL?.66:.84);
      leg.lower.rotation.x=blend(leg.lower.rotation.x,.24);
      leg.boot.rotation.x=blend(leg.boot.rotation.x,.29);
    }
  }

  jetVisual(equipped:boolean,active:boolean,charge=1,cruise=0,deploy=1) {
    if(equipped&&!this.jets){
      this.jets=new Group();
      this.plume=new Group();
      this.torso.add(this.jets);
      this.jets.add(this.plume);
      const flame=this.flame=new MeshBasicMaterial({color:0x78ffed});
      const fire=this.exhaust=exhaust(flame.color);
      for(const side of [-1,1]){
        const x=side*.275;
        const nozzle=new Mesh(new CylinderGeometry(.082,.102,.27,8),this.dark);
        nozzle.position.set(x,.26,-.32);
        this.jets.add(nozzle);
        const band=new Mesh(new CylinderGeometry(.105,.103,.057,8),flame);
        band.position.set(x,.174,-.32);
        this.jets.add(band);
        const jet=new Mesh(new CylinderGeometry(.105,.024,1,12,12,true),fire);
        jet.position.set(x,-.5,0);
        this.plume.add(jet);
      }
      this.plume.position.set(0,.13,-.32);
    }
    if(this.jets&&this.plume){
      this.jets.visible=equipped;
      if(equipped&&cruise>.001)this.flightPose(cruise);
      this.jets.scale.setScalar(Math.max(.001,deploy));
      this.jets.rotation.x=.32*cruise;
      this.plume.visible=active;
      if(this.flame)plumeColor(this.flame.color,charge);
      if(this.exhaust)this.exhaust.uniforms.clock!.value=this.time;
      this.plume.scale.y=1.44+.64*cruise+.065*Math.sin(this.time*43)+.04*Math.sin(this.time*71);
      if(equipped&&active)return this.plume;
    }
  }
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
    this.role = options.role ?? 'explorer';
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
      this.disk.userData.noMerge=false;
      mergeStaticMeshes(this.disk);
      this.disk.userData.noMerge=true;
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

    const cloth = this.seedSuit.mount(this.torso,this.helmet,options.accent??palette.orange,!options.role||options.role==='explorer',{
      thigh:[this.legL.upper,this.legR.upper],shin:[this.legL.lower,this.legR.lower],boot:[this.legL.boot,this.legR.boot],
      sleeve:[this.armL.upper,this.armR.upper],glove:[this.armL.lower,this.armR.lower]
    }, options.role !== 'explorer' && (options.role !== undefined || options.accent !== undefined));
    // Pulsador strapped to the outside of the right forearm (hidden until found).
    this.pulsador.root.position.set(0.091, -0.13, 0.01);
    this.pulsador.root.scale.set(1.12, 0.94, 1.12);
    this.pulsador.root.visible = false;
    this.armR.lower.add(this.pulsador.root);

    this.rescueMarks = equipSuit(options.role ?? 'explorer', this.torso, this.helmet, this.legR.lower, cloth);

    // US-03: one draw call per material per joint instead of one per part
    // (the Pulsador shows and hides on its own, so it stays as it is).
    this.pulsador.root.userData.noMerge = true;
    mergeStaticMeshes(this.root);
  }

  setRescues(count: number): void {
    for (let i = 0; i < this.rescueMarks.children.length; i++) this.rescueMarks.children[i]!.visible = i < count;
  }

  /** Applied after the locomotion pose, only to the controlled astronaut. */
  lookUp(pitch: number): void {
    this.helmet.rotation.x -= Math.min(0.48, Math.max(0, -pitch - 0.08) * 0.65);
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

  /** Bend both legs around the planted feet, then reach across the hatch. */
  rescuePose(cado: boolean, bend: number, grip: number, point: number, reach = 1): void {
    const knee = bend*1.94;
    const thigh = -Math.atan2(.32*Math.sin(knee), .36+.32*Math.cos(knee));
    this.body.position.y = -.68 + .36*Math.cos(thigh) + .32*Math.cos(thigh+knee);
    for (const leg of [this.legL, this.legR]) {
      leg.upper.rotation.x = thigh;
      leg.lower.rotation.x = knee;
      leg.boot.rotation.x = -thigh-knee;
    }
    const pitch = bend*.89;
    this.torso.rotation.x = pitch;
    this.helmet.rotation.x = -pitch*.68 - point*.14;
    const hand = cado ? this.armR : this.armL;
    hand.upper.rotation.set(-pitch - grip*(cado ? .89-.02*bend : 1.51-.86*reach),0,(cado?1:-1)*.13);
    hand.lower.rotation.x = -.21-grip*.31;
    if (cado) {
      this.armL.upper.rotation.set(-pitch-.52*bend-1.64*point,0,-.12-.4*bend);
      this.armL.lower.rotation.x = -.17-.69*bend;
    }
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
    // Keep Lucia's step timing steady, including when she catches up.
    const gaitRate=cadence+limp*(Math.min(9.6,cadence*.65)-cadence);
    if(state.grounded)this.walkPhase+=dt*gaitRate;
    const s=Math.sin(this.walkPhase),c=Math.cos(this.walkPhase);
    if(!state.grounded&&this.groundedLast)this.lead=s<0?-1:1;
    if(state.grounded&&!this.groundedLast)this.squash=Math.max(.064,this.squash);
    this.groundedLast=state.grounded;
    const rising=clamp(state.velocity.y/playerConfig.jumpSpeed,-1,1);
    const float=1-rising*rising;
    const dip=this.squash*.68;
    const bob=(.028*run*c*c-.084*s*s-.012)*stride*(1-.45*limp);
    // Solve the two links to each boot. The stance foot stays flat, the other clears the ground.
    this.stepLeg(this.legL,s,c,1,length,stride,bob-dip,air,rising,float);
    this.stepLeg(this.legR,-s,-c,-1,length,stride,bob-dip,air,rising,float);
    // Pulse-jump: knees up, like being kicked from below.
    const tuck = this.pulseBlend;
    this.legL.upper.rotation.x -= tuck * 0.5;
    this.legR.upper.rotation.x -= tuck * 0.7;
    this.legL.lower.rotation.x += tuck * 0.6;
    this.legR.lower.rotation.x += tuck * 0.8;

    const armSwing=(.42+.33*run)*stride*(1-.42*limp);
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
    this.armR.lower.rotation.z = 0; // release the watering can tilt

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

    // Keep the hips over the supporting leg. The ankle, not the head, shows the limp.
    this.body.position.x = -.026*s*stride*(1-.8*limp)-.014*limp*ground;
    this.body.position.y = bob - dip - k * .28;
    this.body.rotation.z = -.032*s*stride*(1-.8*limp)+limp*ground*(.026+.013*c*stride);
    if (limp > 0) {
      this.armL.upper.rotation.z -= limp * (.14+.035*c*stride);
      this.armR.lower.rotation.x -= limp * .25*ground;
      this.helmet.rotation.z = -this.body.rotation.z*.58;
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
    // Delay the injured boot and skim the ground. Solve both joints and the
    // sole from this target so a shorter step cannot twist the planted foot.
    const drag=side<0?this.limp:0;
    const lag=.34*drag;
    const swing=s*Math.cos(lag)-c*Math.sin(lag);
    const lift=Math.max(0,c*Math.cos(lag)+s*Math.sin(lag));
    const forward=(length*swing*(1-.48*drag)-.083*drag)*stride;
    const clearance=(.125+.115*this.runBlend)*(1-.91*drag);
    const drop=.68+height-clearance*lift*lift*stride;
    const knee=Math.acos(clamp((forward*forward+drop*drop-.36**2-.32**2)/(2*.36*.32),-1,1));
    const thigh=-Math.atan2(forward,drop)-Math.atan2(.32*Math.sin(knee),.36+.32*Math.cos(knee));
    const lead=this.lead===side;
    const tuck=clamp(.64+.38*rising+.28*float,0,1);
    leg.upper.rotation.x=thigh*(1-air)+air*(lead?-.11-.85*tuck:.06+.17*rising);
    leg.lower.rotation.x=knee*(1-air)+air*(lead?.19+.98*tuck:.13+.69*tuck);
    leg.boot.rotation.x=((.25-.21*drag)*lift*stride-thigh-knee)*(1-air)+air*(.23+.16*rising);
  }

  // Layer gestures on top of the normal gait and ease them out when a shift changes.
  // Recoil, lift the gauntlet to answer the signal, then lower it.
  // The runner keeps control of both legs, including a landing after the last shot.
  victoryPose(age:number,listen:boolean){
    const ease=(t:number)=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
    const brace=Math.sin(Math.PI*ease(age/.55));
    const salute=ease((age-.3)/.52)*(1-ease((age-1.65)/.68));
    const arm=this.armR;
    const load=Math.sin(Math.PI*ease(age/.38));
    const jump=clamp((age-.34)/1.32,0,1);
    const land=Math.sin(Math.PI*ease((age-1.66)/.38));
    const arc=4*jump*(1-jump);
    this.body.position.y+=.66*arc-.16*(load+land);
    this.torso.rotation.x+=.32*(load+land)-brace*.22;
    this.armL.upper.rotation.z-=arc*.97;
    this.armL.upper.rotation.x-=arc*.73;
    this.helmet.rotation.z=0;
    this.helmet.rotation.x-=salute*.23;
    this.armL.upper.rotation.z-=brace*.55;
    arm.upper.rotation.x+=(-2.42-arm.upper.rotation.x)*salute;
    arm.upper.rotation.z+=salute*.54;
    arm.lower.rotation.x+=(-.43-arm.lower.rotation.x)*salute;
    if(listen){
      const ear=ease((age-1.85)/.46)*(1-ease((age-3.2)/.56));
      this.armL.upper.rotation.x+=(-1.11-this.armL.upper.rotation.x)*ear;
      this.armL.lower.rotation.x+=(-2.49-this.armL.lower.rotation.x)*ear;
      this.helmet.rotation.z=ear*.16;
    }
  }

  /** Short looping actions at the bench, receiver and planter. */
  momentPose(time:number){
    const beat=Math.sin(time*2.3);
    const a=this.armR,b=this.armL;
    if(this.role==='engineer'){
      // Check under the bench, then glance over the opposite shoulder.
      const bend=.5+.5*Math.cos(time*1.8);
      this.torso.rotation.x=.18+.48*bend;
      this.torso.rotation.y=.84*Math.sin(time*1.8);
      this.helmet.rotation.x=.28+.12*bend;
      a.upper.rotation.z=.28+.21*bend;
      b.lower.rotation.x=-1.11;
    }else if(this.role==='radio'){
      this.helmet.rotation.x=.12+.08*beat;
      b.upper.rotation.x=-.96;
      b.lower.rotation.x=-2.28;
      a.upper.rotation.x=-.86;
      a.lower.rotation.x=-.63+beat*.13;
    }else if(this.role==='botanist'){
      this.torso.rotation.x=.44+.05*beat;
      this.helmet.rotation.x=.28;
      a.upper.rotation.x=-.68+.08*beat;
      a.lower.rotation.x=-.18;
      b.upper.rotation.x=-.34;
      b.lower.rotation.x=-1.21;
    }
  }

  /** Add a single acknowledgement to the current pose, without moving the feet. */
  greetVisitor(age:number,seated:boolean){
    if(age>=2) return;
    const smooth=(u:number)=>{const k=clamp(u,0,1);return k*k*(3-2*k);};
    const weight=smooth((age-.12)/.45)*smooth((2-age)/.62);
    const nod=Math.sin(Math.PI*smooth((age-.3)/.82));
    this.helmet.rotation.x+=.19*nod-.1*weight;
    if(seated) return;
    const right=this.armR, left=this.armL;
    switch(this.role){
      case 'engineer': // tap the welding visor
        right.upper.rotation.x-=1.06*weight;
        right.lower.rotation.x-=1.86*weight;
        right.upper.rotation.z+=.23*weight;
        break;
      case 'radio': // listen with one glove on the headset
        left.upper.rotation.x-=.88*weight;
        left.lower.rotation.x-=2.12*weight;
        this.torso.rotation.y+=.21*weight;
        break;
      case 'medic': // low, measured acknowledgement, weight on the sound leg
        this.body.rotation.z-=.058*weight;
        left.upper.rotation.x-=.65*weight;
        left.lower.rotation.x-=1.15*weight;
        break;
      case 'botanist': // two small waves
        right.upper.rotation.x-=1.98*weight;
        right.upper.rotation.z+=(.56+.21*Math.sin(age*9))*weight;
        right.lower.rotation.x-=.64*weight;
        break;
    }
  }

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

  /**
   * Playtest 19/12: crew jobs with a tool in hand and a pose that matches
   * the prop in front of them (see world/CrewStations.ts). Call after
   * update(), every frame; `null` puts the tool away.
   */
  taskPose(kind:CrewTask|null,time:number){
    const want=kind?taskTool[kind]:null;
    if(want!==this.toolKind){
      if(this.tool)this.armR.lower.remove(this.tool);
      this.tool=want?(this.tools.get(want)??this.tools.set(want,buildTool(want)).get(want)!):null;
      if(this.tool){this.tool.position.set(0,-.3,.03);this.armR.lower.add(this.tool);}
      this.toolKind=want;
    }
    if(!kind)return;
    const s=Math.sin,a=this.armR,b=this.armL;
    switch(kind){
      case 'weld':{ // crouched at the bench, torch steady, little jitter
        this.body.position.y-=.16;
        for(const l of [this.legL,this.legR]){l.upper.rotation.x=-.55;l.lower.rotation.x=.9;}
        this.torso.rotation.x=.42;this.helmet.rotation.x=.3;
        a.upper.rotation.set(-1.05+s(time*31)*.015,0,.12);a.lower.rotation.x=-.85;
        b.upper.rotation.set(-.8,0,-.2);b.lower.rotation.x=-1.1;break;}
      case 'wrench':{ // turning a bolt: forearm swings in short strokes
        const k=(time*1.6)%1,stroke=k<.6?k/.6:1-(k-.6)/.4;
        this.torso.rotation.x=.22;this.helmet.rotation.x=.22;
        a.upper.rotation.set(-1.25,0,.25-.5*stroke);a.lower.rotation.x=-.55;
        b.upper.rotation.set(-1.1,0,-.15);b.lower.rotation.x=-.5;break;}
      case 'console':{ // typing: hands at waist height, fingers pecking
        this.torso.rotation.x=.16;this.helmet.rotation.x=.3+s(time*.7)*.05;
        a.upper.rotation.set(-.85,0,.15);a.lower.rotation.x=-.95+Math.max(0,s(time*9))*.12;
        b.upper.rotation.set(-.85,0,-.15);b.lower.rotation.x=-.95+Math.max(0,s(time*9+2))*.12;break;}
      case 'reach':{ // adjusting the dish above the head
        this.helmet.rotation.x=-.35;
        a.upper.rotation.set(-2.75+s(time*1.3)*.08,0,.15);a.lower.rotation.x=-.3;
        b.upper.rotation.set(-2.6,0,-.25);b.lower.rotation.x=-.35+s(time*1.3)*.1;break;}
      case 'scan':{ // binoculars at the visor, slow pan of the horizon
        this.torso.rotation.y=s(time*.45)*.5;this.helmet.rotation.x=-.08;
        a.upper.rotation.set(-1.55,0,.4);a.lower.rotation.x=-1.95;
        b.upper.rotation.set(-1.55,0,-.4);b.lower.rotation.x=-1.95;break;}
      case 'sieve':{ // shaking the sieve over the bin
        const shake=s(time*11)*.12;
        this.torso.rotation.x=.25;this.torso.rotation.y=shake*.6;this.helmet.rotation.x=.35;
        a.upper.rotation.set(-1.1,0,.2+shake);a.lower.rotation.x=-.55;
        b.upper.rotation.set(-1.1,0,-.2+shake);b.lower.rotation.x=-.55;break;}
      case 'water':{ // watering can tipped over the bed
        this.torso.rotation.x=.2;this.helmet.rotation.x=.35;
        a.upper.rotation.set(-1.05,0,.15);a.lower.rotation.x=-.25;a.lower.rotation.z=.35+s(time*1.2)*.08;
        b.upper.rotation.set(-.3,0,-.15);b.lower.rotation.x=-.4;break;}
      case 'kneel':{ // one knee down, hands in the soil
        this.body.position.y-=.33;
        this.legL.upper.rotation.x=-1.45;this.legL.lower.rotation.x=1.45;
        this.legR.upper.rotation.x=.25;this.legR.lower.rotation.x=1.55;
        this.torso.rotation.x=.5;this.helmet.rotation.x=.25;
        a.upper.rotation.set(-.75+s(time*2.4)*.12,0,.1);a.lower.rotation.x=-.55;
        b.upper.rotation.set(-.6,0,-.1);b.lower.rotation.x=-.5;break;}
      case 'notes':{ // reading the tablet, tapping now and then
        this.helmet.rotation.x=.45;
        a.upper.rotation.set(-.75,0,.05);a.lower.rotation.x=-1.35;
        b.upper.rotation.set(-.6,0,-.05);b.lower.rotation.x=-1.25-Math.max(0,s(time*2.2))*.25;break;}
      case 'rest':{ // sitting on the crate, ankle up
        this.body.position.y-=.36;
        for(const l of [this.legL,this.legR]){l.upper.rotation.x=-1.5;l.lower.rotation.x=1.15;}
        this.legR.lower.rotation.x=.55;
        this.torso.rotation.x=.08;this.helmet.rotation.x=.15+s(time*.4)*.05;
        a.upper.rotation.set(-.45,0,.1);a.lower.rotation.x=-.9;
        b.upper.rotation.set(-.45,0,-.1);b.lower.rotation.x=-.9;break;}
    }
  }

  /** The torch tip (for the welding sparks), or null. */
  get toolTip(){return this.toolKind==='torch'?this.tool?.getObjectByName('tip')??null:null;}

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
