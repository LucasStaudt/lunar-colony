import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { Scene } from 'three';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { Survivor } from '../npc/Survivor.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { CHAWLA_CELLS, flags } from '../progression/objectives.ts';
import { palette } from '../rendering/palette.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import type { StringKey } from '../ui/strings.ts';
import { t } from '../ui/strings.ts';
import { ChawlaStation, cellPosition } from '../world/ChawlaStation.ts';
import type { CapsuleCollider, ColumnCollider, MovingSphereCollider } from '../world/collision.ts';
import { moveSphereCollider, movingSphereCollider } from '../world/collision.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';

export const expeditionPoi = {
  door: 'poi-chawla-door',
  Guga: 'npc-Guga',
  Lucia: 'npc-Lucia',
} as const;

const CELL_ITEM: ItemId = 'item-power-cell';
/** Arriving this close to the module counts as reaching the station. */
const ARRIVE_RADIUS = 16;
const HOME_RADIUS = 14;

export interface ExpeditionHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly staticColliders: readonly CapsuleCollider[];
  readonly columns: readonly ColumnCollider[];
  /** Adds static colliders / columns to every live list (player, props, camera, creatures). */
  addSolid(capsules: readonly CapsuleCollider[], columns: readonly ColumnCollider[]): void;
  /** Makes a moving collider solid to the player. */
  addMoving(c: MovingSphereCollider): void;
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  celebrate(model: DiscoveryModel): void;
  addTrauma(amount: number): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

interface CrewMember {
  readonly survivor: Survivor;
  readonly model: PlayerModel;
  readonly collider: MovingSphereCollider;
  readonly talk: { id: string; x: number; y: number; z: number; range: number; promptKey: StringKey };
}

export interface ExpeditionSave {
  Guga: { x: number; z: number };
  Lucia: { x: number; z: number };
}

/**
 * M11 — the search for Guga and Lucia: Chawla station, its three power
 * cells, the door, the two of them walking back to the base (Lucia
 * limping), and their life there afterwards.
 */
export class Expedition {
  readonly station = new ChawlaStation();
  private readonly host: ExpeditionHost;
  readonly Guga: CrewMember;
  readonly Lucia: CrewMember;
  private readonly cellPoints: Interactable[];
  private readonly doorPoint: Interactable;
  private waitToastCooldown = 0;

  constructor(host: ExpeditionHost) {
    this.host = host;
    host.scene.add(this.station.root, ...this.station.cellsRoot);
    const solid = this.station.colliders();
    host.addSolid(solid.capsules, solid.columns);

    const l = this.station.layout;
    const world = (): { heightAt: (x: number, z: number) => number; obstacles: readonly CapsuleCollider[]; columns: readonly ColumnCollider[]; boundsRadius: number } => ({
      heightAt: terrainHeight,
      obstacles: host.staticColliders,
      columns: host.columns,
      boundsRadius: worldData.outerBoundsRadius,
    });
    const member = (id: string, accent: number, speed: number, promptKey: StringKey, limp = 0): CrewMember => {
      const survivor = new Survivor(l.doorX, l.doorZ, l.facing, world(), speed);
      const model = new PlayerModel({ role: id === expeditionPoi.Guga ? 'radio' : 'medic', accent, limp });
      model.root.visible = false;
      host.scene.add(model.root);
      const collider = movingSphereCollider(id, 0.45);
      moveSphereCollider(collider, 0, -100, 0);
      host.addMoving(collider);
      return { survivor, model, collider, talk: { id, x: 0, y: -100, z: 0, range: 2.6, promptKey } };
    };
    this.Guga = member(expeditionPoi.Guga, palette.mustard, 1, 'promptTalkGuga');
    // Twisted ankle: slower, so the player has to wait for her.
    this.Lucia = member(expeditionPoi.Lucia, 0xbe3545, 0.75, 'promptTalkLucia', 1);

    this.cellPoints = worldData.chawla.cells.map((c) => {
      const p = cellPosition(c);
      return { id: c.id, x: p.x, y: p.y, z: p.z, range: 2.2, promptKey: 'promptTakeCell' as StringKey };
    });
    this.doorPoint = { id: expeditionPoi.door, x: l.doorX, y: terrainHeight(l.doorX, l.doorZ), z: l.doorZ, range: 2.8, promptKey: 'promptChawlaDoor' };
  }

  interactables(): Interactable[] {
    return [...this.cellPoints, this.doorPoint, this.Guga.talk, this.Lucia.talk];
  }

  private get crewOut(): boolean {
    return this.host.state.hasFlag(flags.chawlaPowered);
  }

  /** undefined = not one of ours. */
  isAvailable(id: string): boolean | undefined {
    const s = this.host.state;
    const cell = worldData.chawla.cells.find((c) => c.id === id);
    if (cell) return s.hasFlag(flags.reachedChawla) && !s.hasFlag(cell.flag);
    if (id === expeditionPoi.door) return s.hasFlag(flags.reachedChawla) && !s.hasFlag(flags.chawlaPowered);
    if (id === expeditionPoi.Guga) return s.hasFlag(flags.crewHome) && this.Guga.survivor.mode === 'idle';
    if (id === expeditionPoi.Lucia) return s.hasFlag(flags.crewHome) && this.Lucia.survivor.mode === 'idle';
    return undefined;
  }

  /** Returns true if handled. */
  use(id: string): boolean {
    const { state, hud } = this.host;
    const cell = worldData.chawla.cells.find((c) => c.id === id);
    if (cell) {
      if (!state.setFlag(cell.flag)) return true;
      this.host.giveItems(CELL_ITEM, 1);
      this.station.takeCell(cell.id);
      const p = cellPosition(cell);
      this.host.dust.burst(p.x, p.y, p.z, 10, 1, 0.4);
      hud.showToast(t('toastCellTaken', { have: this.cellsTaken(), need: CHAWLA_CELLS }));
      return true;
    }
    if (id === expeditionPoi.door) {
      const have = state.inventory.count(CELL_ITEM);
      if (have < CHAWLA_CELLS) {
        hud.showToast(t('toastCellsMissing', { have, need: CHAWLA_CELLS }), 'warning');
        return true;
      }
      this.host.spendItems(CELL_ITEM, CHAWLA_CELLS);
      this.powerUp();
      return true;
    }
    if (id === expeditionPoi.Guga) {
      hud.showTransmission(`${t('GugaName')} · ${t('GugaRole')}`, t(state.hasFlag(flags.AnneHome) ? 'GugaAfterAnne' : 'GugaTalk'));
      return true;
    }
    if (id === expeditionPoi.Lucia) {
      hud.showTransmission(`${t('LuciaName')} · ${t('LuciaRole')}`, t('LuciaTalk'));
      return true;
    }
    return false;
  }

  private cellsTaken(): number {
    return worldData.chawla.cells.filter((c) => this.host.state.hasFlag(c.flag)).length;
  }

  private powerUp(): void {
    const { state, hud } = this.host;
    if (!state.setFlag(flags.chawlaPowered)) return;
    this.station.powerUp();
    this.host.sound('built');
    const l = this.station.layout;
    this.host.addTrauma(0.2);
    this.host.rings.spawn(l.x, l.y + l.height + 0.5, l.z, 0, 1, 0, 6, 0.6, { color: palette.mustard });
    // They step out a moment after the door slides open.
    window.setTimeout(() => {
      const sx = Math.sin(l.facing + Math.PI / 2) * 0.9;
      const sz = Math.cos(l.facing + Math.PI / 2) * 0.9;
      this.Guga.survivor.release(l.doorX + sx, l.doorZ + sz, l.facing);
      this.Lucia.survivor.release(l.doorX - sx, l.doorZ - sz, l.facing);
      this.host.dust.burst(l.doorX, terrainHeight(l.doorX, l.doorZ), l.doorZ, 20, 1.4, 0.4);
      this.host.celebrate({ stamp: t('rescuedPairStamp'), name: t('crewPairName'), description: t('crewRescuedDescription'), hints: [t('objEscortCrewDetail')] });
      window.setTimeout(() => hud.showTransmission(`${t('LuciaName')} · ${t('LuciaRole')}`, t('LuciaThanks'), undefined, 'instant', () => !state.hasFlag(flags.crewHome)), 4500);
    }, 1700);
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number, forwardX: number, forwardZ: number): void {
    const { state, hud } = this.host;
    const l = this.station.layout;
    if (state.hasFlag(flags.campFound) && !state.hasFlag(flags.reachedChawla) && Math.hypot(playerX - l.x, playerZ - l.z) < ARRIVE_RADIUS) {
      state.setFlag(flags.reachedChawla);
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('chawlaName'), description: t('chawlaDescription'), hints: [t('discoveryJournalHint')] });
      window.setTimeout(() => hud.showTransmission(`${t('GugaName')} · ${t('GugaRole')}`, t('GugaIntercom'), undefined, 'instant', () => !state.hasFlag(flags.chawlaPowered)), 3500);
    }
    if (!this.crewOut) return;

    this.waitToastCooldown = Math.max(0, this.waitToastCooldown - dt);
    const base = worldData.base;
    for (const m of [this.Guga, this.Lucia]) {
      const events = m.survivor.fixedUpdate(dt, playerX, playerZ);
      if (events.startedWaiting && m === this.Lucia && this.waitToastCooldown === 0 && !state.hasFlag(flags.crewHome)) {
        hud.showToast(t('toastCrewWait'), 'warning');
        this.waitToastCooldown = 10;
      }
      const p = m.survivor.position;
      // Never strand them behind a rock on the long walk: catch up out of sight.
      if (m.survivor.mode === 'waiting' && Math.hypot(p.x - playerX, p.z - playerZ) > 45) {
        m.survivor.place(playerX - forwardX * 4, playerZ - forwardZ * 4, 'following');
      }
      moveSphereCollider(m.collider, p.x, p.y + 0.9, p.z);
    }
    // Home: both close to the base.
    if (!state.hasFlag(flags.crewHome)) {
      const yp = this.Guga.survivor.position;
      const vp = this.Lucia.survivor.position;
      if (Math.hypot(yp.x - base.x, yp.z - base.z) < HOME_RADIUS && Math.hypot(vp.x - base.x, vp.z - base.z) < HOME_RADIUS) {
        state.setFlag(flags.crewHome);
        const spots = this.homeSpots();
        this.Guga.survivor.walkTo(spots.Guga.x, spots.Guga.z);
        this.Lucia.survivor.walkTo(spots.Lucia.x, spots.Lucia.z);
        this.host.celebrate({ stamp: t('newResidentsStamp'), name: t('crewPairName'), description: t('crewHomeDescription'), hints: [t('crewHomeHint')] });
      }
    }
  }

  update(alpha: number, dt: number, elapsed: number): void {
    this.station.update(dt, elapsed);
    for (const m of [this.Guga, this.Lucia]) {
      if (m.survivor.mode === 'trapped') continue;
      m.model.root.visible = true;
      m.model.update(m.survivor.controller, alpha, dt);
      const p = m.survivor.position;
      m.talk.x = p.x;
      m.talk.y = p.y;
      m.talk.z = p.z;
    }
  }

  /** Where they settle at the base: Guga by the relay tower, Lucia by the habitat door. */
  private homeSpots(): { Guga: { x: number; z: number }; Lucia: { x: number; z: number } } {
    const relay = worldData.buildPads.find((p) => p.id === 'pad-relay-01') ?? { x: worldData.base.x + 6, z: worldData.base.z };
    const b = worldData.base;
    return {
      Guga: { x: relay.x - 1.5, z: relay.z + 1.5 },
      Lucia: { x: b.x + Math.sin(b.yaw) * 5.2 - Math.cos(b.yaw) * 1.6, z: b.z + Math.cos(b.yaw) * 5.2 + Math.sin(b.yaw) * 1.6 },
    };
  }

  /** Loading a save: cells, door, and where the two are. */
  restore(saved: unknown): void {
    const s = this.host.state;
    for (const c of worldData.chawla.cells) if (s.hasFlag(c.flag)) this.station.takeCell(c.id);
    if (!s.hasFlag(flags.chawlaPowered)) return;
    this.station.powerUp(true);
    if (s.hasFlag(flags.crewHome)) {
      const spots = this.homeSpots();
      this.Guga.survivor.place(spots.Guga.x, spots.Guga.z, 'idle');
      this.Lucia.survivor.place(spots.Lucia.x, spots.Lucia.z, 'idle');
    } else {
      const r = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<ExpeditionSave>;
      const l = this.station.layout;
      const pos = (v: unknown): { x: number; z: number } => {
        const o = v as { x?: unknown; z?: unknown } | undefined;
        return typeof o?.x === 'number' && typeof o.z === 'number' && Number.isFinite(o.x) && Number.isFinite(o.z) ? { x: o.x, z: o.z } : { x: l.doorX, z: l.doorZ };
      };
      const y = pos(r.Guga);
      const v = pos(r.Lucia);
      this.Guga.survivor.place(y.x, y.z, 'following');
      this.Lucia.survivor.place(v.x, v.z, 'following');
    }
  }

  snapshot(): ExpeditionSave {
    const y = this.Guga.survivor.position;
    const v = this.Lucia.survivor.position;
    return { Guga: { x: y.x, z: y.z }, Lucia: { x: v.x, z: v.z } };
  }

  /** Objective marker for "find the cells": the nearest one still out there. */
  nearestCell(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (const c of worldData.chawla.cells) {
      if (this.host.state.hasFlag(c.flag)) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = { x: c.x, z: c.z };
      }
    }
    return best;
  }

  get stationPoint(): { x: number; z: number } {
    return { x: this.station.layout.doorX, z: this.station.layout.doorZ };
  }
}
