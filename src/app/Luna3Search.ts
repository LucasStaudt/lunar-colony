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
import { flags, MAE_OXYGEN } from '../progression/objectives.ts';
import { palette } from '../rendering/palette.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import type { StringKey } from '../ui/strings.ts';
import { t } from '../ui/strings.ts';
import type { CapsuleCollider, ColumnCollider, MovingSphereCollider } from '../world/collision.ts';
import { moveSphereCollider, movingSphereCollider } from '../world/collision.ts';
import { Luna3Site, moduleHatch, oxygenPosition, surveyPosition } from '../world/Luna3Site.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';

export const luna3Poi = {
  hatch: 'poi-luna3-hatch',
  mae: 'npc-mae',
} as const;

const OXYGEN: ItemId = 'item-oxygen';
const ARRIVE_RADIUS = 18;
const HOME_RADIUS = 14;
/** Yuri hears the beep this long after Yuri and Christina settle in. */
const SIGNAL_DELAY = 20;

export interface Luna3Host {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly staticColliders: readonly CapsuleCollider[];
  readonly columns: readonly ColumnCollider[];
  addSolid(capsules: readonly CapsuleCollider[], columns: readonly ColumnCollider[]): void;
  addMoving(c: MovingSphereCollider): void;
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  celebrate(model: DiscoveryModel): void;
  addTrauma(amount: number): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

export interface Luna3Save {
  mae: { x: number; z: number };
}

/**
 * M12 — the LUNA-3 signal: Yuri hears your own ship's habitation module;
 * two survey tripods triangulate it; Peggy is inside with her suit nearly out
 * of air; two oxygen cylinders (one on top of a boulder) get her out; she
 * walks home with seeds from the ship's gene bank (the greenhouse hook).
 */
export class Luna3Search {
  readonly site = new Luna3Site();
  private readonly host: Luna3Host;
  private readonly mae: Survivor;
  private readonly maeModel = new PlayerModel({ accent: palette.orangeDark });
  private readonly maeCollider: MovingSphereCollider;
  private readonly maeTalk: { id: string; x: number; y: number; z: number; range: number; promptKey: StringKey };
  private readonly surveyPoints: Interactable[];
  private readonly oxygenPoints: Interactable[];
  private readonly hatchPoint: Interactable;
  private signalTimer = -1;

  constructor(host: Luna3Host) {
    this.host = host;
    host.scene.add(this.site.root);
    const solid = this.site.colliders();
    host.addSolid(solid.capsules, solid.columns);

    const h = moduleHatch();
    this.mae = new Survivor(h.x, h.z, h.facing, { heightAt: terrainHeight, obstacles: host.staticColliders, columns: host.columns, boundsRadius: worldData.outerBoundsRadius });
    this.maeModel.root.visible = false;
    host.scene.add(this.maeModel.root);
    this.maeCollider = movingSphereCollider(luna3Poi.mae, 0.45);
    moveSphereCollider(this.maeCollider, 0, -100, 0);
    host.addMoving(this.maeCollider);
    this.maeTalk = { id: luna3Poi.mae, x: 0, y: -100, z: 0, range: 2.6, promptKey: 'promptTalkMae' };

    this.surveyPoints = worldData.luna3.survey.map((s) => ({ id: s.id, ...surveyPosition(s), range: 2.2, promptKey: 'promptSurvey' as StringKey }));
    this.oxygenPoints = worldData.luna3.oxygen.map((o) => ({ id: o.id, ...oxygenPosition(o), range: 2.2, promptKey: 'promptTakeOxygen' as StringKey }));
    this.hatchPoint = { id: luna3Poi.hatch, x: h.x, y: terrainHeight(h.x, h.z), z: h.z, range: 3, promptKey: 'promptModuleHatch' };
  }

  interactables(): Interactable[] {
    return [...this.surveyPoints, ...this.oxygenPoints, this.hatchPoint, this.maeTalk];
  }

  /** undefined = not one of ours. */
  isAvailable(id: string): boolean | undefined {
    const s = this.host.state;
    const survey = worldData.luna3.survey.find((v) => v.id === id);
    if (survey) return s.hasFlag(flags.luna3Heard) && !s.hasFlag(survey.flag);
    const oxygen = worldData.luna3.oxygen.find((o) => o.id === id);
    if (oxygen) return s.hasFlag(flags.reachedModule) && !s.hasFlag(oxygen.flag);
    if (id === luna3Poi.hatch) return s.hasFlag(flags.reachedModule) && !s.hasFlag(flags.maeFree);
    if (id === luna3Poi.mae) return s.hasFlag(flags.maeHome) && this.mae.mode === 'idle';
    return undefined;
  }

  use(id: string): boolean {
    const { state, hud } = this.host;
    const survey = worldData.luna3.survey.find((v) => v.id === id);
    if (survey) {
      if (!state.setFlag(survey.flag)) return true;
      this.site.markSurvey(survey.id);
      const p = surveyPosition(survey);
      this.host.rings.spawn(p.x, p.y + 1.4, p.z, 0, 1, 0, 3, 0.5, { color: palette.mustard });
      if (state.hasFlag(flags.surveyChawla) && state.hasFlag(flags.surveyGlenn)) {
        hud.showTransmission(`${t('yuriName')} · ${t('yuriRole')}`, t('yuriLuna3Located'));
      } else hud.showToast(t('toastSurveyOne'));
      return true;
    }
    const oxygen = worldData.luna3.oxygen.find((o) => o.id === id);
    if (oxygen) {
      if (!state.setFlag(oxygen.flag)) return true;
      this.host.giveItems(OXYGEN, 1);
      this.site.takeOxygen(oxygen.id);
      const have = worldData.luna3.oxygen.filter((o) => state.hasFlag(o.flag)).length;
      hud.showToast(t('toastOxygenTaken', { have, need: MAE_OXYGEN }));
      return true;
    }
    if (id === luna3Poi.hatch) {
      const have = state.inventory.count(OXYGEN);
      if (have < MAE_OXYGEN) {
        hud.showToast(t('toastOxygenMissing', { have, need: MAE_OXYGEN }), 'warning');
        return true;
      }
      this.host.spendItems(OXYGEN, MAE_OXYGEN);
      this.freeMae();
      return true;
    }
    if (id === luna3Poi.mae) {
      let line: StringKey = 'maeTalk';
      if (state.setFlag(flags.greenhouseUnlocked)) {
        // First talk at home: the greenhouse blueprint and four seed potatoes.
        this.host.giveItems('item-seed-potato', 4);
        line = 'maeLineGreenhouse';
      } else if (state.colony.has('building-greenhouse')) line = 'maeTalkFarm';
      hud.showTransmission(`${t('maeName')} · ${t('maeRole')}`, t(line));
      return true;
    }
    return false;
  }

  private freeMae(): void {
    const { state, hud } = this.host;
    if (!state.setFlag(flags.maeFree)) return;
    this.site.openHatch();
    this.host.sound('door');
    this.host.addTrauma(0.12);
    const h = moduleHatch();
    window.setTimeout(() => {
      this.mae.release(h.x, h.z, h.facing);
      this.host.dust.burst(h.x, terrainHeight(h.x, h.z), h.z, 18, 1.2, 0.4);
      this.host.celebrate({ stamp: t('rescuedStamp'), name: t('maeName'), description: t('maeRescuedDescription'), hints: [t('objEscortMaeDetail')] });
      window.setTimeout(() => hud.showTransmission(`${t('maeName')} · ${t('maeRole')}`, t('maeThanks')), 4500);
    }, 1300);
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number, forwardX: number, forwardZ: number): void {
    const { state, hud } = this.host;
    // Yuri hears the beep a little after he and Christina settle in.
    if (state.hasFlag(flags.crewHome) && !state.hasFlag(flags.luna3Heard)) {
      if (this.signalTimer < 0) this.signalTimer = SIGNAL_DELAY;
      this.signalTimer -= dt;
      if (this.signalTimer <= 0) {
        state.setFlag(flags.luna3Heard);
        hud.showTransmission(`${t('yuriName')} · ${t('yuriRole')}`, t('yuriLuna3Signal'));
      }
    }
    const m = worldData.luna3.module;
    if (state.hasFlag(flags.surveyChawla) && state.hasFlag(flags.surveyGlenn) && !state.hasFlag(flags.reachedModule) && Math.hypot(playerX - m.x, playerZ - m.z) < ARRIVE_RADIUS) {
      state.setFlag(flags.reachedModule);
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('luna3ModuleName'), description: t('luna3ModuleDescription'), hints: [t('discoveryJournalHint')] });
      window.setTimeout(() => hud.showTransmission(`${t('maeName')} · ${t('maeRole')}`, t('maeIntercom')), 3500);
    }
    if (!state.hasFlag(flags.maeFree)) return;
    this.mae.fixedUpdate(dt, playerX, playerZ);
    const p = this.mae.position;
    if (this.mae.mode === 'waiting' && Math.hypot(p.x - playerX, p.z - playerZ) > 45) this.mae.place(playerX - forwardX * 4, playerZ - forwardZ * 4, 'following');
    moveSphereCollider(this.maeCollider, p.x, p.y + 0.9, p.z);
    const b = worldData.base;
    if (!state.hasFlag(flags.maeHome) && Math.hypot(p.x - b.x, p.z - b.z) < HOME_RADIUS) {
      state.setFlag(flags.maeHome);
      const spot = this.homeSpot();
      this.mae.walkTo(spot.x, spot.z);
      this.host.celebrate({ stamp: t('newResidentStamp'), name: t('maeName'), description: t('maeHomeDescription'), hints: [t('maeHomeHint')] });
    }
  }

  update(alpha: number, dt: number, elapsed: number): void {
    this.site.update(dt, elapsed);
    if (this.mae.mode === 'trapped') return;
    this.maeModel.root.visible = true;
    this.maeModel.update(this.mae.controller, alpha, dt);
    const p = this.mae.position;
    this.maeTalk.x = p.x;
    this.maeTalk.y = p.y;
    this.maeTalk.z = p.z;
  }

  /** Peggy settles beside the greenhouse pad (south of the habitat). */
  private homeSpot(): { x: number; z: number } {
    const pad = worldData.buildPads.find((p) => p.id === 'pad-colony-03') ?? { x: worldData.base.x, z: worldData.base.z - 6, yaw: 0 };
    const fx = Math.sin(pad.yaw);
    const fz = Math.cos(pad.yaw);
    // Off to the side, so she never stands between the player and the pods.
    return { x: pad.x + fx * 0.6 + fz * 3.8, z: pad.z + fz * 0.6 - fx * 3.8 };
  }

  /** Objective marker for "talk to Peggy". */
  get maePoint(): { x: number; z: number } {
    const p = this.mae.position;
    return { x: p.x, z: p.z };
  }

  restore(saved: unknown): void {
    const s = this.host.state;
    for (const v of worldData.luna3.survey) if (s.hasFlag(v.flag)) this.site.markSurvey(v.id);
    for (const o of worldData.luna3.oxygen) if (s.hasFlag(o.flag)) this.site.takeOxygen(o.id);
    if (!s.hasFlag(flags.maeFree)) return;
    this.site.openHatch(true);
    if (s.hasFlag(flags.maeHome)) {
      const spot = this.homeSpot();
      this.mae.place(spot.x, spot.z, 'idle');
      return;
    }
    const r = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Luna3Save>;
    const o = r.mae as { x?: unknown; z?: unknown } | undefined;
    const h = moduleHatch();
    const ok = typeof o?.x === 'number' && typeof o.z === 'number' && Number.isFinite(o.x) && Number.isFinite(o.z);
    this.mae.place(ok ? (o.x as number) : h.x, ok ? (o.z as number) : h.z, 'following');
  }

  snapshot(): Luna3Save {
    const p = this.mae.position;
    return { mae: { x: p.x, z: p.z } };
  }

  /** Objective markers. */
  nearestSurvey(x: number, z: number): { x: number; z: number } | null {
    return this.nearest(worldData.luna3.survey.filter((v) => !this.host.state.hasFlag(v.flag)), x, z);
  }

  nearestOxygen(x: number, z: number): { x: number; z: number } | null {
    return this.nearest(worldData.luna3.oxygen.filter((o) => !this.host.state.hasFlag(o.flag)), x, z);
  }

  get modulePoint(): { x: number; z: number } {
    const h = moduleHatch();
    return { x: h.x, z: h.z };
  }

  private nearest(list: readonly { x: number; z: number }[], x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (const p of list) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = { x: p.x, z: p.z };
      }
    }
    return best;
  }
}
