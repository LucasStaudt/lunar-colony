import { DodecahedronGeometry, Group, Mesh, type Scene } from 'three';
import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { Interactable, InteractionHandler } from '../interaction/InteractionSystem.ts';
import { type ItemId, itemDefinitions } from '../inventory/itemDefinitions.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import type { HUD } from '../ui/HUD.ts';
import { type StringKey, t } from '../ui/strings.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import {NightWatch} from './NightWatch.ts';
import type {ShockRings} from '../effects/ShockRings.ts';
import type { Creature } from './Creature.ts';
import { carrierBonus, type DigPile, newPile, nextRole, pileTotal, restorePile, roleConfig, tickDig } from './roles.ts';

/** An E point that moves with its companion. */
interface MovingPoint {
  readonly id: string;
  x: number;
  y: number;
  z: number;
  readonly range: number;
  readonly promptKey: StringKey;
}

/** Most companions that can be talked to at once (E points are pooled). */
const MAX_COMPANIONS = 8;
/** Where the diggers leave what they find: a clear spot on the base pad (checked against every collider). */
const PILE = { x: worldData.base.x + 2.3, z: worldData.base.z + 5.5 };
const PILE_ID = 'companion-pile';
/** First time something is dug up, say where to find it. */
const HINT_FLAG = 'flag-dig-pile-hint';

export interface CompanionJobsHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings:ShockRings;
  markThreat(target:{x:number;z:number},player:{x:number;z:number},ms:number):void;
  /** The creatures you brought home (following or resident). */
  companions(): Creature[];
  giveItems(itemId: ItemId, quantity: number): number;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

/**
 * What companions do for you (rules in creatures/roles.ts): diggers stay at
 * the base and fill a pile of regolith (and some scrap) you pick up with E;
 * carriers follow you and add an extra unit to what you collect.
 * E on a companion switches its job.
 */
export class CompanionJobs implements InteractionHandler {
  private readonly host: CompanionJobsHost;
  private pile: DigPile = newPile();
  private readonly points: MovingPoint[] = [];
  private readonly slots: (Creature | null)[] = [];
  private readonly pilePoint: Interactable;
  private readonly stones: Mesh[] = [];
  private shownStones = -1;
  private readonly random = Math.random;

  readonly watch:NightWatch;
  constructor(host: CompanionJobsHost) {
    this.watch=new NightWatch(host);
    this.host = host;
    for (let i = 0; i < MAX_COMPANIONS; i++) {
      this.points.push({ id: `companion-${i}`, x: 0, y: -1000, z: 0, range: 2.2, promptKey: 'promptCompanionRole' });
      this.slots.push(null);
    }
    const y = terrainHeight(PILE.x, PILE.z);
    this.pilePoint = { id: PILE_ID, x: PILE.x, y, z: PILE.z, range: 2.4, promptKey: 'promptDigPile' };

    // The pile: little moonstone chunks that appear one by one.
    const group = new Group();
    group.position.set(PILE.x, y, PILE.z);
    const rock = toon(palette.regolithMid);
    const scrap = toon(palette.orange);
    for (let i = 0; i < roleConfig.pileCap; i++) {
      const a = i * 2.4;
      const r = 0.12 + (i % 4) * 0.09;
      const m = new Mesh(new DodecahedronGeometry(0.13 + (i % 3) * 0.03, 0), i % 5 === 4 ? scrap : rock);
      m.position.set(Math.cos(a) * r, 0.08 + Math.floor(i / 6) * 0.13, Math.sin(a) * r);
      m.rotation.set(i, i * 0.7, i * 1.3);
      m.castShadow = true;
      m.visible = false;
      group.add(m);
      this.stones.push(m);
    }
    host.scene.add(group);
  }

  interactables(): Interactable[] {
    return [...this.points, this.pilePoint];
  }

  isAvailable(id: string): boolean | undefined {
    if (id === PILE_ID) return pileTotal(this.pile) > 0;
    const i = this.slotIndex(id);
    return i < 0 ? undefined : this.slots[i] !== null;
  }

  use(id: string): boolean {
    if (id === PILE_ID) {
      this.takePile();
      return true;
    }
    const i = this.slotIndex(id);
    if (i < 0) return false;
    const c = this.slots[i];
    if (c) this.switchRole(c);
    return true;
  }

  /** Fixed step: E points follow the companions; diggers dig. */
  fixedUpdate(dt: number): void {
    this.placePoints();
    this.dig(dt);
  }

  night(dt:number,clock:import('../world/dayCycle.ts').DayClock,player:{x:number;z:number}){
    this.watch.tick(dt,clock,player,this.pile);
  }

  /** Sleeping skips time: the diggers kept working. */
  skipTime(seconds: number): void {
    this.watch.cancel();
    this.dig(seconds);
  }

  /** Extra units for a collection at (x, z), and who carried them. */
  carrierBonusAt(x: number, z: number): { extra: number; names: string[] } {
    const near = this.host.companions().filter((c) => c.role === 'carrier' && c.mode === 'follow' && Math.hypot(c.position.x - x, c.position.z - z) < roleConfig.carrierRange);
    const extra = carrierBonus(near.length);
    return { extra, names: near.slice(0, extra).map((c) => c.name) };
  }

  /** Per frame: show as many stones as the pile holds. */
  update(): void {
    const n = pileTotal(this.pile);
    if (n === this.shownStones) return;
    this.shownStones = n;
    this.stones.forEach((s, i) => {
      s.visible = i < n;
    });
  }

  snapshot(): DigPile {
    return { ...this.pile, timer: Math.round(this.pile.timer) };
  }

  restore(raw: unknown): void {
    this.watch.cancel();
    this.pile = restorePile(raw);
  }

  private slotIndex(id: string): number {
    if (!id.startsWith('companion-') || id === PILE_ID) return -1;
    const i = Number(id.slice('companion-'.length));
    return Number.isInteger(i) && i >= 0 && i < MAX_COMPANIONS ? i : -1;
  }

  private placePoints(): void {
    const list = this.host.companions();
    for (let i = 0; i < MAX_COMPANIONS; i++) {
      const c = list[i] ?? null;
      this.slots[i] = c;
      const point = this.points[i]!;
      if (c) {
        point.x = c.position.x;
        point.y = c.position.y + 0.3;
        point.z = c.position.z;
      } else point.y = -1000;
    }
  }

  private dig(dt: number): void {
    const diggers = this.host.companions().filter((c) => c.role === 'digger' && c.mode === 'resident');
    if (diggers.length === 0) return;
    // Now and then a digger throws up some regolith (just for show).
    if (dt < 1 && this.random() < dt * 0.6 * diggers.length) {
      const d = diggers[Math.floor(this.random() * diggers.length)]!;
      this.host.dust.burst(d.position.x, d.position.y, d.position.z, 8, 1.2, 0.6);
    }
    const added = tickDig(this.pile, dt, diggers.length, this.random);
    if (added <= 0) return;
    this.host.dust.burst(PILE.x, terrainHeight(PILE.x, PILE.z), PILE.z, 10, 1.2, 0.4);
    if (this.host.state.setFlag(HINT_FLAG)) this.host.hud.showToast(t('toastDigHint'));
  }

  private takePile(): void {
    const { hud } = this.host;
    const got: string[] = [];
    for (const [itemId, key] of [
      ['item-regolith', 'regolith'],
      ['item-scrap', 'scrap'],
    ] as const) {
      const have = this.pile[key];
      if (have <= 0) continue;
      const given = this.host.giveItems(itemId, have);
      this.pile[key] -= given;
      if (given > 0) got.push(`${given} ${t(itemDefinitions[itemId].nameKey)}`);
    }
    if (got.length === 0) hud.showToast(t('toastInventoryFull'), 'warning');
    else hud.showToast(t('toastPileTaken', { items: got.join(', ') }));
  }

  private switchRole(c: Creature): void {
    c.role = nextRole(c.role,c.stats.speciesId==='saltador');
    const atBase = Math.hypot(c.position.x - worldData.base.x, c.position.z - worldData.base.z) < 12;
    if (c.role === 'carrier') c.mode = 'follow';
    else if (atBase) {
      c.mode = 'resident';
      c.home = { x: worldData.base.x + (this.random() - 0.5) * 6, z: worldData.base.z + (this.random() - 0.5) * 6 };
    }
    // A digger away from the base keeps following you until you get there.
    this.host.hud.showToast(t(c.role==='lookout'?'toastLookout':c.role==='guard'?'toastGuard':c.role === 'digger' ? (atBase ? 'toastRoleDigger' : 'toastRoleDiggerAway') : 'toastRoleCarrier', { name: c.name }));
    this.host.sound(c.stats.speciesId==='pedrisco'?'rock-chirp':'creature-chirp', { at: c.position });
  }
}
