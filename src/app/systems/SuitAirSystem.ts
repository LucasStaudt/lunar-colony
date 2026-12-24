import { greenhouseAir, upgradeOf } from '../../colony/upgrades.ts';
import { type Refuge, refuges } from '../../player/refuges.ts';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import { type ItemId, itemDefinitions } from '../../inventory/itemDefinitions.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import { type AirEvent, airFraction, airLevel, blackoutLoss, newSuitAir, refill, restoreAir, setCapacity, type SuitAir, suitAirConfig, tickAir } from '../../player/suitAir.ts';
import {chambers} from '../../progression/chambers.ts';
import { feats } from '../../progression/achievements.ts';
import { flags } from '../../progression/objectives.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import type { HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import { reserve, reserveBonus, tank } from '../../world/ArcaSpur.ts';
import { habitatDoor } from '../../world/structureLayout.ts';
import { worldData } from '../../world/worldData.ts';

/** Pressurised places (refill the suit). */
const BASE_RADIUS = 11;
const ROVER_RADIUS = 3.6;
/** Raw materials a blackout can cost (story items are never lost). */
const LOSABLE: readonly ItemId[] = ['item-scrap', 'item-regolith', 'item-alien-gel', 'item-potato'];
/** Seconds between alarm beeps while critical. */
const ALARM_EVERY = 2.2;

export interface SuitAirHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly player: PlayerController;
  readonly cameraRig: CameraRig;
  /** Inside a pressurised vehicle (the rover). */
  inVehicle(): boolean;
  /** The rover, once it runs: its tanks feed the suit from the outside too. */
  rover(): { x: number; z: number } | null;
  /** Somebody from the base who can go out for the player (null while alone). */
  fetcher(): { line: StringKey; bring(x: number, z: number, facing: number): void } | null;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

/**
 * The suit's air in play (rules in player/suitAir.ts): which places are
 * pressurised, the meter, the warnings and the alarm, and the blackout when
 * it runs out (you wake up in the habitat, missing half your raw materials).
 * Starts counting once you have reached the base and learned it refills you.
 */
export class SuitAirSystem {
  private readonly host: SuitAirHost;
  private air: SuitAir = newSuitAir();
  private alarmTimer = 0;
  private blackoutTimer = 0;
  private wasSafe = true;
  private shownKey = '';

  constructor(host: SuitAirHost) {
    this.host = host;
  }

  /** True during the blackout fade (the player cannot move). */
  get gauge(){return this.active?airFraction(this.air):1;}
  get warning(){return this.active?airLevel(this.air):'ok';}
  get blackingOut(): boolean {
    return this.blackoutTimer > 0;
  }

  /** The meter only matters once the base has been reached. */
  private get active(): boolean {
    return this.host.state.hasFlag(flags.reachedBase);
  }

  restore(saved: unknown): void {
    this.air = restoreAir(saved, this.tankCapacity);
  }

  /** Cado's iron tank: bigger, and full. */
  upgradeTank(): void {
    setCapacity(this.air, this.tankCapacity);
    refill(this.air);
  }

  private get tankCapacity(): number {
    const s = this.host.state;
    const base = s.hasFlag(flags.suitTankUpgraded) ? suitAirConfig.upgradedCapacity : suitAirConfig.capacity;
    return base + (s.hasFlag(iri.id) ? 30 : 0) + (s.hasFlag(chambers[1].id) ? 30 : 0)
      + (s.hasFlag(upgradeOf('building-greenhouse')) ? greenhouseAir : 0)
      + (s.hasFlag(reserve.id) ? reserveBonus : 0);
  }

  snapshot(): { air: number } {
    return { air: Math.round(this.air.air * 10) / 10 };
  }

  /** Fixed step, when the player is free to move. */
  fixedUpdate(dt: number, running: boolean, resting = false): void {
    if (!this.active || this.blackoutTimer > 0) return;
    const p = this.host.player.position;
    if(this.tankCapacity!==this.air.capacity)this.upgradeTank();
    // Only a landing by the valve counts. Passing underneath or flying over it never does.
    if (!this.host.state.hasFlag(reserve.id) && this.host.player.grounded && !this.host.inVehicle()
        && Math.abs(p.y-reserve.top)<.08 && Math.hypot(p.x-tank.x,p.z-tank.z)<2.2
        && this.host.state.setFlag(reserve.id)) {
      this.upgradeTank();
      this.host.sound('air-refill');
      this.host.hud.showToast(t('arcaReserve', {n:reserveBonus}));
    }
    const safe = this.isSafe(p.x, p.z);
    if (safe && !this.wasSafe && airFraction(this.air) < 0.98) this.host.sound('air-refill');
    this.wasSafe = safe;
    const sliding = this.host.player.sliding;
    if (!safe) this.lowest = Math.min(this.lowest, airFraction(this.air));
    for (const event of tickAir(this.air, dt, safe, running || sliding, this.host.state.hasFlag(orbitSites.cargo.id), resting && !sliding)) this.onEvent(event);
    if (safe) this.bottleUsed = false;
    if (airLevel(this.air) === 'critical' && !safe) {
      this.alarmTimer -= dt;
      if (this.alarmTimer <= 0) {
        this.alarmTimer = ALARM_EVERY;
        this.host.sound('air-alarm');
      }
    } else {
      this.alarmTimer = 0;
    }
  }

  /**
   * A creature punctured the suit: lose `seconds` of air at once (warnings
   * and, at zero, the usual blackout). Returns true if anything was lost.
   */
  puncture(seconds: number): boolean {
    const p = this.host.player.position;
    if (!this.active || this.blackoutTimer > 0 || this.isSafe(p.x, p.z)) return false;
    for (const event of tickAir(this.air, seconds, false, false)) this.onEvent(event);
    this.host.sound('suit-leak');
    return true;
  }

  private lowest = 1;
  private bottleUsed = false;

  /** Low on air, outside: the HUD shows the way back. */
  get needsReturn(): boolean {
    return this.active && this.blackoutTimer <= 0 && !this.wasSafe && airLevel(this.air) !== 'ok';
  }

  /** Nearest place that refills the suit: the base, a refuge or the rover. */
  returnPoint(x: number, z: number): { x: number; z: number; nameKey: StringKey } {
    const places: { x: number; z: number; nameKey: StringKey }[] = [{ x: worldData.base.x, z: worldData.base.z, nameKey: 'placeBase' }];
    for (const r of refuges) if (this.open(r)) places.push(r);
    const rover = this.host.rover();
    if (rover) places.push({ ...rover, nameKey: 'placeRover' });
    const far = (p: { x: number; z: number }): number => Math.hypot(x - p.x, z - p.z);
    return places.reduce((best, p) => (far(p) < far(best) ? p : best));
  }

  private open(r: Refuge): boolean {
    return !r.needs || this.host.state.hasFlag(r.needs);
  }

  /** Per frame: blackout timer and the meter (DOM only on change). */
  update(realDelta: number): void {
    if (this.blackoutTimer > 0) this.blackoutTimer = Math.max(0, this.blackoutTimer - realDelta);
    if (!this.active) {
      if (this.shownKey !== 'off') this.host.hud.setAir(null, 'ok', false);
      this.shownKey = 'off';
      return;
    }
    const percent = Math.ceil(airFraction(this.air) * 100);
    const level = airLevel(this.air);
    this.alert(level);
    const key = `${percent}|${level}|${this.wasSafe}`;
    if (key === this.shownKey) return;
    this.shownKey = key;
    // Seconds of walking left (the drain is 1 per second walking).
    this.host.hud.setAir(percent, level, this.wasSafe && percent < 100, Math.max(0, Math.ceil(this.air.air)));
  }

  private shownAlert = '';
  /** The big notice while the air runs low out there: what, how long, and how far the nearest bottle is. */
  private alert(level: ReturnType<typeof airLevel>): void {
    let text = '';
    if (this.needsReturn) {
      const p = this.host.player.position, to = this.returnPoint(p.x, p.z);
      text = t(level === 'critical' ? 'airAlertCritical' : 'airAlertLow', { s: Math.ceil(this.air.air), place: t(to.nameKey), m: Math.round(Math.hypot(to.x - p.x, to.z - p.z)) });
    }
    if (text === this.shownAlert) return;
    this.shownAlert = text;
    this.host.hud.setAirAlert(text, level === 'critical');
  }

  private isSafe(x: number, z: number): boolean {
    if(this.host.state.hasFlag(tree.id)){
      if(this.host.state.hasFlag(south.id)&&Math.hypot(x,Math.abs(z)-236)<12)return true;
      if(Math.hypot(x-tree.x,z-tree.z)<=6)return true;
      for(const p of [...gardens,...trials])if(this.host.state.hasFlag(p.id)&&Math.hypot(x-p.x,z-p.z)<=6)return true;
    }
    for(const p of glassSites)if(this.host.state.hasFlag(p.id)&&Math.hypot(x-p.x,z-p.z)<=14)return true;
    for(const p of [{...lots.home,id:lots.port.id}]){
      if(this.host.state.hasFlag(p.id)&&Math.hypot(x-p.x,z-p.z)<5)return true;
    }
    if (this.host.inVehicle()) return true;
    const rover = this.host.rover();
    if (rover && Math.hypot(x - rover.x, z - rover.z) < ROVER_RADIUS) return true;
    if (refuges.some((r) => this.open(r) && Math.hypot(x - r.x, z - r.z) < r.radius)) return true;
    if (this.host.state.hasFlag(garden.open) && [garden,...glyphs].some(p=>Math.hypot(x-p.x,z-p.z)<=6)) return true;
    const b = worldData.base;
    return Math.hypot(x - b.x, z - b.z) < BASE_RADIUS;
  }

  private onEvent(event: AirEvent): void {
    const hud = this.host.hud;
    switch (event) {
      case 'low':
        // The banner on screen says how long and how far; a voice makes it heard.
        this.host.sound('air-alarm');
        if (this.host.fetcher() && !hud.cardBusy && !hud.radioBusy) hud.showFieldLine(t('airCado'), true);
        break;
      case 'critical':
        this.host.sound('air-alarm');
        break;
      case 'refilled':
        // Silent when there was plenty left: a short walk is not news.
        if (this.lowest < 0.5) hud.showToast(t('toastAirRefilled'));
        this.lowest = 1;
        break;
      case 'empty':
        if (this.host.state.hasFlag(upgradeOf('building-workshop')) && !this.bottleUsed) {
          this.bottleUsed = true;
          this.air.air = suitAirConfig.emergency;
          this.host.sound('air-refill');
          hud.showToast(t('toastBottle'), 'warning');
          break;
        }
        this.blackout();
        break;
    }
  }

  /**
   * Out of air: fade out, wake up at the habitat door with a full tank, minus
   * half the raw materials. Playtest 24/12 ("não parece que ninguém veio me
   * salvar"): whoever went out for you is standing there and says so. Before
   * Cadó there is nobody, so the suit walks home by itself.
   */
  private blackout(): void {
    const { hud, state, player, cameraRig } = this.host;
    const help = this.host.fetcher();
    if (help) state.setFlag(feats.fetched);
    this.blackoutTimer =
      hud.sleep(
        () => {
          const lost: string[] = [];
          for (const id of LOSABLE) {
            const n = blackoutLoss(state.inventory.count(id));
            if (n <= 0) continue;
            state.inventory.remove(id, n);
            lost.push(`${n} ${t(itemDefinitions[id].nameKey)}`);
          }
          hud.setInventory(state.inventory.getSlots());
          refill(this.air);
          // Just outside the habitat door, facing away from it.
          const door = habitatDoor();
          const b = worldData.base;
          const ox = door.x - b.x;
          const oz = door.z - b.z;
          const len = Math.hypot(ox, oz) || 1;
          player.teleport(door.x + (ox / len) * 3.4, door.z + (oz / len) * 3.4);
          player.facing = Math.atan2(ox, oz);
          cameraRig.placeBehind(player.facing);
          help?.bring(player.position.x + (ox / len) * 2.1 + (oz / len) * 1.5, player.position.z + (oz / len) * 2.1 - (ox / len) * 1.5, Math.atan2(-ox, -oz));
          window.setTimeout(() => {
            if (help) hud.showFieldLine(t(help.line), true);
            else hud.showTransmission(t('mySuit'), t('suitWalkedBack'), 5200, 'instant');
          }, 2500);
          if (lost.length) window.setTimeout(() => hud.showToast(t('toastBlackoutLost', { items: lost.join(', ') }), 'warning'), 7600);
        },
        t('blackoutLine'),
        'blackout',
        t(help ? 'blackoutFetched' : 'blackoutSuit'),
      ) / 1000;
  }
}

import { garden } from '../../progression/garden.ts';
import { glyphs } from '../../progression/objectives.ts';

import {orbitSites} from '../../progression/orbit.ts';

import {lots} from '../../progression/landing.ts';

import {tree,gardens,trials,glassSites} from '../../progression/archive.ts';

import {iri,south} from '../../progression/polar.ts';
