import {Mesh,MeshBasicMaterial,SphereGeometry} from 'three';
import {terrainHeight} from '../world/terrainHeight.ts';
import {ReturnLimit} from '../effects/ReturnLimit.ts';
import { RimStorm } from '../effects/RimStorm.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { Scene } from 'three';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import { aimedRock, exposed, supports } from '../progression/komarov.ts';
import { flags } from '../progression/objectives.ts';
import { laneAt, reachAt, roverSignal } from '../progression/reach.ts';
import { palette } from '../rendering/palette.ts';
import type { HUD } from '../ui/HUD.ts';
import { t } from '../ui/strings.ts';
import type { CapsuleCollider } from '../world/collision.ts';
import { Rockslide } from '../world/Rockslide.ts';
import { worldData } from '../world/worldData.ts';

/** Hits from the upgraded Pulsador it takes to knock the rockslide loose. */
export const SLIDE_HITS_NEEDED = 3;
/** The slide takes hits from farther than the Pulsador's normal reach (it is a wall). */
const SLIDE_REACH = 1.8;

export interface FrontierHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  /** Live collider lists (the boulders join them). */
  addColliders(list: readonly CapsuleCollider[]): void;
  /** Widen the walkable world (player, props, Cado). */
  setBounds(radius: number): void;
  sound(cue: SoundCue, options?: { intensity?: number }): void;
  addTrauma(amount: number): void;
}

/**
 * M10, leaving the crater: the Komarov Pass rockslide, the briefing from
 * Cado, opening the outer plains. Small and self-contained; Game forwards
 * Pulsador pushes and the per-frame tick.
 */
export class Frontier {
  readonly slide = new Rockslide();
  private readonly host: FrontierHost;
  private readonly storm = new RimStorm();
  private limit=new ReturnLimit();
  private warnedOuter=false;
  private nextStatic = 0;
  private nextWarning = 0;
  private nearRim = false;
  private roverDelay=-1;
  private signalDelay=0;
  private readonly glint=new Mesh(new SphereGeometry(.33,8,6),new MeshBasicMaterial({color:0xffcf64,transparent:true,depthWrite:false}));
  private beaconAge=Infinity;
  private get hits() {
    return supports.filter(id => this.host.state.hasFlag(id)).length;
  }
  private hintAt = -10;
  private farToastAt = -100;
  private briefTimer = -1;
  private heavyToastAt = -99;

  constructor(host: FrontierHost) {
    this.host = host;
    host.scene.add(this.slide.root, this.storm.root,this.limit.root);
    host.addColliders(this.slide.colliders);
    const camp=worldData.finds.find(p=>p.id==='find-camp')!;
    this.glint.position.set(camp.x,terrainHeight(camp.x,camp.z)+2.9,camp.z);
    this.glint.visible=false;
    host.scene.add(this.glint);
  }

  get open(): boolean {
    return this.host.state.hasFlag(flags.passOpened);
  }

  private get tuned(): boolean {
    return this.host.state.hasFlag(flags.pulsadorUpgraded);
  }

  private get stormPower(): number {
    if (this.host.state.hasFlag('nari-boss')) return 0;
    if (this.open) return .16;
    if (this.tuned) return 0.72 - this.hits * 0.13;
    return this.host.state.colony.has('building-workshop') ? 0.8 : 1;
  }

  startCoil(): void {
    if (this.open) return;
    this.host.sound('coil-on');
    this.host.hud.showToast(t('coilStarted'));
  }

  /** Loading a save: an open pass is simply open (boulders at rest, wide bounds). */
  restore(): void {
    this.storm.update(0, 0, this.stormPower, this.tuned, true);
    if (!this.open) {
      for (const id of supports) if (this.host.state.hasFlag(id)) this.slide.release(id, true);
      return;
    }
    this.slide.clear(true);
    this.host.setBounds(this.host.state.hasFlag('archive-tree')?worldData.horizonRadius:worldData.outerBoundsRadius);
  }

  /**
   * A Pulsador push from `origin` along (ax, az). Returns true if it hit the
   * slide (Game uses that for hit-stop).
   */
  onPush(origin: { x: number; z: number }, ax: number, az: number, range: number, coneCos: number, upgraded: boolean, now: number): boolean {
    if (this.open || this.slide.rolling) return false;
    // Any boulder of the wall counts, measured to its surface (playtest: the
    // shot's recoil pushed you back out of range of the plug's centre, so a
    // second shot from there "did nothing").
    let gap = Infinity;
    for (const b of this.slide.boulders) {
      const p = b.mesh.position;
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const d = Math.hypot(dx, dz);
      // Cone test against the near edge of the rock, not just its centre.
      const spread = Math.atan(b.radius / Math.max(d, 0.01));
      const cos = d > 0.01 ? (dx * ax + dz * az) / d : 1;
      if (Math.acos(Math.max(-1, Math.min(1, cos))) > Math.acos(coneCos) + spread) continue;
      gap = Math.min(gap, d - b.radius);
    }
    // A whole wall of rock is an easy target: the shot carries farther.
    if (gap > range * SLIDE_REACH) {
      if (gap < 18 && upgraded && now - this.farToastAt > 4) {
        this.host.hud.showToast(t('toastSlideTooFar'));
        this.farToastAt = now;
      }
      return false;
    }
    const { hud, dust, rings } = this.host;
    if (!upgraded) {
      this.slide.shake(0.4);
      if (now - this.heavyToastAt > 6) {
        hud.showToast(t('toastSlideHeavy'), 'warning');
        this.heavyToastAt = now;
      }
      return true;
    }
    const targets = exposed(this.host.state);
    const id = aimedRock(targets, key => this.slide.rock(key), origin, ax, az, range * SLIDE_REACH);
    if (!id) {
      this.slide.shake(.28);
      if (now - this.hintAt > 2.5) {
        hud.showToast(t(targets[0] === 'core' ? 'passCore' : 'passAim'));
        this.hintAt = now;
      }
      return true;
    }

    const hit = this.slide.rock(id).mesh.position;
    dust.burst(hit.x, hit.y, hit.z, 18, 2.2, .6);
    rings.spawn(hit.x, hit.y, hit.z, ax, 0, az, 3, .35, { color: palette.mustard });
    this.host.sound('rock-crack', { intensity: (this.hits + 1) / SLIDE_HITS_NEEDED });
    this.host.addTrauma(.25);
    if (id !== 'core') {
      this.slide.release(id);
      this.slide.shake(.8);
      this.host.state.setFlag(id);
      hud.showToast(t(this.hits === 1 ? 'passRemaining' : 'passCore'));
      return true;
    }
    this.openPass();
    return true;
  }

  private openPass(): void {
    const { state, hud, dust } = this.host;
    state.setFlag(flags.passOpened);
    this.slide.highlight([], 0);
    this.slide.clear();
    this.host.sound('pass-clear');
    this.beaconAge=0;
    this.host.setBounds(this.host.state.hasFlag('archive-tree')?worldData.horizonRadius:worldData.outerBoundsRadius);
    this.host.addTrauma(0.32);
    const c = this.slide.center;
    for (let i = 0; i < 4; i++) dust.burst(c.x + (i - 1.5) * 2, c.y - 1.2, c.z, 12, 3.2, 0.8);
    this.roverDelay=12;
    hud.showToast(t('passDescription'));
    window.setTimeout(() => hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`, t('sallyPassOpen'), undefined, 'instant', () => !state.hasFlag(flags.campFound)), 3500);
  }

  update(dt: number, elapsed: number, x: number, z: number, playing: boolean): void {
    if(playing && this.beaconAge<5){
      this.beaconAge+=dt;
      const a=this.beaconAge-1.1;
      const flash=Math.max(0,1-Math.abs(a-.18)/.18,1-Math.abs(a-.79)/.18,1-Math.abs(a-1.65)/.43);
      this.glint.visible=flash>0;
      this.glint.scale.setScalar(.65+flash);
      this.glint.material.opacity=flash;
    }
    if(playing&&this.roverDelay>0){
      this.roverDelay-=dt;
      if(this.roverDelay<=0&&!this.host.state.hasFlag(flags.roverRepaired))this.host.hud.showToast(t('roverHintRepair'));
    }
    const blocked=this.open&&!this.host.state.hasFlag('archive-tree');
    const {state:s}=this.host;
    this.limit.update(x,z,elapsed,blocked,(ax,az)=>reachAt(s,ax,az));
    const gap=reachAt(s,x,z)-Math.hypot(x,z);
    // Cadó hooks the rover antenna to Collins once, when nothing else is on screen.
    if(blocked&&playing&&roverSignal(s)&&!s.hasFlag('outer-signal')){
      this.signalDelay+=dt;
      if(this.signalDelay>7&&!this.host.hud.cardBusy){
        s.setFlag('outer-signal');
        this.host.sound('radio');
        this.host.hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`,t('outerSignal'),8200);
      }
    }
    if(gap>30)this.warnedOuter=false;
    if(blocked&&playing&&gap<14&&!this.warnedOuter){
      this.warnedOuter=true;
      this.host.sound('warning');
      this.host.hud.showTransmission(t('watchRadio'),t(!roverSignal(s)&&laneAt(x,z)>.4?'valleyLimit':'signalLimit'),6300);
    }
    const power = this.stormPower;
    this.storm.update(elapsed, dt, power, this.tuned);
    if (!this.open && playing && dt > 0) {
      const margin = worldData.boundsRadius - Math.hypot(x, z);
      if (margin < 14 && elapsed >= this.nextStatic) {
        this.host.sound('rim-static', { intensity: Math.max(0.03, (1 - margin / 14) * power) });
        this.nextStatic = elapsed + 0.54 + Math.random() * 0.19;
      }
      if (margin > 9) this.nearRim = false;
      if (margin < 4 && !this.nearRim && elapsed >= this.nextWarning) {
        this.nearRim = true;
        this.nextWarning = elapsed + 14;
        const prompt = this.tuned ? 'stormPass' : this.host.state.colony.has('building-workshop') ? 'stormTune' : 'stormStop';
        this.host.hud.showToast(t(prompt), 'warning');
      }
    }
    this.slide.update(dt, elapsed);
    const { state, hud } = this.host;
    if (!this.open && this.tuned) this.slide.highlight(exposed(state), elapsed);
    // Cado's briefing a few seconds after the upgrade (once).
    if (!this.open && this.tuned && !state.hasFlag(flags.passBriefed)) {
      if (this.briefTimer < 0) this.briefTimer = 6;
      this.briefTimer -= dt;
      if (this.briefTimer <= 0) {
        state.setFlag(flags.passBriefed);
        hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`, t('sallyPassBrief'), undefined, 'instant', () => !state.hasFlag(flags.passOpened));
      }
    }
  }

  /** Objective marker: the plug while closed. */
  get passPoint(): { x: number; z: number } {
    const targets = exposed(this.host.state);
    const point = targets.length === 1 ? this.slide.rock(targets[0]!).home : this.slide.center;
    return { x: point.x, z: point.z };
  }
}
