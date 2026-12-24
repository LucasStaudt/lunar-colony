import {garden} from '../../progression/garden.ts';
import {staff} from '../../colony/freight.ts';
import { type Camera, Vector3 } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import { daysOfFood, newPantry, type Pantry, type ResidentId, restorePantry, serveBreakfast, stock } from '../../colony/canteen.ts';
import { upgradeOf } from '../../colony/upgrades.ts';
import { type BuildPad, buildingYaw, padTopY } from '../../colony/placement.ts';
import type { GameState } from '../../core/GameState.ts';
import type { Interactable, InteractionHandler } from '../../interaction/InteractionSystem.ts';
import { type ItemId, itemDefinitions } from '../../inventory/itemDefinitions.ts';
import { flags, nextGlyph } from '../../progression/objectives.ts';
import type { HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';

const POTATO: ItemId = 'item-potato';
const COUNTER_ID = 'canteen-counter';
/** The pantry tag shows within this distance of the camera. */
const TAG_RANGE = 26;
/** Anne's radio call this long after the first harvest. */
const UNLOCK_DELAY = 4;

const residentName: Readonly<Record<ResidentId, StringKey>> = {
  sally: 'sallyName',
  Lucia: 'LuciaName',
  Guga: 'GugaName',
  Anne: 'AnneName',
};

export interface CanteenHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly camera: Camera;
  readonly labelParent: HTMLElement;
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  sound(cue: SoundCue, options?: PlayOptions): void;
  addTrauma(amount: number): void;
  /** Sends the crew to these places around the table (null: back to work). */
  gather(places: readonly { x: number; z: number; facing: number }[] | null): void;
  /** True when everyone called has arrived. */
  gathered(): boolean;
  /** The whole table raises a hand. */
  cheer(): void;
}

/** Around the table, in the building's own axes: x, z and the way they look. */
const PLACES = [[-1.35, 1.3, Math.PI / 2], [-0.55, 2.5, Math.PI], [0.55, 2.5, Math.PI], [1.35, 1.3, -Math.PI / 2]] as const;
/** Nobody keeps the table waiting: whoever is stuck joins late. */
const CALL_LIMIT = 8;
const MEAL_SECONDS = 9;

/**
 * Card 2 (Dec/2026), the canteen: Anne asks for it after the first harvest;
 * E at its counter puts the potatoes in the pantry. The first meal is called by
 * the player with Anne's knock (playtest 22/12: waiting for dawn was a dull,
 * confusing mission); from then on, at every dawn the
 * residents have breakfast (rules in colony/canteen.ts) and the fed ones
 * bring their share. A tag over the canteen shows the food left.
 */
export class CanteenSystem implements InteractionHandler {
  private readonly host: CanteenHost;
  private pantry: Pantry = newPantry();
  private readonly point: Interactable & { x: number; y: number; z: number; promptKey: StringKey } = { id: COUNTER_ID, x: 0, y: -100, z: 0, range: 2.6, promptKey: 'promptPantry' };
  private placed = false;
  private unlockTimer = -1;
  private readonly tag: HTMLDivElement;
  private readonly tmp = new Vector3();
  private yaw = 0;
  /** Knocks so far: short, short, long. */
  private knocks = 0;
  private meal: 'none' | 'called' | 'served' = 'none';
  private mealTime = 0;

  constructor(host: CanteenHost) {
    this.host = host;
    this.tag = document.createElement('div');
    this.tag.className = 'farm-tag canteen-tag';
    this.tag.style.display = 'none';
    host.labelParent.append(this.tag);
  }

  /** Who lives at the base now (and so eats). */
  residents(): ResidentId[] {
    const has = (f: string) => this.host.state.hasFlag(f);
    const list: ResidentId[] = [];
    if (has(flags.survivorHome)) list.push('sally');
    if (has(flags.crewHome)) list.push('Lucia', 'Guga');
    if (has(flags.AnneHome)) list.push('Anne');
    return list;
  }

  get meals(): number {
    return this.pantry.meals;
  }

  /** The canteen went up on `pad` (or was loaded): the counter is in front of the hatch. */
  attach(pad: BuildPad, rotation: 0 | 1 | 2 | 3): void {
    const yaw = buildingYaw(pad, rotation);
    this.point.x = pad.x + Math.sin(yaw) * 0.9;
    this.point.z = pad.z + Math.cos(yaw) * 0.9;
    this.point.y = padTopY(pad);
    this.yaw = yaw;
    this.placed = true;
  }

  interactables(): Interactable[] {
    return [this.point];
  }

  isAvailable(id: string): boolean | undefined {
    return id === COUNTER_ID ? this.placed && this.meal === 'none' : undefined;
  }

  promptFor(id: string): StringKey | undefined {
    if (id !== COUNTER_ID) return undefined;
    if (this.canCall) return 'promptKnock';
    return this.host.state.inventory.count(POTATO) > 0 ? 'promptStockPantry' : 'promptPantry';
  }

  use(id: string): boolean {
    if (id !== COUNTER_ID) return false;
    if (this.canCall) {
      this.knock();
      return true;
    }
    const { state, hud } = this.host;
    const have = state.inventory.count(POTATO);
    if (have === 0) {
      hud.showToast(t('toastPantryNoPotato', { meals: this.pantry.meals, days: this.daysText() }));
      return true;
    }
    const taken = stock(this.pantry, have);
    if (taken === 0) {
      hud.showToast(t('toastPantryFull'), 'warning');
      return true;
    }
    this.host.spendItems(POTATO, taken);
    this.host.sound('pickup');
    state.setFlag(flags.pantryStocked);
    hud.showToast(t('toastStocked', { amount: taken, meals: this.pantry.meals, days: this.daysText() }));
    return true;
  }

  /** Food on the shelf and nobody has sat down together yet. */
  private get canCall(): boolean {
    const s = this.host.state;
    return this.placed && s.hasFlag(flags.pantryStocked) && !s.hasFlag(flags.firstBreakfast) && this.residents().length > 0;
  }

  /** Two short taps and a long one, the way Anne woke the crew on LUNA-3. */
  private knock(): void {
    const { hud } = this.host;
    this.knocks++;
    this.host.sound(this.knocks < 3 ? 'mug-tap' : 'mug-long');
    if (this.knocks < 3) {
      hud.showToast(t(this.knocks === 1 ? 'knockOne' : 'knockTwo'));
      return;
    }
    this.knocks = 0;
    this.meal = 'called';
    this.mealTime = 0;
    const pad = { x: this.point.x - Math.sin(this.yaw) * 0.9, z: this.point.z - Math.cos(this.yaw) * 0.9 };
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.host.gather(PLACES.map(([x, z, facing]) => ({ x: pad.x + x * c + z * s, z: pad.z - x * s + z * c, facing: facing + this.yaw })));
    hud.showTransmission(`${t('AnneName')} · ${t('AnneRole')}`, t('knockAnswer'), 3600);
  }

  private stepMeal(dt: number): void {
    if (this.meal === 'none') return;
    this.mealTime += dt;
    if (this.meal === 'called') {
      if (this.mealTime > 1.2 && (this.host.gathered() || this.mealTime > CALL_LIMIT)) {
        this.meal = 'served';
        this.mealTime = 0;
        this.serveFirst();
      }
    } else if (this.mealTime > MEAL_SECONDS) {
      this.meal = 'none';
      this.host.gather(null);
    }
  }

  /** The first table: everybody eats, and the pantry is not touched (Anne shares the harvest). */
  private serveFirst(): void {
    const { state, hud } = this.host;
    if (!state.setFlag(flags.firstBreakfast)) return;
    const residents = this.residents(), kept = this.pantry.meals;
    this.pantry.meals = Math.max(kept, residents.length);
    const b = serveBreakfast(this.pantry, residents, state.hasFlag(upgradeOf('building-canteen')) ? 2 : 1);
    this.pantry.meals = kept;
    const given = this.takeShare(b.share);
    this.host.sound('luna-mugs');
    this.host.cheer();
    // A fourth note answers from below.
    window.setTimeout(() => {
      this.host.sound('seismicBeat');
      this.host.addTrauma(0.34);
    }, 2900);
    const clue = state.hasFlag(flags.answered) ? 'endHint2' : nextGlyph(state) ? 'sigilDetail' : 'replyDetail';
    window.setTimeout(() => hud.showDiscovery({
      stamp: t('endStamp'), name: t('endName'), description: t('endBody'),
      hints: [...(given.length > 0 ? [t('breakfastShare', { items: given.join(' · ') })] : []), t(clue)],
    }, false, () => !state.hasFlag(garden.traced)), 3600);
  }

  private takeShare(share: readonly { itemId: ItemId; quantity: number }[]): string[] {
    const given: string[] = [];
    for (const s of share) {
      const n = this.host.giveItems(s.itemId, s.quantity);
      if (n > 0) given.push(`+${n} ${t(itemDefinitions[s.itemId].nameKey)}`);
    }
    return given;
  }

  // The first pantry deposit is still the player's mission.
  reserveBreakfast(){
    const s=this.host.state;
    if(!this.placed||!s.hasFlag(flags.pantryStocked)||!s.stores.food)return;
    const count=this.residents().length+(s.hasFlag(terminals.tower.id)?staff(this.host.state.network,'moon'):0);
    const gap=Math.max(0,count-this.pantry.meals);
    s.stores.food-=stock(this.pantry,Math.min(gap,s.stores.food));
  }

  /** Fixed step: Anne asks for the canteen after the first harvest (older saves too). */
  fixedUpdate(dt: number): void {
    this.reserveBreakfast();
    this.stepMeal(dt);
    const { state, hud } = this.host;
    if (state.hasFlag(flags.canteenUnlocked) || !state.hasFlag(flags.firstHarvest)) return;
    if (this.unlockTimer < 0) this.unlockTimer = UNLOCK_DELAY;
    this.unlockTimer -= dt;
    if (this.unlockTimer > 0) return;
    state.setFlag(flags.canteenUnlocked);
    hud.showTransmission(`${t('AnneName')} · ${t('AnneRole')}`, t('AnneCanteen'));
  }

  /**
   * A new day began (the night passed or the crew slept). Breakfast, if
   * there is a canteen and someone at home. `delayMs` lets the wake-up
   * black-out clear first.
   */
  onDawn(day: number, delayMs = 0): void {
    if (!this.placed) return;
    const residents = this.residents();
    if (residents.length === 0) return;
    const state=this.host.state,box=state.stores;
    // The first table waits for the player's knock, never for the clock.
    if (this.canCall || this.meal !== 'none') return;
    const guests=state.hasFlag(terminals.tower.id)?staff(this.host.state.network,'moon'):0;
    this.reserveBreakfast();
    const b = serveBreakfast(this.pantry, residents, state.hasFlag(upgradeOf('building-canteen')) ? 2 : 1);
    if(guests){
      box.crewFed=Math.min(guests,this.pantry.meals);
      this.pantry.meals-=box.crewFed;
    }
    const given = this.takeShare(b.share);
    const names = (list: readonly ResidentId[]) => list.map((r) => t(residentName[r])).join(', ');
    const description =
      b.hungry.length === 0
        ? t('breakfastAllFed', { fed: names(b.fed), meals: this.pantry.meals })
        : b.fed.length === 0
          ? t('breakfastNobodyFed', { hungry: names(b.hungry) })
          : t('breakfastSomeHungry', { fed: names(b.fed), hungry: names(b.hungry) });
    const hints: string[] = [];
    if (guests) hints.push(t('crewMeals', { n: box.crewFed, total: guests }));
    if (given.length > 0) hints.push(t('breakfastShare', { items: given.join(' · ') }));
    hints.push(t(b.hungry.length > 0 ? 'breakfastHungryHint' : 'breakfastStockHint'));
    const show = () => {
      this.host.hud.showDiscovery({ stamp: t('breakfastStamp'), name: t('breakfastName', { day }), description, hints });
    };
    if (delayMs > 0) window.setTimeout(show, delayMs);
    else show();
  }

  /** Per frame: the pantry tag over the canteen. */
  update(viewWidth: number, viewHeight: number): void {
    const { camera } = this.host;
    const p = this.point;
    const tag = this.tag;
    const show = this.placed && camera.position.distanceTo(this.tmp.set(p.x, p.y, p.z)) < TAG_RANGE;
    if (show) this.tmp.set(p.x, p.y + 3.9, p.z).project(camera);
    if (!show || this.tmp.z > 1) {
      if (tag.style.display !== 'none') tag.style.display = 'none';
      return;
    }
    tag.style.display = '';
    tag.style.transform = `translate(${((this.tmp.x + 1) / 2) * viewWidth}px, ${((1 - this.tmp.y) / 2) * viewHeight}px) translate(-50%, -100%)`;
    let text = t('canteenTag', { meals: this.pantry.meals, days: this.daysText() });
    if (this.pantry.hungry.length > 0) text += ` · ${t('canteenTagHungry', { names: this.pantry.hungry.map((r) => t(residentName[r])).join(', ') })}`;
    if (tag.textContent !== text) tag.textContent = text;
    tag.classList.toggle('is-ready', this.pantry.meals === 0);
  }

  /** Objective marker: the counter. */
  get counterPoint(): { x: number; z: number } | null {
    return this.placed ? { x: this.point.x, z: this.point.z } : null;
  }

  snapshot(): Pantry {
    return { meals: this.pantry.meals, hungry: [...this.pantry.hungry], served: this.pantry.served };
  }

  restore(raw: unknown): void {
    if (this.meal !== 'none') this.host.gather(null);
    this.meal = 'none';
    this.knocks = 0;
    this.pantry = restorePantry(raw);
  }

  private daysText(): string {
    const residents = this.residents().length+(this.host.state.hasFlag(terminals.tower.id)?staff(this.host.state.network,'moon'):0);
    if (this.pantry.meals === 0) return t('canteenTagEmpty');
    return t('canteenTagDays', { days: daysOfFood(this.pantry, Math.max(1, residents)) });
  }
}

import {terminals} from '../../progression/landing.ts';
