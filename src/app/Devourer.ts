import { type PerspectiveCamera, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { Footfalls } from '../audio/Footfalls.ts';
import type { InputManager } from '../input/InputManager.ts';
import { DamageResponse, impactTiming } from '../player/DamageResponse.ts';
import { astronautConfig } from '../player/PlayerConfig.ts';
import { type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { watcher } from '../progression/archive.ts';
import { cracks, Duel, duelConfig, type DuelEvent, ease, type Move, type P3, type Sight, type Shot, type Slab } from '../progression/duel.ts';
import type { CameraRig } from '../rendering/CameraRig.ts';
import { DuelArena, endBeats, fallBeats } from '../world/DuelArena.ts';
import type { Struck } from '../world/LanceFx.ts';
import { type StringKey, t } from '../ui/strings.ts';
import { NestAmbush } from './NestAmbush.ts';
import { LeaveGuard } from '../ui/LeaveGuard.ts';
import type { GameServices } from './services.ts';
import { readMoveInput } from './systems/moveInput.ts';

/** What to do about each thing it does; shown the first times only. */
const tips: Partial<Record<Move, StringKey>> = { slam: 'duelSlam', chain: 'duelChain', wave: 'duelWave', sweep: 'duelSweep', stuck: 'duelCrack', drop: 'duelDrop', pulse: 'duelPulse', sling: 'duelSling', bare: 'duelHeart', call: 'duelGiant' };
const shotEvery = 0.23, floorOf = -30;
/** The camera looks over the shoulder of the hand that holds the Lance, so the shot is seen leaving the hand and the sight is never on the helmet. */
const raise = 0.75, aside = -1.3;

/**
 * The fight with the Echo Eater on screen: keys, camera, sounds and signs over
 * the rules in progression/duel.ts. It is a memory shown by the Keeper, with
 * the suit still tied to the root: losing costs the act, never the cargo.
 */
export class Devourer {
  private view?: DuelArena;
  private duel = new Duel();
  private ambush?: NestAmbush;
  private ambushed = false;
  private warned = false;
  private rig?: CameraRig;
  private readonly damage = new DamageResponse();
  private readonly feet = new Footfalls();
  private readonly columns: Slab[] = [];
  private onFloor = true;
  private readonly runner = new PlayerController(
    { ...astronautConfig, ...duelConfig.player, spawn: { x: 0, z: 6, facing: Math.PI } },
    { heightAt: () => (this.onFloor ? 0 : floorOf), obstacles: [], columns: this.columns, boundsRadius: duelConfig.floorRadius },
  );
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpHeld: false, jumpPressed: false };
  private readonly look = { x: 0, y: 0 };
  private readonly last = new Map<string, P3>();
  private time = 0;
  private end = 0;
  private wait = 0;
  private still = 0;
  private charge = 1;
  private lifted?: { from: P3; slab: Slab };
  private readonly seen = new Map<Move, number>();
  private note = { text: '', left: 0 };
  private conductor?: AudioEngine;
  private readonly bar = document.createElement('div');
  private readonly tip = document.createElement('div');
  private readonly sight = document.createElement('div');
  private readonly mark = document.createElement('div');
  private readonly tick = document.createElement('div');
  private readonly heat = document.createElement('div');
  private taps = 0;
  private readonly guard = new LeaveGuard();
  private readonly you = document.createElement('div');
  private gathering = false;
  private shown = 0;
  private readonly veil = document.createElement('div');
  private barKey = '';

  constructor(container: HTMLElement) {
    this.bar.className = 'duel-bar';
    this.tip.className = 'hollow-line';
    this.sight.className = 'duel-sight';
    this.mark.className = 'duel-mark';
    this.veil.className = 'duel-veil';
    this.tick.className = 'duel-tick';
    this.heat.className = 'duel-heat';
    this.heat.innerHTML = '<span></span><i><u></u></i>';
    this.you.className = 'duel-you';
    container.append(this.you, this.veil, this.bar, this.tip, this.mark, this.sight, this.tick, this.heat);
    this.hideSigns();
  }

  get active(): boolean {
    return !!this.view;
  }

  get scene() {
    return this.view?.scene;
  }

  start(): void {
    this.view = new DuelArena();
    this.view.suit.seedSuit.bindDamage(this.damage);
    this.ambush = new NestAmbush(this.view.scene);
    this.duel = new Duel();
    this.duel.begin(Number(new URLSearchParams(window.location.search).get('ato')));
    this.rig = undefined;
    this.ambushed = this.warned = false;
    this.time = this.end = this.wait = this.still = 0;
    this.seen.clear();
    this.taps = 0;
    this.note.left = 0;
    this.barKey = '';
    this.place();
  }

  /** Puts the player where the act begins. */
  private place(): void {
    const d = this.duel, r = this.runner;
    this.damage.reset();
    this.ambush?.clear();
    this.lifted = undefined;
    this.charge = 1;
    this.setFloor(d.act === 'armor' || d.act === 'fall');
    if (this.onFloor) r.teleport(0, 6);
    else {
      const s = d.refuge(r.position.x, r.position.z);
      this.stand(s);
    }
    r.grounded = true;
    r.facing = r.previousFacing = Math.atan2(d.boss.x - r.position.x, d.boss.z - r.position.z);
    this.rig?.placeBehind(r.facing);
  }

  private stand(s: Slab): void {
    this.runner.teleport(s.x, s.z);
    this.runner.position.y = this.runner.previousPosition.y = s.top;
  }

  private setFloor(floor: boolean): void {
    this.onFloor = floor;
    this.columns.length = 0;
    if (!floor) this.columns.push(...this.duel.slabs);
    this.runner.setBoundsRadius(floor ? duelConfig.floorRadius : 15.5);
    if (this.rig) this.rig.orbitLimit = floor ? 13 : Infinity;
  }

  frame(dt: number, input: InputManager, cam: PerspectiveCamera, host: GameServices, audio: AudioEngine, worldRig: CameraRig): void {
    const v = this.view!, d = this.duel, r = this.runner;
    input.consumeLook(this.look);
    const zoom = input.consumeZoom();
    for (const key of ['journal', 'inventory', 'scan', 'page1', 'page2', 'page3'] as const) input.consumePress(key);
    const press = input.consumePress('tool'), fire = press || input.firing, use = input.consumePress('interact'), leave = input.consumePress('rotate');
    const stage = d.act === 'armor' ? 1 : d.act === 'field' ? 2 : 3;
    this.conductor = audio;
    if (!input.pointerLocked) {
      this.hideSigns();
      audio.hunt('paused', stage, 0);
      return;
    }
    if (input.consumePress('mute')) audio.cycleMode();
    const won = d.act === 'won';
    // With the shield gone the choice is already on screen; anywhere else R has to be meant.
    if (!won && (d.lost ? leave : this.guard.step(dt, leave))) return this.close();
    if (won) {
      const before = this.end;
      this.end += dt;
      this.finale(before, host);
      if (this.end >= endBeats.done || (use && this.end > endBeats.hit)) {
        this.close();
        host.hud.showTransmission('Henrique · C-07', t('quietRoots'), 5400);
        return;
      }
    } else if (d.lost && use) {
      d.retry();
      this.place();
    } else if (d.act === 'fall' && use && d.clock > 0.8) d.skipFall();
    if (!this.rig) {
      this.rig = worldRig.arenaCamera(13, () => (this.onFloor ? 0.1 : floorOf));
      this.rig.placeBehind(r.facing);
    }
    this.time += dt;
    this.wait -= dt;
    this.note.left -= dt;
    this.damage.advance(dt);
    audio.hunt(won ? (this.end < endBeats.hit ? 'fighting' : 'won') : d.lost ? 'lost' : d.act === 'fall' && d.clock < fallBeats.burst ? 'waiting' : 'fighting', stage, 3.6 - 0.4 * stage);

    // --- the player
    const scene = d.act === 'fall';
    this.ride();
    if (scene) this.beLifted();
    else if (!d.lost) this.move(dt, input, host);
    const p = { x: r.position.x, y: r.position.y, z: r.position.z, grounded: r.grounded };
    const harm = (dx: number, dz: number, strength: number): void => {
      const hit = this.damage.receive(dx, dz, strength, () => d.hurt());
      if (!hit) return;
      r.knockback(hit.x, hit.z, (this.onFloor ? 5.5 : 2.2) * strength, this.onFloor ? 0.65 : 1.6);
      this.rig?.addTrauma(hit.shake);
      host.freeze(impactTiming.freeze);
      host.sound('shield-hit');
    };

    // --- the beast
    const act = d.act;
    d.held = !!this.ambush?.active;
    let events = d.update(dt, p, harm);
    const gathers = (d.swell ?? 0) > 0;
    if (gathers && !this.gathering) host.sound('coil-on');
    this.gathering = gathers;
    if (this.ambush?.active && this.ambush.step(dt, p, press, host, harm)) v.suit.playPush();
    if (d.lost) this.ambush?.clear();
    const sight = this.aim(cam);
    if (fire && !scene && !won && !d.lost && this.wait <= 0) this.shoot(sight, p, host);
    events = events.concat(d.flush());
    for (const e of events) this.react(e, p, host);
    if (act === 'fall' && d.act === 'field') {
      const s = this.lifted?.slab ?? d.refuge(p.x, p.z);
      this.setFloor(false);
      this.stand(s);
      this.lifted = undefined;
      r.grounded = true;
      r.facing = r.previousFacing = Math.atan2(-s.x, -s.z);
      this.rig.placeBehind(r.facing);
      this.rig.pitch = 0.16;
      this.rig.snapFocus();
    }

    // --- the picture
    const facing = Math.atan2(d.boss.x - r.position.x, d.boss.z - r.position.z);
    if (Math.hypot(r.velocity.x, r.velocity.z) < 0.15 || this.wait > 0) r.facing = facing;
    v.suit.update(r, 1, dt);
    if (won && this.end > endBeats.hit) v.suit.victoryPose(this.end - endBeats.hit, true);
    v.draw(d, dt, this.time, p, this.end);
    if (won) this.giveHeart(p);
    if (scene) this.fallShot(cam, p, dt, host);
    else this.follow(dt, zoom, p);
    cam.updateMatrixWorld();
    this.signs(cam, p, this.aim(cam));
  }

  // ------------------------------------------------------------------ player

  /** Slabs move: whoever stands on one goes with it. */
  private ride(): void {
    const p = this.runner.position;
    for (const s of this.columns) {
      const was = this.last.get(s.id);
      if (was && !s.gone && was.y > -20 && this.runner.grounded && Math.hypot(p.x - was.x, p.z - was.z) < s.radius + 0.3 && Math.abs(p.y - was.y) < 0.1) {
        p.x += s.x - was.x;
        p.y += s.top - was.y;
        p.z += s.z - was.z;
      }
      this.last.set(s.id, { x: s.x, y: s.top, z: s.z });
    }
  }

  private move(dt: number, input: InputManager, host: GameServices): void {
    const r = this.runner, rig = this.rig!, d = this.duel;
    readMoveInput(input, rig.forwardX, rig.forwardZ, { locked: false, reading: false, driving: false }, this.intent);
    this.intent.blockSlide = true;
    // Always running here: nothing in this fight is walked.
    this.intent.run = true;
    if (this.intent.jumpPressed && !r.canGroundJump && this.charge > 0) {
      this.charge--;
      this.intent.jumpPressed = false;
      r.velocity.y = Math.max(0, r.velocity.y);
      r.pulseJump(5.4, 0.2, this.intent.moveX * 3, this.intent.moveZ * 3, 10.5);
      this.view!.suit.playPulse();
      host.sound('pulse-jump');
    }
    const steps = Math.max(1, Math.ceil(dt * 60));
    for (let i = 0; i < steps; i++) {
      const grounded = r.grounded;
      r.fixedUpdate(dt / steps, this.intent);
      this.feet.after(r, grounded, dt / steps, 'vault-step', host.sound);
      this.intent.jumpPressed = this.intent.slidePressed = false;
    }
    if (r.grounded) this.charge = 1;
    // Its body is in the way while it is down.
    const dx = r.position.x - d.boss.x, dz = r.position.z - d.boss.z, near = Math.hypot(dx, dz), body = 2.9;
    if (near < body && r.position.y < d.boss.y + 1.6 && d.boss.y < 3) {
      const k = body / Math.max(0.01, near);
      r.position.x = d.boss.x + dx * k;
      r.position.z = d.boss.z + dz * k;
    }
    if (!this.onFloor && r.position.y < -7) this.fell(host);
  }

  /** Off the edge: the root pulls the suit back up. */
  private fell(host: GameServices): void {
    const d = this.duel, s = d.refuge(this.runner.position.x, this.runner.position.z);
    if (d.act !== 'won') d.hurt();
    host.sound('suit-leak');
    this.rig?.addTrauma(0.3);
    this.stand(s);
    this.runner.grounded = true;
    this.charge = 1;
    this.say('duelFell', 2.6);
  }

  /** The floor goes up in pieces, and the player with one of them. */
  private beLifted(): void {
    const d = this.duel, r = this.runner, since = d.clock - fallBeats.burst;
    r.velocity.x = r.velocity.y = r.velocity.z = 0;
    if (since < 0) {
      r.facing = Math.atan2(d.boss.x - r.position.x, d.boss.z - r.position.z);
      return;
    }
    this.lifted ??= { from: { ...r.position }, slab: d.refuge(r.position.x, r.position.z) };
    const { from, slab } = this.lifted, k = ease(since / 1.5);
    r.position.x = from.x + (slab.x - from.x) * k;
    r.position.z = from.z + (slab.z - from.z) * k;
    r.position.y = slab.top * ease(since / 1.9) + 1.5 * Math.sin(Math.min(1, since / 1.5) * Math.PI);
    r.grounded = since > 1.5;
    r.facing = r.previousFacing = Math.atan2(-r.position.x, -r.position.z);
    Object.assign(r.previousPosition, r.position);
  }

  // -------------------------------------------------------------------- lance

  private aim(cam: PerspectiveCamera): Sight {
    const f = cam.getWorldDirection(new Vector3());
    return { from: cam.position, dir: f };
  }

  /** Where the sight ends: on the field, the shell, a rock, the ground, the walls — or nowhere. */
  private strike(sight: Sight, p: P3): { at: P3; normal: P3; kind: Struck } {
    const { from: o, dir: v } = sight, d = this.duel;
    let far = 70, kind: Struck = 'air', normal: P3 = { x: -v.x, y: -v.y, z: -v.z };
    // Nothing between the camera and the player counts.
    const near = Math.max(0, (p.x - o.x) * v.x + (p.y + 1 - o.y) * v.y + (p.z - o.z) * v.z);
    const ball = (c: P3, r: number, what: Struck): void => {
      const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, along = x * v.x + y * v.y + z * v.z, miss = x * x + y * y + z * z - along * along;
      if (along < near || miss > r * r) return;
      const t = Math.max(near, along - Math.sqrt(r * r - miss));
      if (t >= far) return;
      far = t;
      kind = what;
      normal = { x: (o.x + v.x * t - c.x) / r, y: (o.y + v.y * t - c.y) / r, z: (o.z + v.z * t - c.z) / r };
    };
    const disc = (y: number, x: number, z: number, r: number): void => {
      const t = (y - o.y) / v.y;
      if (!(t > near && t < far) || Math.hypot(o.x + v.x * t - x, o.z + v.z * t - z) > r) return;
      far = t;
      kind = 'stone';
      normal = { x: 0, y: 1, z: 0 };
    };
    ball(d.boss, d.warded || d.act === 'giant' ? 4.5 : 2.55, d.warded || d.act === 'giant' ? 'ward' : 'shell');
    if (d.rock) ball(d.rock, 1.5, 'rock');
    if (this.onFloor) {
      disc(0, 0, 0, 10.8);
      // The walls of the nest: a tall drum.
      const a = v.x * v.x + v.z * v.z, b = o.x * v.x + o.z * v.z, c = o.x * o.x + o.z * o.z - 17.5 * 17.5, t = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / Math.max(1e-6, a);
      if (t < far && t > near) {
        far = t;
        kind = 'stone';
        normal = { x: -(o.x + v.x * t) / 17.5, y: 0, z: -(o.z + v.z * t) / 17.5 };
      }
    } else for (const q of d.slabs) if (!q.gone) disc(q.top, q.x, q.z, q.radius);
    const giant = this.view!.giantAt;
    if (giant && v.y > -0.1) ball(giant.at, giant.radius, 'rock');
    return { at: { x: o.x + v.x * far, y: o.y + v.y * far, z: o.z + v.z * far }, normal, kind };
  }

  private shoot(sight: Sight, p: P3, host: GameServices): void {
    const d = this.duel, v = this.view!, rock = d.rock ? { x: d.rock.x, y: d.rock.y, z: d.rock.z } : null, target = d.target(), first = d.hits, wasArmor = d.act === 'armor';
    const met = this.strike(sight, p), shot: Shot = d.shoot(sight, p);
    const crit = shot === 'crack' || shot === 'heart' || shot === 'giant' || shot === 'perfect', good = crit || shot === 'parry' || shot === 'shove';
    const kind: Struck = shot === 'perfect' ? 'perfect' : good ? 'good' : met.kind;
    const at = (shot === 'parry' || shot === 'perfect') && rock ? rock : (shot === 'crack' || shot === 'heart') && target ? target : met.at;
    this.wait = shotEvery;
    v.suit.playPush();
    host.sound('lance-shot');
    // Out of the raised hand, not of wherever the arm still is this frame.
    const rig = this.rig!, hand = { x: p.x - rig.forwardZ * -0.42 + rig.forwardX * 0.75, y: p.y + 1.22, z: p.z + rig.forwardX * -0.42 + rig.forwardZ * 0.75 };
    v.fire(hand, at, met.normal, kind);
    this.rig?.punchFov(good ? -4 : -0.7);
    this.rig?.addTrauma(good ? 0.28 : 0.07);
    if (!good) {
      if (kind === 'shell' || kind === 'ward' || kind === 'rock') {
        v.tap(at, kind);
        host.sound(kind === 'ward' ? 'lance-ward' : 'lance-shell');
        v.chips(at, kind === 'ward' ? 4 : 8, kind === 'rock' ? 7 : 4.5, kind === 'ward' ? 0x9fefff : 0xffa04a);
        this.hitMark(false);
        if (kind === 'ward' && d.act === 'field' && (this.taps += 1) < 14) this.say('duelWard', 1.6);
      } else if (kind === 'stone') {
        host.sound('lance-stone');
        v.chips(at, 5, 3, 0xb9a8d8);
      }
      return;
    }
    this.hitMark(true);
    if (shot === 'shove') {
      host.sound('lance-ward');
      v.chips(at, 12, 8, 0x9ffff0);
      return;
    }
    host.freeze(crit ? 0.08 : 0.05);
    if (shot === 'parry' || shot === 'perfect') {
      host.sound(shot === 'perfect' ? 'lance-crit' : 'push-hit');
      v.chips(at, shot === 'perfect' ? 30 : 18, shot === 'perfect' ? 10 : 7, shot === 'perfect' ? 0xffdf8a : 0x9ffff0);
      if (shot === 'perfect') this.say('duelPerfect', 1.6);
      return;
    }
    host.sound('lance-crit');
    host.sound('vault-break');
    v.hit();
    v.chips(at, 40, 10, shot === 'heart' ? 0x7dffc8 : 0x8dfff0);
    this.rig?.addTrauma(0.35);
    if (shot === 'giant') {
      host.state.setFlag(watcher.id);
      return;
    }
    // Once, after the first crack: it calls for help.
    if (wasArmor && first === 0 && !this.ambushed) {
      this.ambushed = true;
      this.ambush?.start(2, p, host);
      this.say('repelPack', 3.2);
    }
  }

  /** The sight answers every shot that landed. */
  private hitMark(crit: boolean): void {
    this.tick.className = crit ? 'duel-tick crit' : 'duel-tick';
    this.tick.animate([{ opacity: 1, transform: `translate(-50%,-50%) scale(${crit ? 1.9 : 1.35})` }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }], { duration: crit ? 380 : 170, easing: 'ease-out' });
  }

  // ------------------------------------------------------------------- events

  private react(e: DuelEvent, p: P3, host: GameServices): void {
    const v = this.view!, d = this.duel, rig = this.rig!, b = d.boss;
    switch (e) {
      case 'lock': return host.sound('vault-lock');
      case 'slam':
        host.sound('boss-slam');
        rig.addTrauma(Math.max(0.16, 0.42 - 0.03 * Math.hypot(p.x - d.aim.x, p.z - d.aim.z)));
        return v.chips({ x: d.aim.x, y: 0.2, z: d.aim.z }, 22, 6, 0xffa04a);
      case 'wave': case 'pulse':
        host.sound('seismicBeat');
        host.sound('boss-slam');
        rig.addTrauma(0.3);
        return v.chips({ x: e === 'wave' ? b.x : 0, y: 0.4, z: e === 'wave' ? b.z : 0 }, 26, 7, e === 'wave' ? 0xffa04a : 0x8fdcff);
      case 'sweep': return host.sound('coil-on');
      case 'stuck': return host.sound('rock-crack');
      case 'mark': return host.sound('rock-crack');
      case 'drop':
        host.sound('meteor-rumble');
        rig.addTrauma(0.12);
        return;
      case 'downfall':
        host.sound('boss-slam');
        host.sound('deafArrival');
        rig.addTrauma(0.7);
        v.chips(d.local(cracks[2]!), 60, 11, 0x8dfff0);
        return;
      case 'overheat':
        host.sound('vault-break');
        rig.addTrauma(0.3);
        v.chips(b, 26, 8, d.act === 'armor' ? 0xff8a3a : 0x9fefff);
        this.say(d.act === 'armor' ? 'duelCracked' : 'duelDropped', 2.4);
        return;
      case 'windup':
        if (!this.warned) this.speak('Gabriel', 'duelReturn', 5);
        this.warned = true;
        return host.sound('coil-on');
      case 'throw': return host.sound('meteor-incoming');
      case 'volley':
        host.sound('push-hit');
        rig.addTrauma(0.14);
        return v.chips(b, 12, 6, 0xffb45a);
      case 'broken':
        host.sound('vault-break');
        rig.addTrauma(0.45);
        return v.chips(b, 50, 11, 0xffb45a);
      case 'giant':
        host.sound('deafArrival');
        this.speak(t('keeperName'), 'duelKeeper', 5);
        rig.addTrauma(0.4);
        return;
      case 'giant-near': return host.sound('lunge-warn');
      case 'giant-stall':
        host.sound('vault-lock');
        host.sound('lance-crit');
        rig.addTrauma(0.5);
        host.freeze(0.1);
        return this.say('duelStall', 4.5);
      case 'giant-slip':
        host.sound('lunge-warn');
        return this.say('duelSlip', 2);
      case 'giant-back':
        host.sound('meteor-incoming');
        rig.addTrauma(0.6);
        return this.say('duelSentBack', 1.5);
      case 'field-on':
        this.last.clear();
        return;
      default:
    }
  }

  // ------------------------------------------------------------------- camera

  /** Free look; left alone it drifts to keep the beast (or what is coming) in the picture. */
  private follow(dt: number, zoom: number, p: P3): void {
    const rig = this.rig!, d = this.duel, look = this.look;
    this.still = Math.abs(look.x) + Math.abs(look.y) > 0.5 ? 0 : this.still + dt;
    if (d.act === 'won') this.still = 1;
    const eye = { x: p.x - rig.forwardZ * aside, y: p.y + raise + 1.5, z: p.z + rig.forwardX * aside };
    const giant = d.act === 'giant' ? this.view!.giantAt : null;
    const to = giant ? giant.at : d.rock?.stage === 'in' && d.rock.t > 0.15 ? d.rock : d.target() ?? { x: d.boss.x, y: d.boss.y - 0.4, z: d.boss.z };
    const gap = Math.hypot(to.x - eye.x, to.z - eye.z), slow = Math.min(1, Math.max(0, (this.still - 0.25) / 0.5));
    if (slow > 0 && gap > 1.5) {
      const k = 1 - Math.exp(-dt * 3.4 * slow), yaw = Math.atan2(eye.x - to.x, eye.z - to.z) - rig.yaw;
      rig.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * k;
      rig.pitch += (Math.max(-0.4, Math.min(0.5, -Math.atan2(to.y - eye.y, gap))) - rig.pitch) * k;
    }
    rig.update(dt, look.x, look.y, zoom, { x: eye.x, y: p.y + raise, z: eye.z });
  }

  /** The downfall, in three shots: it lies there; the floor goes; the sky opens over everything. */
  private fallShot(cam: PerspectiveCamera, p: P3, dt: number, host: GameServices): void {
    const c = this.duel.clock, b = this.view!.beast.position, side = Math.atan2(p.x - this.duel.boss.x, p.z - this.duel.boss.z);
    if (c < fallBeats.burst) {
      const u = ease(c / fallBeats.burst), a = this.duel.boss.yaw + 0.7 - 0.4 * u, r = 8.2 - 2.4 * u;
      cam.position.set(b.x + Math.sin(a) * r, 1.5 + 1.1 * (1 - u), b.z + Math.cos(a) * r);
      const out = Math.hypot(cam.position.x, cam.position.z);
      if (out > 15) {
        cam.position.x *= 15 / out;
        cam.position.z *= 15 / out;
      }
      cam.lookAt(b.x, 1.5 + 0.3 * u, b.z);
    } else {
      const u = ease((c - fallBeats.burst) / (duelConfig.fall - fallBeats.burst)), a = side + 0.5 * (1 - u), r = 13 + 13 * Math.sin(u * Math.PI) + 4.2 * u;
      cam.position.set(Math.sin(a) * r, 2.6 + 7 * Math.sin(u * Math.PI) + 2.2 * u, Math.cos(a) * r);
      cam.lookAt(0, 2 + 5.5 * Math.sin(u * Math.PI), 0);
    }
    this.beats(c, dt, host);
    this.rig!.applyShake(dt);
  }

  private beats(c: number, dt: number, host: GameServices): void {
    const at = (s: number): boolean => c >= s && c - dt < s;
    if (at(1.1)) this.speak('Henrique', 'duelDown', 5.4);
    if (at(fallBeats.stir)) host.sound('seismicBeat');
    if (at(fallBeats.stir + 0.5)) host.sound('seismicBeat');
    if (at(fallBeats.burst)) {
      host.sound('meteor-impact');
      host.sound('boss-slam');
      this.rig!.addTrauma(1);
      this.view!.chips({ x: 0, y: 0.5, z: 0 }, 90, 17, 0xff8a4a);
      this.flash(0.55, '#ffb27a');
    }
    if (at(fallBeats.risen)) host.sound('coil-on');
  }

  // ---------------------------------------------------------------------- end

  private finale(before: number, host: GameServices): void {
    const at = (s: number): boolean => before < s && this.end >= s;
    if (at(endBeats.hit)) {
      host.sound('meteor-impact');
      host.sound('vault-break');
      this.rig!.addTrauma(1);
      this.view!.chips(this.duel.boss, 90, 19, 0xffb45a);
      this.flash(1.1, '#fff6e0');
    }
    if (at(endBeats.heart)) {
      host.sound('gardenSong');
      this.speak(t('keeperName'), 'duelOver', 5);
    }
    if (at(endBeats.taken)) {
      host.sound('bellTwo');
      this.view!.suit.scanPulse();
    }
  }

  /** The heart leaves the wreck and comes down to whoever set it free. */
  private giveHeart(p: P3): void {
    if (this.end < endBeats.hit) return;
    const h = this.view!.heart, b = this.duel.boss, k = ease((this.end - endBeats.heart) / (endBeats.taken - endBeats.heart));
    const n = Math.hypot(b.x - p.x, b.z - p.z) || 1, x = p.x + ((b.x - p.x) / n) * 0.95, z = p.z + ((b.z - p.z) / n) * 0.95;
    h.visible = true;
    h.position.set(b.x + (x - b.x) * k, b.y + (p.y + 1.65 - b.y) * k + 1.7 * Math.sin(k * Math.PI), b.z + (z - b.z) * k);
    h.scale.setScalar(Math.max(0.001, 1.7 - 1.15 * k - Math.max(0, this.end - endBeats.taken) * 1.1));
  }

  // -------------------------------------------------------------------- signs

  private flash(seconds: number, color: string): void {
    this.veil.style.background = color;
    this.veil.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: seconds * 1000, easing: 'ease-out' });
  }

  private say(key: StringKey, seconds: number): void {
    this.note = { text: t(key), left: seconds };
  }

  /** Somebody on the radio: heard, and written where the tips go. */
  private speak(who: string, key: StringKey, seconds: number): void {
    this.conductor?.say('', t(key), 0.1);
    this.note = { text: `${who} — ${t(key)}`, left: seconds };
  }

  private signs(cam: PerspectiveCamera, p: P3, sight: Sight): void {
    const d = this.duel, playing = d.act !== 'fall' && d.act !== 'won', hot = playing && !d.lost && d.lined(sight, p);
    this.sight.hidden = !playing || d.lost;
    this.sight.className = `duel-sight${hot ? ' hot' : ''} ${d.act}${this.wait > shotEvery * 0.45 ? ' kick' : ''}`;
    // The way to the crack, drawn even through the shell.
    const target = playing && !d.lost && !d.held ? (d.rock?.stage === 'in' ? d.rock : d.target()) : null;
    this.mark.hidden = !target;
    if (target) {
      const n = new Vector3(target.x, target.y, target.z).project(cam), w = window.innerWidth, h = window.innerHeight, behind = n.z > 1;
      const x = (behind ? -n.x : n.x) * w * 0.5, y = (behind ? 1 : -n.y) * h * 0.5, out = Math.max(1, Math.abs(x) / (w * 0.44), Math.abs(y) / (h * 0.4));
      this.mark.className = `duel-mark${out > 1 || behind ? ' edge' : ''}${d.rock ? ' rock' : ''}${d.rock || d.facing(target, p) ? '' : ' hidden-side'}`;
      this.mark.style.transform = `translate(-50%,-50%) translate(${(w / 2 + x / out).toFixed(1)}px,${(h / 2 + y / out).toFixed(1)}px) rotate(45deg)`;
    }
    // What the shots are adding up to.
    const label = d.act === 'armor' ? 'duelHeatShell' : d.act === 'field' ? 'duelHeatWard' : d.shoved > 0 ? 'duelHeatPush' : 'duelHeatGiant', heat = d.shoved > 0 ? d.shoved : d.heat;
    this.heat.hidden = !playing || d.lost;
    this.sight.style.setProperty('--heat', `${(heat * 360).toFixed(0)}deg`);
    this.heat.className = `duel-heat ${d.act}${heat > 0.75 ? ' high' : ''}`;
    (this.heat.lastElementChild!.firstElementChild as HTMLElement).style.width = `${(heat * 100).toFixed(1)}%`;
    if (this.heat.firstElementChild!.textContent !== t(label)) this.heat.firstElementChild!.textContent = t(label);
    const goal = d.goal, name = d.act === 'armor' ? 'duelOne' : d.act === 'giant' ? 'duelThree' : 'duelTwo', key = `${d.act}${d.hits}${d.shields}`;
    this.bar.hidden = this.you.hidden = !playing;
    if (key !== this.barKey) {
      this.barKey = key;
      const cells = (n: number, of: number, c: string): string => Array.from({ length: of }, (_, i) => `<i class="${i < n ? c : ''}"></i>`).join('');
      this.bar.innerHTML = `<b>${t('bossName')}</b><span>${t(name)}</span><div class="duel-life">${cells(goal - (d.act === 'fall' ? 0 : d.hits), goal, 'on')}</div>`;
      const hurt = d.shields < this.shown;
      this.shown = d.shields;
      this.you.innerHTML = `<b>${t('duelYou')}</b><div>${cells(d.shields, duelConfig.shields, 'on')}</div><span>${t('retreat')}</span>`;
      this.you.classList.toggle('last', d.shields === 1);
      if (hurt) this.you.animate([{ transform: 'scale(1.35)', filter: 'brightness(2)' }, { transform: 'scale(1)', filter: 'none' }], { duration: 420, easing: 'ease-out' });
    }
    const text = d.lost ? t('retryWave') : d.act !== 'won' && this.guard.question ? this.guard.question : d.act === 'giant' && d.shoved > 0 ? t('duelStall') : this.note.left > 0 ? this.note.text : d.act === 'won' ? '' : d.act === 'fall' ? (d.clock > 0.8 ? t('duelSkip') : '') : this.lesson(p);
    this.tip.hidden = !text;
    this.tip.classList.toggle('quiet', d.act === 'fall' && this.note.left <= 0);
    if (this.tip.textContent !== text) this.tip.textContent = text;
  }

  private lessonOf: { move: Move; clock: number } = { move: 'prowl', clock: 0 };

  /** Each attack is explained the first two times it comes, then trusted. */
  private lesson(p: P3): string {
    const d = this.duel, l = this.lessonOf;
    if (l.move !== d.move || d.clock < l.clock) this.seen.set(d.move, (this.seen.get(d.move) ?? 0) + 1);
    l.move = d.move;
    l.clock = d.clock;
    if (d.act === 'armor' && d.clock < 5 && d.hits === 0 && d.move === 'prowl') return t('duelStart');
    if (d.move === 'stuck') {
      const c = d.target();
      if (c && !d.facing(c, p)) return t('duelAround');
    }
    if (d.move === 'sling' && d.volleys > 0 && d.hits < 2) return t('duelAgain');
    const key = tips[d.move];
    return key && (this.seen.get(d.move) ?? 0) <= 2 ? t(key) : '';
  }

  private hideSigns(): void {
    this.bar.hidden = this.tip.hidden = this.sight.hidden = this.mark.hidden = this.heat.hidden = this.you.hidden = true;
  }

  private close(): void {
    this.guard.reset();
    this.damage.reset();
    this.hideSigns();
    this.conductor?.leaveHunt();
    this.conductor = undefined;
    this.view?.dispose();
    this.view = this.ambush = undefined;
  }

  dispose(): void {
    this.close();
    for (const e of [this.bar, this.tip, this.sight, this.mark, this.veil, this.tick, this.heat, this.you]) e.remove();
  }
}
