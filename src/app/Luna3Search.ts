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
import { flags, Anne_OXYGEN } from '../progression/objectives.ts';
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
  Anne: 'npc-Anne',
} as const;

const OXYGEN: ItemId = 'item-oxygen';
const ARRIVE_RADIUS = 18;
const HOME_RADIUS = 14;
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
  Anne: { x: number; z: number };
}

/**
 * M12 — the LUNA-3 signal: Guga hears your own ship's habitation module;
 * two survey tripods triangulate it; Anne is inside with her suit nearly out
 * of air; two oxygen cylinders (one on top of a boulder) get her out; she
 * walks home with seeds from the ship's gene bank (the greenhouse hook).
 */
export class Luna3Search {
  readonly site = new Luna3Site();
  private readonly host: Luna3Host;
  readonly Anne: Survivor;
  readonly AnneModel = new PlayerModel({ role: 'botanist', accent: 0x367e53 });
  private readonly AnneCollider: MovingSphereCollider;
  private readonly AnneTalk: { id: string; x: number; y: number; z: number; range: number; promptKey: StringKey };
  private readonly surveyPoints: Interactable[];
  private readonly oxygenPoints: Interactable[];
  private readonly hatchPoint: Interactable;

  constructor(host: Luna3Host) {
    this.host = host;
    host.scene.add(this.site.root);
    const solid = this.site.colliders();
    host.addSolid(solid.capsules, solid.columns);

    const h = moduleHatch();
    this.Anne = new Survivor(h.x, h.z, h.facing, { heightAt: terrainHeight, obstacles: host.staticColliders, columns: host.columns, boundsRadius: worldData.outerBoundsRadius });
    this.AnneModel.root.visible = false;
    host.scene.add(this.AnneModel.root);
    this.AnneCollider = movingSphereCollider(luna3Poi.Anne, 0.45);
    moveSphereCollider(this.AnneCollider, 0, -100, 0);
    host.addMoving(this.AnneCollider);
    this.AnneTalk = { id: luna3Poi.Anne, x: 0, y: -100, z: 0, range: 2.6, promptKey: 'promptTalkAnne' };

    this.surveyPoints = worldData.luna3.survey.map((s) => ({ id: s.id, ...surveyPosition(s), range: 2.2, promptKey: 'promptSurvey' as StringKey }));
    this.oxygenPoints = worldData.luna3.oxygen.map((o) => ({ id: o.id, ...oxygenPosition(o), range: 2.2, promptKey: 'promptTakeOxygen' as StringKey }));
    this.hatchPoint = { id: luna3Poi.hatch, x: h.x, y: terrainHeight(h.x, h.z), z: h.z, range: 3, promptKey: 'promptModuleHatch' };
  }

  interactables(): Interactable[] {
    return [...this.surveyPoints, ...this.oxygenPoints, this.hatchPoint, this.AnneTalk];
  }

  /** undefined = not one of ours. */
  isAvailable(id: string): boolean | undefined {
    const s = this.host.state;
    const survey = worldData.luna3.survey.find((v) => v.id === id);
    if (survey) return s.hasFlag(flags.luna3Heard) && !s.hasFlag(survey.flag);
    const oxygen = worldData.luna3.oxygen.find((o) => o.id === id);
    if (oxygen) return s.hasFlag(flags.reachedModule) && !s.hasFlag(oxygen.flag);
    if (id === luna3Poi.hatch) return s.hasFlag(flags.reachedModule) && !s.hasFlag(flags.AnneFree);
    if (id === luna3Poi.Anne) return s.hasFlag(flags.AnneHome) && this.Anne.mode === 'idle';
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
        hud.showTransmission(`${t('GugaName')} · ${t('GugaRole')}`, t('GugaLuna3Located'), undefined, 'instant', () => !state.hasFlag(flags.reachedModule));
      } else hud.showToast(t('toastSurveyOne'));
      return true;
    }
    const oxygen = worldData.luna3.oxygen.find((o) => o.id === id);
    if (oxygen) {
      if (!state.setFlag(oxygen.flag)) return true;
      this.host.giveItems(OXYGEN, 1);
      this.site.takeOxygen(oxygen.id);
      const have = worldData.luna3.oxygen.filter((o) => state.hasFlag(o.flag)).length;
      hud.showToast(t('toastOxygenTaken', { have, need: Anne_OXYGEN }));
      return true;
    }
    if (id === luna3Poi.hatch) {
      const have = state.inventory.count(OXYGEN);
      if (have < Anne_OXYGEN) {
        hud.showToast(t('toastOxygenMissing', { have, need: Anne_OXYGEN }), 'warning');
        return true;
      }
      this.host.spendItems(OXYGEN, Anne_OXYGEN);
      this.freeAnne();
      return true;
    }
    if (id === luna3Poi.Anne) {
      let line: StringKey = 'AnneTalk';
      if (state.setFlag(flags.greenhouseUnlocked)) {
        // First talk at home: the greenhouse blueprint and four seed potatoes.
        this.host.giveItems('item-seed-potato', 4);
        line = 'AnneLineGreenhouse';
      } else if (state.colony.has('building-greenhouse')) line = 'AnneTalkFarm';
      hud.showTransmission(`${t('AnneName')} · ${t('AnneRole')}`, t(line));
      return true;
    }
    return false;
  }

  private freeAnne(): void {
    const { state, hud } = this.host;
    if (!state.setFlag(flags.AnneFree)) return;
    this.site.openHatch();
    this.host.sound('door');
    this.host.addTrauma(0.12);
    const h = moduleHatch();
    window.setTimeout(() => {
      this.Anne.release(h.x, h.z, h.facing);
      this.host.dust.burst(h.x, terrainHeight(h.x, h.z), h.z, 18, 1.2, 0.4);
      this.host.celebrate({ stamp: t('rescuedStamp'), name: t('AnneName'), description: t('AnneRescuedDescription'), hints: [t('objEscortAnneDetail')] });
      window.setTimeout(() => hud.showTransmission(`${t('AnneName')} · ${t('AnneRole')}`, t('AnneThanks'), undefined, 'instant', () => !state.hasFlag(flags.greenhouseUnlocked)), 4500);
    }, 1300);
  }

  scanWithGuga(x: number, z: number): { x: number; z: number } | null {
    const { state, hud } = this.host;
    if (!state.hasFlag(flags.crewHome) || !state.setFlag(flags.luna3Heard)) return null;
    this.host.sound('luna-call');
    hud.showTransmission(`${t('GugaName')} · ${t('GugaRole')}`, t('GugaLuna3Signal'), undefined, 'instant', () => !state.hasFlag(flags.surveyChawla));
    return this.nearestSurvey(x, z);
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number, forwardX: number, forwardZ: number): void {
    const { state, hud } = this.host;
    const m = worldData.luna3.module;
    if (state.hasFlag(flags.surveyChawla) && state.hasFlag(flags.surveyGlenn) && !state.hasFlag(flags.reachedModule) && Math.hypot(playerX - m.x, playerZ - m.z) < ARRIVE_RADIUS) {
      state.setFlag(flags.reachedModule);
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('luna3ModuleName'), description: t('luna3ModuleDescription'), hints: [t('discoveryJournalHint')] });
      window.setTimeout(() => hud.showTransmission(`${t('AnneName')} · ${t('AnneRole')}`, t('AnneIntercom'), undefined, 'instant', () => !state.hasFlag(flags.AnneFree)), 3500);
    }
    if (!state.hasFlag(flags.AnneFree)) return;
    this.Anne.fixedUpdate(dt, playerX, playerZ);
    const p = this.Anne.position;
    if (this.Anne.mode === 'waiting' && Math.hypot(p.x - playerX, p.z - playerZ) > 45) this.Anne.place(playerX - forwardX * 4, playerZ - forwardZ * 4, 'following');
    moveSphereCollider(this.AnneCollider, p.x, p.y + 0.9, p.z);
    const b = worldData.base;
    if (!state.hasFlag(flags.AnneHome) && Math.hypot(p.x - b.x, p.z - b.z) < HOME_RADIUS) {
      state.setFlag(flags.AnneHome);
      const spot = this.homeSpot();
      this.Anne.walkTo(spot.x, spot.z);
      this.host.celebrate({ stamp: t('newResidentStamp'), name: t('AnneName'), description: t('AnneHomeDescription'), hints: [t('AnneHomeHint')] });
    }
  }

  update(alpha: number, dt: number, elapsed: number): void {
    this.site.update(dt, elapsed);
    if (this.Anne.mode === 'trapped') return;
    this.AnneModel.root.visible = true;
    this.AnneModel.update(this.Anne.controller, alpha, dt);
    const p = this.Anne.position;
    this.AnneTalk.x = p.x;
    this.AnneTalk.y = p.y;
    this.AnneTalk.z = p.z;
  }

  /** Anne settles beside the greenhouse pad (south of the habitat). */
  private homeSpot(): { x: number; z: number } {
    const pad = worldData.buildPads.find((p) => p.id === 'pad-colony-03') ?? { x: worldData.base.x, z: worldData.base.z - 6, yaw: 0 };
    const fx = Math.sin(pad.yaw);
    const fz = Math.cos(pad.yaw);
    // Off to the side, so she never stands between the player and the pods.
    return { x: pad.x + fx * 0.6 + fz * 3.8, z: pad.z + fz * 0.6 - fx * 3.8 };
  }

  /** Objective marker for "talk to Anne". */
  get AnnePoint(): { x: number; z: number } {
    const p = this.Anne.position;
    return { x: p.x, z: p.z };
  }

  restore(saved: unknown): void {
    const s = this.host.state;
    for (const v of worldData.luna3.survey) if (s.hasFlag(v.flag)) this.site.markSurvey(v.id);
    for (const o of worldData.luna3.oxygen) if (s.hasFlag(o.flag)) this.site.takeOxygen(o.id);
    if (!s.hasFlag(flags.AnneFree)) return;
    this.site.openHatch(true);
    if (s.hasFlag(flags.AnneHome)) {
      const spot = this.homeSpot();
      this.Anne.place(spot.x, spot.z, 'idle');
      return;
    }
    const r = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Luna3Save>;
    const o = r.Anne as { x?: unknown; z?: unknown } | undefined;
    const h = moduleHatch();
    const ok = typeof o?.x === 'number' && typeof o.z === 'number' && Number.isFinite(o.x) && Number.isFinite(o.z);
    this.Anne.place(ok ? (o.x as number) : h.x, ok ? (o.z as number) : h.z, 'following');
  }

  snapshot(): Luna3Save {
    const p = this.Anne.position;
    return { Anne: { x: p.x, z: p.z } };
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
