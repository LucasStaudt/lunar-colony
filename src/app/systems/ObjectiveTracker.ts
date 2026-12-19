import type { GameState } from '../../core/GameState.ts';
import { type ItemId, itemDefinitions } from '../../inventory/itemDefinitions.ts';
import { currentObjective, flags, nextGlyph, type ObjectiveTarget, type ObjectiveView } from '../../progression/objectives.ts';
import { relativeBearing } from '../../progression/signals.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';
import { cargoLayout, mesaLayout } from '../../world/arca7Layout.ts';
import { worldData } from '../../world/worldData.ts';

type Point = { x: number; z: number };

/** Where the moving or story-owned targets are (each system knows its own). */
export interface ObjectiveLocator {
  pod(): Point;
  survivor(): Point;
  pass(): Point;
  chawla(): Point;
  cell(x: number, z: number): Point | null;
  survey(x: number, z: number): Point | null;
  oxygen(x: number, z: number): Point | null;
  luna3(): Point;
  Anne(): Point;
  greenhouse(): Point | null;
  canteen(): Point | null;
  /** Nearest untouched node of any of these items. */
  resource(items: ReadonlySet<ItemId>, x: number, z: number): Point | null;
}

export interface ObjectiveHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly locate: ObjectiveLocator;
  celebrate(model: DiscoveryModel): void;
  /** US-47: an objective was just finished (not on loading a save). */
  onObjectiveDone?(id: string): void;
}

/** Distance under which the arrow hides ("you are there"). */
const ARRIVED_DISTANCE = 3.5;

/**
 * The objective card: the current step of the story chain, its checklist,
 * and the arrow + distance to where it happens. Also the two "you arrived"
 * story beats that depend only on position (base and ARCA-7).
 */
export class ObjectiveTracker {
  private objective: ObjectiveView | null = null;

  private readonly host: ObjectiveHost;

  constructor(host: ObjectiveHost) {
    this.host = host;
  }

  /** After loading a save: the next objective seen is not a "just finished" one. */
  forget(): void {
    this.objective = null;
  }

  get current(): ObjectiveView | null {
    return this.objective;
  }

  /** Story flags from position + the current objective note (the HUD only touches the DOM on change). */
  update(px: number, pz: number): void {
    const { state, hud } = this.host;
    const b = worldData.base;
    if (Math.hypot(px - b.x, pz - b.z) < 12 && state.setFlag(flags.reachedBase)) {
      // The abandoned base's radio is still looping: it points at ARCA-7.
      hud.showTransmission(t('baseRadioHeader'), t('baseRadioBody'));
    }
    const w = worldData.wreck;
    if (Math.hypot(px - w.x, pz - w.z) < 16 && state.setFlag(flags.reachedWreck)) {
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('arca7Name'), description: t('arca7Description'), hints: [t('discoveryJournalHint')] });
    }
    const objective = currentObjective(state);
    const before = this.objective;
    this.objective = objective;
    if (before && before.id !== objective.id) this.host.onObjectiveDone?.(before.id);
    hud.setObjective({
      id: objective.id,
      title: t(objective.titleKey),
      detail: t(objective.detailKey),
      checklist: (objective.checklist ?? []).map((r) => ({ label: t(itemDefinitions[r.itemId].nameKey), have: r.have, need: r.need })),
    });
  }

  /** Arrow + distance on the objective card, relative to the camera. */
  updateDirection(px: number, pz: number, viewX: number, viewZ: number): void {
    const hud = this.host.hud;
    const target = this.navigationPoint(px, pz);
    if (!target) {
      hud.setObjectiveDirection(null, 0);
      return;
    }
    const d = Math.hypot(target.x - px, target.z - pz);
    if (d < ARRIVED_DISTANCE) {
      hud.setObjectiveDirection(null, 0);
      return;
    }
    hud.setObjectiveDirection(relativeBearing(Math.atan2(target.x - px, target.z - pz), viewX, viewZ), d);
  }

  /** World point the current objective is about (null = nowhere in particular). */
  targetPoint(px: number, pz: number): Point | null {
    const o = this.objective;
    if (!o?.target) return null;
    return this.locateTarget(o.target, o, px, pz);
  }

  navigationPoint(px:number,pz:number){
    const p=this.targetPoint(px,pz);
    return p?bearingPoint(this.host.state,p,px,pz):null;
  }

  private locateTarget(target: ObjectiveTarget, o: ObjectiveView, px: number, pz: number): Point | null {
    const locate = this.host.locate;
    switch (target) {
      case 'archive':return archiveTarget(this.host.state)??null;
      case 'landing':return landingTarget(this.host.state)??null;
      case 'orbit': return orbitTarget(this.host.state)??null;
      case 'garden': return garden;
      case 'glyph': return nextGlyph(this.host.state) ?? null;
      case 'wreck':
        return { x: worldData.wreck.x, z: worldData.wreck.z };
      case 'cargo': {
        const c = cargoLayout();
        return { x: c.doorX, z: c.doorZ };
      }
      case 'mesa': {
        const m = mesaLayout();
        return { x: m.x, z: m.z };
      }
      case 'base':
        return { x: worldData.base.x, z: worldData.base.z };
      case 'camp': {
        const camp = worldData.finds.find((f) => f.id === 'find-camp');
        return camp ? { x: camp.x, z: camp.z } : null;
      }
      case 'crew':
        return null;
      case 'pod':
        return locate.pod();
      case 'survivor':
        return locate.survivor();
      case 'pass':
        return locate.pass();
      case 'chawla':
        return locate.chawla();
      case 'cell':
        return locate.cell(px, pz);
      case 'survey':
        return locate.survey(px, pz);
      case 'oxygen':
        return locate.oxygen(px, pz);
      case 'luna3':
        return locate.luna3();
      case 'Anne':
        return locate.Anne();
      case 'greenhouse':
        return locate.greenhouse();
      case 'canteen':
        return locate.canteen();
      case 'free-pad':
        return this.nearestFreePad(px, pz);
      case 'resources': {
        // Nearest untouched node of something still missing from the checklist.
        const missing = new Set((o.checklist ?? []).filter((r) => r.have < r.need).map((r) => r.itemId));
        return locate.resource(missing, px, pz);
      }
    }
  }

  private nearestFreePad(px: number, pz: number): Point | null {
    let best: Point | null = null;
    let bestD = Infinity;
    for (const pad of worldData.buildPads) {
      if (this.host.state.colony.onPad(pad.id)) continue;
      const d = Math.hypot(pad.x - px, pad.z - pz);
      if (d < bestD) {
        bestD = d;
        best = { x: pad.x, z: pad.z };
      }
    }
    return best;
  }
}

import { garden } from '../../progression/garden.ts';

import {orbitTarget} from '../../progression/orbit.ts';

import {landingTarget} from '../../progression/landing.ts';

import {archiveTarget,bearingPoint} from '../../progression/archive.ts';
