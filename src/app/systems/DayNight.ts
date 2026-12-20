import { Color, type Group } from 'three';
import type { GameState } from '../../core/GameState.ts';
import type { Interactable, InteractionHandler } from '../../interaction/InteractionSystem.ts';
import { flags } from '../../progression/objectives.ts';
import type { Lighting } from '../../rendering/Lighting.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { updateSky } from '../../rendering/Sky.ts';
import type { HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';
import { advanceClock, canSleep, type ClockEvent, type DayClock, dayCycleConfig, minutesLeft, newClock, restoreClock, sampleDay, restUntilChange } from '../../world/dayCycle.ts';
import type { StarterBase } from '../../world/StarterBase.ts';
import { habitatDoor } from '../../world/structureLayout.ts';
import {lots} from '../../progression/landing.ts';
import { basePadY,terrainHeight } from '../../world/terrainHeight.ts';
import { gameConfig } from '../gameConfig.ts';

export const BED_ID = 'poi-base-habitat-bed';

export interface DayNightHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly lighting: Lighting;
  readonly sky: Group;
  readonly renderer: Renderer;
  readonly base: StarterBase;
  faceBed(yaw:number):void;
  /** Write the save right after waking up. */
  saveNow(): void;
  /** Sleeping skipped this many seconds: things that grow keep growing. */
  onTimeSkipped(seconds: number): void;
  /** A new day began: `day` is the number shown on the HUD; `afterSleep` if the crew slept to it. */
  onDawn(day: number, afterSleep: boolean): void;
}

/**
 * The 18-minute day (rules in world/dayCycle.ts): clock, sunset warning and
 * dawn messages, sleeping in the habitat, and the sky/light it drives.
 */
export class DayNight implements InteractionHandler {
  clock: DayClock = newClock();
  private sleepTimer = 0;
  private readonly daySky = new Color(gameConfig.render.clearColor);
  private readonly nightSky = new Color(gameConfig.lighting.nightSky);
  private readonly skyColor = new Color();

  private readonly host: DayNightHost;

  constructor(host: DayNightHost) {
    this.host = host;
  }

  /** True during the sleep black-out (the player stands still). */
  get sleeping(): boolean {
    return this.sleepTimer > 0;
  }

  /** 0 at night, 1 in full day. */
  get daylight(): number {
    return sampleDay(this.clock.time).daylight;
  }

  waitForOrbit(){
    if(this.isNight)return;
    const dt=restUntilChange(this.clock);
    this.host.onTimeSkipped(dt);
  }

  get isNight(): boolean {
    return sampleDay(this.clock.time).phase === 'night';
  }

  interactables(): Interactable[] {
    const door = habitatDoor();
    return [{ id: BED_ID, x: door.x, y: basePadY(), z: door.z, range: 2.4, promptKey: 'promptSleep' },
      ...[{...lots.home,id:lots.port.id}].map(p=>({id:p.id+'-bed',x:p.x,y:terrainHeight(p.x,p.z),z:p.z+2.4,range:2.2,promptKey:'promptSleep' as const}))];
  }

  isAvailable(id: string): boolean | undefined {
    const house=[{...lots.home,id:lots.port.id}].find(p=>id===p.id+'-bed');
    if(!house&&id!==BED_ID)return;
    return this.host.state.hasFlag(flags.firstHarvest)&&!this.sleeping&&canSleep(this.clock)&&(!house||this.host.state.hasFlag(house.id));
  }

  promptFor(id:string){
    if(this.isAvailable(id))return this.isNight?'promptSleep' as const:'restEvening' as const;
  }

  use(id: string): boolean {
    if (!this.isAvailable(id)) return false;
    this.sleep(id);
    return true;
  }

  restore(saved: unknown): void {
    // Older saves had a 13-minute day. Preserve the phase and night count.
    if (saved && typeof saved === 'object' && 'time' in saved && typeof saved.time === 'number') {
      const prior = 'lightSeconds' in saved && typeof saved.lightSeconds === 'number' && saved.lightSeconds > 0 ? saved.lightSeconds : 780;
      const time = saved.time < prior ? saved.time * dayCycleConfig.day / prior : dayCycleConfig.day + (saved.time - prior);
      saved = { ...saved, time };
    }
    this.clock = restoreClock(saved);
  }

  snapshot(): { time: number; nights: number; lightSeconds: number } {
    return { time: this.clock.time, nights: this.clock.nights, lightSeconds: dayCycleConfig.day };
  }

  /** Fixed step (not while locked by the opening or sleeping). */
  tick(step: number): void {
    for (const event of advanceClock(this.clock, step)) this.onEvent(event);
  }

  /** Per frame: sleep timer, sun, sky, base lights and the HUD clock. */
  update(realDelta: number, elapsed: number): void {
    const { lighting, sky, renderer, base, hud } = this.host;
    if (this.sleepTimer > 0) this.sleepTimer = Math.max(0, this.sleepTimer - realDelta);
    const day = sampleDay(this.clock.time);
    lighting.setDay(day);
    updateSky(sky, elapsed, lighting.sunDirection, day.daylight);
    renderer.setClearColor(this.skyColor.copy(this.nightSky).lerp(this.daySky, day.daylight));
    base.setNight(1 - day.daylight);
    hud.setClock(
      day.phase === 'night'
        ? t('clockNight', { night: Math.max(1, this.clock.nights), min: minutesLeft(day.untilDawn) })
        : t('clockDay', { day: this.clock.nights + 1, min: minutesLeft(day.untilNight) }),
      day.phase === 'night',
      day.phase !== 'night' && day.untilNight <= 60,
    );
  }

  private onEvent(event: ClockEvent): void {
    const { state, hud } = this.host;
    if (event === 'warning') {
      if (state.hasFlag(flags.rescued)) hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`, t('sallySunset'));
      else hud.showToast(t('toastSunset'), 'warning');
    } else if (event === 'nightfall') {
      hud.showToast(t('toastNightfall', { night: this.clock.nights }), 'warning');
    } else {
      hud.showToast(t('toastDawn', { day: this.clock.nights + 1 }));
      this.host.onDawn(this.clock.nights + 1, false);
    }
  }

  /** Advance one phase at a time from any available bed. */
  private sleep(id:string): void {
    if (!canSleep(this.clock) || this.sleepTimer > 0) return;
    const hud = this.host.hud;
    const morning=this.isNight;
    const night = this.clock.time >= dayCycleConfig.day ? this.clock.nights : this.clock.nights + 1;
    this.sleepTimer =
      hud.sleep(() => {
        this.host.faceBed(id===BED_ID?worldData.base.yaw+Math.PI:Math.PI);
        this.host.onTimeSkipped(restUntilChange(this.clock));
        if(morning)this.host.onDawn(this.clock.nights + 1, true);
        this.host.saveNow();
      }, morning?t('sleepLine', { night }):t('restEvening')) / 1000;
    window.setTimeout(() => hud.showToast(morning?t('toastSlept', { day: this.clock.nights + 1 }):t('toastNightfall',{night})), 2700);
  }
}

import {worldData} from '../../world/worldData.ts';
