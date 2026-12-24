import { feats, recordFeat } from '../progression/achievements.ts';
import {contracts,recordJob} from '../progression/afterglow.ts';
import { type Camera, type Scene, Vector3 } from 'three';
import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import {astronautConfig} from '../player/PlayerConfig.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { palette } from '../rendering/palette.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import { t, type StringKey } from '../ui/strings.ts';
import { type CompanionRole, isRole, roleLabels } from './roles.ts';
import { createRandom } from '../utils/math.ts';
import type { CapsuleCollider, ColumnCollider } from '../world/collision.ts';
import { moveSphereCollider, movingSphereCollider } from '../world/collision.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import { Creature } from './Creature.ts';
import { encounterConfig, type EncounterState, newEncounterState, tickEncounters } from './encounters.ts';
import {flags} from '../progression/objectives.ts';
import {core,receiver} from '../progression/archive.ts';
import { awakeningConfig, planWakeUp } from './awakening.ts';
import { aggressionConfig } from './aggression.ts';
import { applyHit, dropAmount, isSpeciesId, maxHpFor, rollCreature, type SpeciesId, species } from './species.ts';
import { itemDefinitions } from '../inventory/itemDefinitions.ts';

/** Story flag: the player has met the species (journal page). */
export const speciesFlags: Readonly<Record<SpeciesId, string>> = { saltador: flags.saltadorSeen, pedrisco: 'flag-species-pedrisco' };

export const CAPTURE_ID = 'creature-capture';

/** A captured creature in the save. */
export interface CompanionSave {
  speciesId: SpeciesId;
  rare: boolean;
  name: string;
  mode: 'follow' | 'resident';
  /** Added with the jobs; older saves default to digger. */
  role?: CompanionRole;
  x: number;
  z: number;
}

export interface CreaturesSave {
  firstDone: boolean;
  companions: CompanionSave[];
}

export interface CreatureHost {
  readonly scene: Scene;
  readonly state: GameState;
  readonly hud: HUD;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly camera: Camera;
  readonly labelParent: HTMLElement;
  readonly player: PlayerController;
  readonly staticColliders: readonly CapsuleCollider[];
  readonly columns: readonly ColumnCollider[];
  /** The player's live obstacle list (creatures are solid to the player). */
  readonly playerColliders: CapsuleCollider[];
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  celebrate(model: DiscoveryModel): void;
  passOpen(): boolean;
  addTrauma(amount: number): void;
  /** The first meeting waits for the story (camp found). */
  startled():void;
  firstSightingReady(): boolean;
  isNight(): boolean;
  /** Shared suit protection applies to both grazes and lunges. */
  creatureHit(nx:number,nz:number,kind:'contact'|'lunge'):boolean;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

interface Tag {
  root: HTMLDivElement;
  name: HTMLSpanElement;
  bar: HTMLSpanElement;
  status: HTMLSpanElement;
}

/**
 * Wild creatures beyond the crater and the ones you brought home (M10).
 * Spawning (rare), Pulsador hits (damage → stun → defeat), capture with bait,
 * companions following you home, name/HP tags, save/restore.
 */
export class CreatureSystem {
  nearestHopper(x:number,z:number){
    let nearest=null, distance=Infinity;
    for(const c of this.creatures){
      if(c.stats.speciesId!=='saltador'||(c.mode!=='wild'&&c.mode!=='stunned'))continue;
      const d=Math.hypot(c.position.x-x,c.position.z-z);
      if(d<distance){nearest=c.position;distance=d;}
    }
    return nearest;
  }
  readonly creatures: Creature[] = [];
  private readonly host: CreatureHost;
  private readonly random = createRandom(Date.now() % 100000);
  private encounters: EncounterState = newEncounterState();
  private readonly tags = new Map<Creature, Tag>();
  private readonly playerCollider = movingSphereCollider('player-body', 0.42);
  private readonly obstacles: CapsuleCollider[];
  /** The E target: tracks the nearest stunned or trusting creature each step. */
  readonly captureTarget = { id: CAPTURE_ID, x: 0, y: -1000, z: 0, range: 2.6, promptKey: 'promptCapture' as const };
  private quietSeconds = 0;
  private captureCreature: Creature | null = null;
  private readonly tmp = new Vector3();

  constructor(host: CreatureHost) {
    this.host = host;
    // Creatures bump into the world and into the player (not into each other: cheap and fine).
    this.obstacles = [...host.staticColliders, this.playerCollider];
  }

  interactables(): Interactable[] {
    return [this.captureTarget];
  }

  get captureAvailable(): boolean {
    return this.captureCreature !== null;
  }

  promptFor(id: string): StringKey | undefined {
    if (id !== CAPTURE_ID || !this.captureCreature) return undefined;
    if (this.captureCreature.acceptsOffer) return 'promptOfferRegolith';
    return this.captureCreature.stats.speciesId === 'pedrisco' ? 'promptCapturePedrisco' : 'promptCapture';
  }

  /** InteractionHandler: the floating "capture" point over a stunned or trusting creature. */
  isAvailable(id: string): boolean | undefined {
    return id === CAPTURE_ID ? this.captureAvailable : undefined;
  }

  use(id: string): boolean {
    if (id !== CAPTURE_ID) return false;
    this.capture();
    return true;
  }

  private world(): { heightAt: (x: number, z: number) => number; obstacles: CapsuleCollider[]; columns: readonly ColumnCollider[]; boundsRadius: number } {
    return { heightAt: terrainHeight, obstacles: this.obstacles, columns: this.host.columns, boundsRadius: this.wildBounds };
  }

  /** New static colliders (buildings) after construction: keep creatures out of them too. */
  addObstacles(list: readonly CapsuleCollider[]): void {
    this.obstacles.push(...list);
  }

  private add(c: Creature): Creature {
    this.creatures.push(c);
    this.host.scene.add(c.model.root);
    this.host.playerColliders.push(c.collider);
    const root = document.createElement('div');
    root.className = 'creature-tag';
    const name = document.createElement('span');
    name.className = 'creature-tag-name';
    const barBox = document.createElement('span');
    barBox.className = 'creature-tag-hp';
    const bar = document.createElement('span');
    barBox.append(bar);
    const status = document.createElement('span');
    status.className = 'creature-tag-status';
    root.append(name, barBox, status);
    this.host.labelParent.append(root);
    this.tags.set(c, { root, name, bar, status });
    return c;
  }

  private drop(c: Creature): void {
    this.touching.delete(c);
    c.remove();
    this.host.scene.remove(c.model.root);
    const i = this.host.playerColliders.indexOf(c.collider);
    if (i >= 0) this.host.playerColliders.splice(i, 1);
    this.tags.get(c)?.root.remove();
    this.tags.delete(c);
    this.creatures.splice(this.creatures.indexOf(c), 1);
  }

  private get wildBounds(){
    return this.host.state.hasFlag('archive-tree')?worldData.horizonRadius:worldData.outerBoundsRadius;
  }

  private spawnWild(count: number, first: boolean, fx: number, fz: number): void {
    const p = this.host.player.position;
    const c = encounterConfig;
    const center = { x: 0, z: 0 };
    for (let tries = 0; tries < 12; tries++) {
      // In front of the player (they should get to see them), on the plains.
      // The first ones burst out of the ground right ahead of you; later
      // groups surface farther off.
      const a = Math.atan2(fx, fz) + (this.random() - 0.5) * (first ? 0.4 : tries<6 ? 1.6 : Math.PI*2);
      const d = first ? 8 : c.spawnMin + this.random() * (c.spawnMax - c.spawnMin);
      const x = p.x + Math.sin(a) * d;
      const z = p.z + Math.cos(a) * d;
      const r = Math.hypot(x - center.x, z - center.z);
      if (r < c.plainsFrom - 4 || r > this.wildBounds - 4) continue;
      if(!first&&!this.clearGround(x,z))continue;
      const id = !first && this.host.state.hasFlag(speciesFlags.pedrisco) && this.random() < 0.38 ? 'pedrisco' : 'saltador';
      this.quietSeconds = awakeningConfig.restSeconds;
      if(first)this.host.rings.spawn(x,terrainHeight(x,z)+.08,z,0,1,0,2.25,1.5,{color:0xffc67e});
      for (let i = 0; i < count; i++) {
        const angle=a+Math.PI*.5+i*2*Math.PI/count;
        const ox = x + (first?Math.sin(angle)*2.25:(this.random() - 0.5) * 4);
        const oz = z + (first?Math.cos(angle)*2.25:(this.random() - 0.5) * 4);
        const critter = this.add(new Creature(rollCreature(id, this.random), ox, oz, this.world(), this.random));
        critter.startEmerging(first ? 0.5 + i * 0.45 : i * 0.3);
      }
      this.host.sound('emerge', { at: { x, z } });
      this.host.sound(id==='pedrisco'?'rock-chirp':'creature-chirp',{at:{x,z}});
      if (first) this.host.addTrauma(0.35); // the ground rumbles
      if (first) this.firstSighting();
      return;
    }
    // No valid position this frame. Keep the first meeting pending.
    if(first)this.encounters.firstDone=false;
  }

  /**
   * US-47: an objective was just finished — the Moon wakes up a little.
   * A small group digs out ahead of the player (a new species first, with
   * its card). Inside the crater they are guests: they go back underground
   * after a while.
   */
  wakeUp(forwardX: number, forwardZ: number): void {
    const { state } = this.host;
    const wild = this.creatures.filter((c) => c.mode === 'wild' || c.mode === 'stunned').length;
    if(state.hasFlag(receiver.id)&&!state.hasFlag(core.id)&&Math.hypot(this.host.player.position.x-core.x,this.host.player.position.z-core.z)<24)return;
    const plan = planWakeUp((f) => state.hasFlag(f), (id) => state.hasFlag(speciesFlags[id]), wild, this.random);
    if (!plan) return;
    const a = awakeningConfig;
    const p = this.host.player.position;
    const base = worldData.base;
    if (Math.hypot(p.x - base.x, p.z - base.z) < a.quietRadius) return;
    // Preserve story introductions. Routine objectives rarely disturb the crater.
    if (!plan.isNew) {
      const inside = Math.hypot(p.x, p.z) < encounterConfig.plainsFrom;
      if (this.quietSeconds > 0 || this.random() >= (inside ? a.craterChance : a.plainsChance)) return;
    }
    for (let tries = 0; tries < 16; tries++) {
      const ang = Math.atan2(forwardX, forwardZ) + (this.random() - 0.5) * (tries < 8 ? 1.2 : Math.PI * 2);
      const d = a.spawnMin + this.random() * (a.spawnMax - a.spawnMin);
      const x = p.x + Math.sin(ang) * d;
      const z = p.z + Math.cos(ang) * d;
      if (Math.hypot(x, z) > this.wildBounds - 4 || !this.clearGround(x, z)) continue;
      const r = Math.hypot(x, z);
      const inCrater = r < encounterConfig.plainsFrom;
      this.quietSeconds = a.restSeconds;
      const count = inCrater && !plan.isNew ? 1 : plan.count;
      for (let i = 0; i < count; i++) {
        const ox = x + (this.random() - 0.5) * 3;
        const oz = z + (this.random() - 0.5) * 3;
        const critter = this.add(new Creature(rollCreature(plan.speciesId, this.random), ox, oz, this.world(), this.random));
        critter.startEmerging(0.4 + i * 0.4);
        if (inCrater) critter.visitTimer = a.visitSeconds;
      }
      this.host.sound('emerge', { at: { x, z } });
      this.host.sound(plan.speciesId==='pedrisco'?'rock-chirp':'creature-chirp',{at:{x,z}});
      this.host.addTrauma(0.25);
      if (plan.isNew) this.meet(plan.speciesId);
      else this.host.hud.showToast(t('toastWakeUp', { species: t(species[plan.speciesId].nameKey) }));
      return;
    }
  }

  /** Far enough from buildings, crates and rocks to dig out without getting stuck. */
  private clearGround(x: number, z: number): boolean {
    const b = worldData.base;
    if (Math.hypot(x - b.x, z - b.z) < awakeningConfig.quietRadius + 2.2) return false;
    for (const c of this.host.staticColliders) {
      const cx = (c.ax + c.bx) / 2;
      const cz = (c.az + c.bz) / 2;
      const half = Math.hypot(c.bx - c.ax, c.bz - c.az) / 2;
      if (Math.hypot(x - cx, z - cz) < half + c.radius + 2.5) return false;
    }
    return true;
  }

  /** First meeting with a later species: its discovery card (the Saltadores have their own story beat). */
  private meet(id: SpeciesId): void {
    if (id === 'saltador') {
      // Never had the first sighting on the plains: this is it.
      this.encounters.firstDone = true;
      this.firstSighting();
      return;
    }
    const def = species[id];
    this.host.state.setFlag(speciesFlags[id]);
    const hint = t('wakeUpBaitHint', { item: t(itemDefinitions[def.bait.itemId].nameKey), quantity: def.bait.quantity });
    window.setTimeout(() => this.host.celebrate({ stamp: t('newSpeciesStamp'), name: t(def.nameKey), description: t(def.descriptionKey), hints: [hint] }), 1500);
  }

  private firstSighting(): void {
    const {state}=this.host;
    if(!state.setFlag(speciesFlags.saltador))return;
    this.reaction=.52;
  }

  /** True for a creature's body (the rover bowls them aside instead of stopping). */
  owns(c: CapsuleCollider): boolean {
    return this.creatures.some((k) => k.collider === c);
  }

  /**
   * The rover body (sphere at x, y, z, moving at vx, vz) touching creatures:
   * they are knocked out of the way and scared off. No damage: the rover is
   * not a weapon. Returns how many it hit.
   */
  ram(x: number, y: number, z: number, vx: number, vz: number, bodyRadius: number): number {
    let hits = 0;
    for (const c of this.creatures) {
      if (c.mode === 'gone') continue;
      const p = c.position;
      const dx = p.x - x;
      const dz = p.z - z;
      const reach = bodyRadius + c.collider.radius;
      const flat = Math.hypot(dx, dz);
      if (flat >= reach || Math.abs(p.y - y) > reach + 0.5) continue;
      const nx = flat > 0.001 ? dx / flat : 1;
      const nz = flat > 0.001 ? dz / flat : 0;
      const into = Math.max(0, vx * nx + vz * nz);
      c.knock(nx, nz, Math.max(3, into * 1.4));
      if (c.mode !== 'follow' && c.mode !== 'resident') c.scare(4);
      hits++;
    }
    return hits;
  }

  /**
   * Pulsador cone from `origin` along (ax, az). Returns how many were hit.
   */
  onPush(origin: { x: number; y: number; z: number }, ax: number, az: number, range: number, coneCos: number): number {
    let hits = 0;
    const { hud, dust, rings, state } = this.host;
    for (const c of [...this.creatures]) {
      if (c.mode === 'gone' || c.mode === 'follow' || c.mode === 'resident') continue;
      const p = c.position;
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > range + 0.4 || (d > 0.01 && (dx * ax + dz * az) / d < coneCos)) continue;
      hits++;
      const result = applyHit(c.stats);
      dust.burst(p.x, p.y + 0.3, p.z, 12, 1.2, 0.5);
      rings.spawn(p.x, p.y + 0.4, p.z, ax, 0, az, 1.2, 0.3, { color: palette.mustard });
      if (result === 'defeated') {
        recordFeat(state, feats.defeat, 20);
        const completed=c.stats.speciesId==='saltador'&&recordJob(state,contracts[0]);
        const amount = dropAmount(c.stats, this.random);
        const given = this.host.giveItems(species[c.stats.speciesId].drop.itemId, amount);
        for (let i = 0; i < 3; i++) dust.burst(p.x, p.y + 0.4, p.z, 16, 1.6, 0.9);
        rings.spawn(p.x, p.y + 0.4, p.z, 0, 1, 0, 1.6, 0.4, { color: palette.cream });
        hud.showToast(t('toastDefeated', { species: t(species[c.stats.speciesId].nameKey), amount: given, item: t(itemDefinitions[species[c.stats.speciesId].drop.itemId].nameKey) }));
        if(completed)hud.showToast(t('huntDone'));
        this.host.sound(c.stats.speciesId==='pedrisco'?'rock-defeat':'creature-defeat', { at: p });
        this.drop(c);
        continue;
      }
      c.knock(ax, az, result === 'stunned' ? 2.5 : 5);
      this.host.sound(c.stats.speciesId==='pedrisco'?'rock-hurt':'creature-hurt', { at: p });
      // A Saltador that is still on its feet fights back (aggression.ts); the timid run.
      if (result === 'hurt' && c.provoke()) {
        if (!state.hasFlag('flag-hint-angry')) {
          state.setFlag('flag-hint-angry');
          hud.showToast(t('toastAngryHint'), 'warning');
        }
        continue;
      }
      if (result === 'stunned') {
        c.stun();
        if (!state.hasFlag('flag-hint-stun')) {
          state.setFlag('flag-hint-stun');
          hud.showToast(t('toastStunHint'));
        }
      } else c.scare(4);
    }
    return hits;
  }

  /** Both a calm offer and a stun use the species' normal bait. */
  capture(): void {
    const c = this.captureCreature;
    if (!c || (c.mode !== 'stunned' && !c.acceptsOffer)) return;
    const { hud } = this.host;
    const bait = species[c.stats.speciesId].bait;
    if (!this.host.spendItems(bait.itemId, bait.quantity)) {
      hud.showToast(t('toastNeedBait', { quantity: bait.quantity, item: t(itemDefinitions[bait.itemId].nameKey) }), 'warning');
      return;
    }
    c.welcome();
    c.mode = 'follow';
    c.stats.stunned = false;
    c.stats.hp = c.stats.maxHp;
    c.name = this.pickName();
    recordFeat(this.host.state, feats.friend, 5);
    const p = c.position;
    this.host.dust.burst(p.x, p.y + 0.3, p.z, 20, 1.4, 0.6);
    this.host.rings.spawn(p.x, p.y + 0.2, p.z, 0, 1, 0, 1.8, 0.45, { color: palette.mustard });
    hud.showToast(t('toastCaptured', { name: c.name }));
    this.host.sound('creature-capture', { at: p });
    this.captureCreature = null;
  }

  private pickName(): string {
    const names = t('companionNames').split(',');
    const taken = new Set(this.creatures.map((c) => c.name));
    const free = names.filter((n) => !taken.has(n));
    const pool = free.length > 0 ? free : names;
    return pool[Math.floor(this.random() * pool.length)] ?? names[0] ?? '?';
  }

  private reaction=-1;
  private readonly touching=new Set<Creature>();
  private checkContact(c:Creature,attacking:boolean){
    const p=this.host.player.position,b=c.position;
    const {radius,height}=astronautConfig;
    // The creature's sphere meets either the boots or helmet. Allow a small
    // skin because both controllers have already separated solid bodies.
    const offset=b.y+.4-p.y;
    const dy=Math.min(Math.abs(offset-radius),Math.abs(offset-height+radius));
    const gap=Math.hypot(p.x-b.x,dy,p.z-b.z)-radius-c.collider.radius;
    if(gap>.24 || c.mode!=='wild' || c.emerge>0){
      this.touching.delete(c);
      return false;
    }
    if(gap>.045 || this.touching.has(c))return false;
    this.touching.add(c);
    return !attacking;
  }
  fixedUpdate(dt: number, running: boolean, forwardX: number, forwardZ: number): void {
    if(this.reaction>=0){
      this.reaction-=dt;
      if(this.reaction<0){
        this.host.startled();
        this.host.hud.showTransmission(t('mySuit'),t('frightLine'),3300);
        this.host.celebrate({stamp:t('newSpeciesStamp'),name:t('speciesSaltador'),description:t('speciesSaltadorDescription'),hints:[t('firstSightingHint')]});
        if(this.host.state.hasFlag('flag-ines-rescued'))this.host.hud.showTransmission(t('sallyName'),t('answerFright'));
      }
    }
    const player = this.host.player;
    const p = player.position;
    moveSphereCollider(this.playerCollider, p.x, p.y + 0.6, p.z);
    const fromCenter = Math.hypot(p.x, p.z);
    const night = this.host.isNight();
    const wild = this.creatures.filter((c) => c.mode === 'wild' || c.mode === 'stunned').length;
    this.quietSeconds = Math.max(0, this.quietSeconds - dt);
    // Let the player work the prisms without new encounters taking over E.
    if(this.host.state.hasFlag(receiver.id)&&!this.host.state.hasFlag(core.id)&&Math.hypot(p.x-core.x,p.z-core.z)<24){
      this.quietSeconds=Math.max(this.quietSeconds,6);
    }
    const postgame=this.host.state.hasFlag('archive-tree');
    const order = !postgame && this.quietSeconds > 0 ? null : tickEncounters(this.encounters, dt, fromCenter, wild, this.host.isNight(), this.host.passOpen(), this.random, this.host.firstSightingReady(),postgame);
    if (order) this.spawnWild(order.count, order.first, forwardX, forwardZ);

    const base = worldData.base;
    let best: Creature | null = null;
    let bestD = Infinity;
    let scrape:Creature|undefined;
    for (const c of [...this.creatures]) {
      const hopsBefore = c.hops;
      const preparing=c.windingUp;
      c.fixedUpdate(dt, p.x, p.z, running, night);
      if(!preparing&&c.windingUp)this.host.sound('lunge-warn',{at:c.position});
      if(this.checkContact(c,c.canHit) && !scrape)scrape=c;
      if (c.canHit) {
        const lp = c.position;
        const dx = p.x - lp.x;
        const dz = p.z - lp.z;
        const flat = Math.hypot(dx, dz);
        // Coming down next to (or on) you counts too: it may land on your shoulders.
        const reach = aggressionConfig.reach + (c.lungeEnded ? 0.45 : 0);
        if (flat < reach && Math.abs(lp.y - p.y) < 1.6) {
          c.landedHit();
          const hit = this.host.creatureHit(flat > 0.01 ? dx / flat : -forwardX, flat > 0.01 ? dz / flat : -forwardZ,'lunge');
          if (hit) {
            this.host.dust.burst(p.x, p.y + 0.6, p.z, 14, 1.4, 0.6);
            this.host.sound('push-hit', { at: lp });
          }
        } else if (c.lungeEnded) c.lungeMissed();
      }
      // Now and then a hop comes with a chirp (sound only: never the gameplay random).
      if (!c.lunging && c.hops !== hopsBefore && Math.random() < 0.3) this.host.sound(c.stats.speciesId==='pedrisco'?'rock-chirp':'creature-chirp', { at: c.position });
      if (c.digging && this.random() < dt * 9) {
        const cp = c.position;
        this.host.dust.burst(cp.x + (this.random() - 0.5) * 0.6, cp.y, cp.z + (this.random() - 0.5) * 0.6, 6, 1.3, 0.7);
      }
      const cp = c.position;
      const d = Math.hypot(cp.x - p.x, cp.z - p.z);
      if ((c.mode === 'wild' || c.mode === 'stunned') && d > encounterConfig.despawnDistance) {
        this.drop(c);
        continue;
      }
      // Wake-up guests in the crater dig back down when their visit is over (and nobody is next to them).
      if (c.visitTimer > 0 && c.mode === 'wild') {
        c.visitTimer -= dt;
        if (c.visitTimer <= 0) {
          if (d > 10) {
            this.host.dust.burst(cp.x, cp.y + 0.2, cp.z, 14, 1.2, 0.6);
            this.drop(c);
            continue;
          }
          c.visitTimer = 5;
        }
      }
      if (c.mode === 'follow') {
        // Never lose a companion: catch up if it fell far behind.
        if (d > 40) {
          c.controller.teleport(p.x - forwardX * 3, p.z - forwardZ * 3);
        }
        // Diggers settle at the base; carriers stay with you.
        if (c.role !== 'carrier' && Math.hypot(cp.x - base.x, cp.z - base.z) < 12) {
          c.mode = 'resident';
          c.home = { x: base.x + (this.random() - 0.5) * 6, z: base.z + (this.random() - 0.5) * 6 };
          this.host.hud.showToast(t('toastCompanionHome', { name: c.name }));
        }
      }
      const canOffer = c.acceptsOffer && d >= 2.5 && d <= 4.5 && !running;
      if ((canOffer || (c.mode === 'stunned' && d <= 2.6)) && Math.abs(cp.y - p.y) <= 2.2 && d < bestD) {
        bestD = d;
        best = c;
      }
    }
    // Resolve grazes last so a simultaneous lunge always takes priority.
    if(scrape){
      const dx=p.x-scrape.position.x,dz=p.z-scrape.position.z;
      const overlap=Math.hypot(dx,dz)<.01;
      if(this.host.creatureHit(overlap?-forwardX:dx,overlap?-forwardZ:dz,'contact')){
        this.host.dust.burst(p.x,p.y+.42,p.z,6,.68,.23);
      }
    }
    this.captureCreature = best;
    const target = this.captureTarget;
    if (this.captureCreature) {
      target.range = this.captureCreature.acceptsOffer ? 4.5 : 2.6;
      const cp = this.captureCreature.position;
      target.x = cp.x;
      target.y = cp.y;
      target.z = cp.z;
    } else target.y = -1000;
  }

  /** Per frame: poses and the floating name/HP tags. */
  render(alpha: number, dt: number, elapsed: number, viewWidth: number, viewHeight: number): void {
    const camera = this.host.camera;
    const p = this.host.player.position;
    for (const c of this.creatures) {
      c.render(alpha, dt, elapsed);
      const tag = this.tags.get(c);
      if (!tag) continue;
      const cp = c.model.root.position;
      const d = Math.hypot(cp.x - p.x, cp.z - p.z);
      const companion = c.mode === 'follow' || c.mode === 'resident';
      const show = d < (companion ? 10 : 22) && c.emerge <= 0;
      this.tmp.set(cp.x, cp.y + 1.25, cp.z).project(camera);
      const onScreen = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.1 && Math.abs(this.tmp.y) < 1.1;
      if (!show || !onScreen) {
        tag.root.style.display = 'none';
        continue;
      }
      tag.root.style.display = '';
      // Smaller with distance so a far group does not turn into a wall of tags.
      const scale = Math.min(1, Math.max(0.55, 1.15 - d / 28));
      tag.root.style.transform = `translate(${((this.tmp.x + 1) / 2) * viewWidth}px, ${((1 - this.tmp.y) / 2) * viewHeight}px) translate(-50%, -100%) scale(${scale.toFixed(2)})`;
      const s = c.stats;
      const title = companion
        ? c.name
        : `${t(species[s.speciesId].nameKey)}${s.rare ? ` · ${t('creatureRare')}` : ''}`;
      if (tag.name.textContent !== title) tag.name.textContent = title;
      tag.root.classList.toggle('is-companion', companion);
      tag.root.classList.toggle('is-rare', s.rare);
      tag.bar.style.width = `${Math.round((s.hp / s.maxHp) * 100)}%`;
      const status = c.mode === 'stunned' ? t('creatureStunned') : c.acceptsOffer ? t('creatureTrust') : companion ? t(roleLabels[c.role]) : '';
      if (tag.status.textContent !== status) tag.status.textContent = status;
    }
  }

  // ------------------------------------------------------------------ save

  snapshot(): CreaturesSave {
    return {
      firstDone: this.encounters.firstDone,
      companions: this.creatures
        .filter((c) => c.mode === 'follow' || c.mode === 'resident')
        .map((c) => ({ speciesId: c.stats.speciesId, rare: c.stats.rare, name: c.name, mode: c.mode as 'follow' | 'resident', role: c.role, x: c.position.x, z: c.position.z })),
    };
  }

  restore(raw: unknown): void {
    for (const c of [...this.creatures]) this.drop(c);
    this.quietSeconds = 0;
    this.encounters = newEncounterState();
    if (typeof raw !== 'object' || raw === null) return;
    const r = raw as { firstDone?: unknown; companions?: unknown };
    this.encounters.firstDone = r.firstDone === true;
    if (!Array.isArray(r.companions)) return;
    const base = worldData.base;
    const p = this.host.player.position;
    for (const item of r.companions.slice(0, 20)) {
      if (typeof item !== 'object' || item === null) continue;
      const s = item as Partial<CompanionSave>;
      if (!isSpeciesId(s.speciesId)) continue;
      const speciesId = s.speciesId;
      const rare = s.rare === true;
      const maxHp = maxHpFor(species[speciesId], rare);
      const role: CompanionRole = isRole(s.role) && (speciesId==='saltador'||s.role==='carrier') ? s.role : 'digger';
      const resident = s.mode !== 'follow' && role !== 'carrier';
      // Residents back at the base; followers next to the player.
      const x = resident ? base.x + (this.random() - 0.5) * 6 : p.x + (this.random() - 0.5) * 3;
      const z = resident ? base.z + (this.random() - 0.5) * 6 : p.z + (this.random() - 0.5) * 3;
      const c = this.add(new Creature({ speciesId, rare, maxHp, hp: maxHp, stunned: false }, x, z, this.world(), this.random));
      c.mode = resident ? 'resident' : 'follow';
      c.role = role;
      c.home = { x, z };
      c.name = typeof s.name === 'string' && s.name.length > 0 ? s.name.slice(0, 16) : this.pickName();
    }
  }

  /** Creatures brought home (following or living at the base). */
  companions(): Creature[] {
    return this.creatures.filter((c) => c.mode === 'follow' || c.mode === 'resident');
  }

  /** New game: everything goes. */
  reset(): void {
    this.restore(null);
  }
}
