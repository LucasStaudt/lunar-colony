import { type BuildingDefinition, buildingDefinitions } from '../colony/buildingDefinitions.ts';
import { hollow } from './hollow.ts';
import { garden } from './garden.ts';
import type { GameState } from '../core/GameState.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

/** Power cells Chawla station needs (M11). */
export const CHAWLA_CELLS = 3;

// Same coordinates for the relief, the objective arrow and the scanner.
export const glyphs = [
  { id: 'glyph-arc', x: 156, z: -76, title: 'sigilOne', body: 'signalOne' },
  { id: 'glyph-line', x: 76, z: -184, title: 'sigilTwo', body: 'signalTwo' },
  { id: 'glyph-orbit', x: -66, z: -199, title: 'sigilThree', body: 'signalThree' },
] as const;

export function nextGlyph(state: GameState) {
  if (!state.hasFlag(flags.firstPlanted)) return undefined;
  return glyphs.find(g => !state.hasFlag(g.id));
}

export function canAnswer(state: GameState, distance: number): boolean {
  return distance <= 10 && state.hasFlag(flags.firstPlanted) && !nextGlyph(state) && !state.hasFlag(flags.answered);
}

export function scanGlyph(state: GameState, x: number, z: number) {
  const g = nextGlyph(state);
  if (!g || Math.hypot(x - g.x, z - g.z) > 6) return undefined;
  state.setFlag(g.id);
  return g;
}

/** Story flags set by gameplay (stable ids, saved later). */
export const flags = {
  /** Opening: walked from the LUNA-3 crash to the abandoned base. */
  reachedBase: 'flag-reached-base',
  /** The suit-air hint has been shown (the meter starts counting). Older saves; the tip card uses tipAir. */
  airExplained: 'flag-air-explained',
  /** How-to cards already shown (each once). */
  tipWaypoint: 'flag-tip-waypoint',
  tipAir: 'flag-tip-air',
  reachedWreck: 'flag-reached-arca7',
  signalReceived: 'flag-signal-arca7',
  cargoOpened: 'flag-arca7-cargo-open',
  hasPulsador: 'unlock-pulsador',
  heardLog: 'flag-arca7-log',
  // M7: first survivor
  podReached: 'flag-pod-reached',
  hatchFreed: 'flag-pod-hatch-free',
  rescued: 'flag-ines-rescued',
  survivorHome: 'flag-ines-home',
  /** First talk at the base: Sally offers the workshop (blueprint). */
  workshopUnlocked: 'unlock-workshop',
  pulsadorUpgraded: 'unlock-pulsador-3',
  /** Meteor showers: first fragment of Earth iron picked up. */
  ironFound: 'flag-iron-found',
  /** Sally built the bigger suit tank (4 iron). */
  suitTankUpgraded: 'unlock-suit-tank',
  /** The Base Collins rover: seen, and fixed. */
  roverFound: 'flag-rover-found',
  roverRepaired: 'unlock-rover',
  // M10: beyond the crater
  /** Sally has told the player about the Komarov Pass. */
  passBriefed: 'flag-pass-briefed',
  passOpened: 'flag-pass-open',
  /** Guga and Lucia's camp on the plains (a find). */
  campFound: 'flag-find-camp',
  // M11: Chawla station, Guga and Lucia
  reachedChawla: 'flag-chawla-reached',
  chawlaPowered: 'flag-chawla-power',
  crewHome: 'flag-crew-home',
  // M12: the LUNA-3 signal, Anne
  luna3Heard: 'flag-luna3-heard',
  surveyChawla: 'flag-survey-chawla',
  surveyGlenn: 'flag-survey-glenn',
  reachedModule: 'flag-luna3-reached',
  AnneFree: 'flag-Anne-free',
  AnneHome: 'flag-Anne-home',
  // M12b: greenhouse
  greenhouseUnlocked: 'unlock-greenhouse',
  answered: 'flag-fourth-pulse',
  firstPlanted: 'flag-first-planted',
  firstHarvest: 'flag-first-harvest',
  // Canteen (card 2, Dec/2026)
  canteenUnlocked: 'unlock-canteen',
  pantryStocked: 'flag-pantry-stocked',
  firstBreakfast: 'flag-first-breakfast',
} as const;

/** Oxygen cylinders Anne needs to walk out (M12). */
export const Anne_OXYGEN = 2;

/**
 * Where an objective points. Game turns this into coordinates (some targets,
 * like "nearest resource I still need", depend on the live world).
 */
import {archiveObjective} from './archive.ts';
export type ObjectiveTarget = 'archive' | 'landing' | 'orbit' | 'garden' | 'glyph' | 'wreck' | 'resources' | 'free-pad' | 'cargo' | 'mesa' | 'pod' | 'base' | 'survivor' | 'pass' | 'camp' | 'chawla' | 'cell' | 'crew' | 'survey' | 'luna3' | 'oxygen' | 'Anne' | 'greenhouse' | 'canteen';

export interface ChecklistRow {
  readonly itemId: ItemId;
  readonly have: number;
  readonly need: number;
}

export interface ObjectiveView {
  readonly id: string;
  /** Short imperative: what to do. */
  readonly titleKey: StringKey;
  /** One line: why / how / where. */
  readonly detailKey: StringKey;
  readonly checklist?: readonly ChecklistRow[];
  readonly target?: ObjectiveTarget;
  /** Which building a "gather/build" step is about (for the HUD and the pads). */
  readonly building?: BuildingDefinition['id'];
}

/** Material checklist for a building; `ready` when everything is in the bag. */
function materials(state: GameState, def: BuildingDefinition): { rows: ChecklistRow[]; ready: boolean } {
  const rows = def.cost.map((c) => ({ itemId: c.itemId, have: Math.min(state.inventory.count(c.itemId), c.quantity), need: c.quantity }));
  return { rows, ready: rows.every((r) => r.have >= r.need) };
}

/** Gather → build, for any building. */
function buildStep(state: GameState, def: BuildingDefinition, ids: { gather: string; build: string }, keys: { gatherTitle: StringKey; gatherDetail: StringKey; buildTitle: StringKey; buildDetail: StringKey }): ObjectiveView {
  const { rows, ready } = materials(state, def);
  if (!ready) return { id: ids.gather, titleKey: keys.gatherTitle, detailKey: keys.gatherDetail, checklist: rows, target: 'resources', building: def.id };
  return { id: ids.build, titleKey: keys.buildTitle, detailKey: keys.buildDetail, checklist: rows, target: 'free-pad', building: def.id };
}

/**
 * The current objective is the first unfinished step of a short, handcrafted
 * chain (PRD: "objetivo atual" in the HUD). Pure function of the game state.
 */
export function currentObjective(state: GameState): ObjectiveView {
  const relay = buildingDefinitions['building-relay-tower'];
  const workshop = buildingDefinitions['building-workshop'];
  // The signal can only come from a relay, so it also counts as "built"
  // (keeps the chain right for saves/debug that set flags directly).
  const relayBuilt = state.colony.has(relay.id) || state.hasFlag(flags.signalReceived);
  const has = (flag: string): boolean => state.hasFlag(flag);

  // Older saves (before the opening existed) already know the base.
  if (!has(flags.reachedBase) && !has(flags.reachedWreck) && !relayBuilt) {
    return { id: 'obj-reach-base', titleKey: 'objReachBaseTitle', detailKey: 'objReachBaseDetail', target: 'base' };
  }
  if (!has(flags.reachedWreck) && !relayBuilt) {
    return { id: 'obj-reach-wreck', titleKey: 'objReachWreckTitle', detailKey: 'objReachWreckDetail', target: 'wreck' };
  }
  if (!relayBuilt) {
    return buildStep(state, relay, { gather: 'obj-gather', build: 'obj-build-relay' }, {
      gatherTitle: 'objGatherRelayTitle',
      gatherDetail: 'objGatherRelayDetail',
      buildTitle: 'objBuildRelayTitle',
      buildDetail: 'objBuildRelayDetail',
    });
  }
  if (!has(flags.signalReceived)) return { id: 'obj-wait-signal', titleKey: 'objTuningTitle', detailKey: 'objTuningDetail' };
  if (!has(flags.cargoOpened)) return { id: 'obj-investigate-signal', titleKey: 'objInvestigateTitle', detailKey: 'objInvestigateDetail', target: 'cargo' };
  if (!has(flags.hasPulsador)) return { id: 'obj-take-pulsador', titleKey: 'objTakePulsadorTitle', detailKey: 'objTakePulsadorDetail', target: 'cargo' };
  if (!has(flags.heardLog)) return { id: 'obj-reach-mesa', titleKey: 'objReachMesaTitle', detailKey: 'objReachMesaDetail', target: 'mesa' };
  // ---- M7: the first survivor
  if (!has(flags.podReached)) return { id: 'obj-find-pod', titleKey: 'objFindPodTitle', detailKey: 'objFindPodDetail', target: 'pod' };
  if (!has(flags.hatchFreed)) return { id: 'obj-free-hatch', titleKey: 'objFreeHatchTitle', detailKey: 'objFreeHatchDetail', target: 'pod' };
  if (!has(flags.rescued)) return { id: 'obj-open-pod', titleKey: 'objOpenPodTitle', detailKey: 'objOpenPodDetail', target: 'pod' };
  if (!has(flags.survivorHome)) return { id: 'obj-escort', titleKey: 'objEscortTitle', detailKey: 'objEscortDetail', target: 'base' };
  if (!has(flags.workshopUnlocked)) return { id: 'obj-talk-ines', titleKey: 'objTalkSallyTitle', detailKey: 'objTalkSallyDetail', target: 'survivor' };
  if (!state.colony.has(workshop.id)) {
    return buildStep(state, workshop, { gather: 'obj-gather-workshop', build: 'obj-build-workshop' }, {
      gatherTitle: 'objGatherWorkshopTitle',
      gatherDetail: 'objGatherWorkshopDetail',
      buildTitle: 'objBuildWorkshopTitle',
      buildDetail: 'objBuildWorkshopDetail',
    });
  }
  if (!has(flags.pulsadorUpgraded)) return { id: 'obj-upgrade', titleKey: 'objUpgradeTitle', detailKey: 'objUpgradeDetail', target: 'survivor' };
  if (!has(flags.passOpened)) return { id: 'obj-open-pass', titleKey: 'objOpenPassTitle', detailKey: 'objOpenPassDetail', target: 'pass' };
  if (!has(flags.campFound)) return { id: 'obj-follow-trail', titleKey: 'objFollowTrailTitle', detailKey: 'objFollowTrailDetail', target: 'camp' };
  if (!has(flags.reachedChawla)) return { id: 'obj-reach-chawla', titleKey: 'objReachChawlaTitle', detailKey: 'objReachChawlaDetail', target: 'chawla' };
  if (!has(flags.chawlaPowered)) {
    const cells = state.inventory.count('item-power-cell');
    const checklist = [{ itemId: 'item-power-cell' as const, have: cells, need: CHAWLA_CELLS }];
    if (cells < CHAWLA_CELLS) return { id: 'obj-chawla-cells', titleKey: 'objChawlaCellsTitle', detailKey: 'objChawlaCellsDetail', checklist, target: 'cell' };
    return { id: 'obj-chawla-door', titleKey: 'objChawlaDoorTitle', detailKey: 'objChawlaDoorDetail', checklist, target: 'chawla' };
  }
  if (!has(flags.crewHome)) return { id: 'obj-escort-crew', titleKey: 'objEscortCrewTitle', detailKey: 'objEscortCrewDetail', target: 'base' };
  // ---- M12: the LUNA-3 signal
  if (!has(flags.luna3Heard)) return { id: 'obj-beyond', titleKey: 'objBeyondTitle', detailKey: 'objBeyondDetail' };
  if (!has(flags.surveyChawla) || !has(flags.surveyGlenn)) {
    const done = (has(flags.surveyChawla) ? 1 : 0) + (has(flags.surveyGlenn) ? 1 : 0);
    return { id: `obj-triangulate-${done}`, titleKey: 'objTriangulateTitle', detailKey: done === 0 ? 'objTriangulateDetail' : 'objTriangulateDetailOne', target: 'survey' };
  }
  if (!has(flags.reachedModule)) return { id: 'obj-reach-module', titleKey: 'objReachModuleTitle', detailKey: 'objReachModuleDetail', target: 'luna3' };
  if (!has(flags.AnneFree)) {
    const tanks = state.inventory.count('item-oxygen');
    const checklist = [{ itemId: 'item-oxygen' as const, have: tanks, need: Anne_OXYGEN }];
    if (tanks < Anne_OXYGEN) return { id: 'obj-oxygen', titleKey: 'objOxygenTitle', detailKey: 'objOxygenDetail', checklist, target: 'oxygen' };
    return { id: 'obj-Anne-hatch', titleKey: 'objAnneHatchTitle', detailKey: 'objAnneHatchDetail', checklist, target: 'luna3' };
  }
  if (!has(flags.AnneHome)) return { id: 'obj-escort-Anne', titleKey: 'objEscortAnneTitle', detailKey: 'objEscortAnneDetail', target: 'base' };
  // ---- M12b: the greenhouse
  if (!has(flags.greenhouseUnlocked)) return { id: 'obj-talk-Anne', titleKey: 'objTalkAnneTitle', detailKey: 'objTalkAnneDetail', target: 'Anne' };
  const greenhouse = buildingDefinitions['building-greenhouse'];
  if (!state.colony.has(greenhouse.id)) {
    return buildStep(state, greenhouse, { gather: 'obj-gather-greenhouse', build: 'obj-build-greenhouse' }, {
      gatherTitle: 'objGatherGreenhouseTitle',
      gatherDetail: 'objGatherGreenhouseDetail',
      buildTitle: 'objBuildGreenhouseTitle',
      buildDetail: 'objBuildGreenhouseDetail',
    });
  }
  if (!has(flags.firstPlanted)) return { id: 'obj-plant', titleKey: 'objPlantTitle', detailKey: 'objPlantDetail', target: 'greenhouse' };
  const glyph = nextGlyph(state);
  if (glyph) return { id: glyph.id, titleKey: glyph.title, detailKey: 'sigilDetail', target: 'glyph' };
  if (!has(flags.answered)) return { id: 'obj-reply', titleKey: 'replyTitle', detailKey: 'replyDetail', target: 'base' };
  if (!has(flags.firstHarvest)) return { id: 'obj-grow', titleKey: 'objGrowTitle', detailKey: 'objGrowDetail', target: 'greenhouse' };
  // ---- The canteen: potatoes become meals
  const canteen = buildingDefinitions['building-canteen'];
  if (!state.colony.has(canteen.id)) {
    return buildStep(state, canteen, { gather: 'obj-gather-canteen', build: 'obj-build-canteen' }, {
      gatherTitle: 'objGatherCanteenTitle',
      gatherDetail: 'objGatherCanteenDetail',
      buildTitle: 'objBuildCanteenTitle',
      buildDetail: 'objBuildCanteenDetail',
    });
  }
  if (!has(flags.pantryStocked)) {
    const potatoes = state.inventory.count('item-potato');
    if (potatoes === 0) return { id: 'obj-harvest-food', titleKey: 'objHarvestFoodTitle', detailKey: 'objHarvestFoodDetail', target: 'greenhouse' };
    return { id: 'obj-stock-pantry', titleKey: 'objStockPantryTitle', detailKey: 'objStockPantryDetail', target: 'canteen' };
  }
  if (!has(flags.firstBreakfast)) return { id: 'obj-breakfast', titleKey: 'objBreakfastTitle', detailKey: 'objBreakfastDetail' };
  if (!has(garden.traced)) return {id:'trace',titleKey:'traceTitle',detailKey:'traceDetail',target:'base'};
  if (!has(garden.tuned)) return {id:'chimes',titleKey:'chimeTitle',detailKey:'chimeDetail',target:'garden'};
  if (!has(garden.open)) return {id:'bloom',titleKey:'bloomTitle',detailKey:'bloomDetail',target:'garden'};
  if(!has(hollow.lift.flag)) return {id:'below',titleKey:'belowTitle',detailKey:'belowDetail',target:'garden'};
  switch(orbitStep(state)){
    case 'recorder': return {id:'contact',titleKey:'belowDone',detailKey:'wreckHint',target:'orbit'};
    case 'dish': return {id:'receiver',titleKey:'dishTitle',detailKey:'dishHint',target:'orbit'};
    case 'cargo': return {id:'supply',titleKey:'podTitle',detailKey:'podHint',target:'orbit'};
    default: break;
  }
  const task=landingStep(state);
  switch(task){
    case 'salvage':{
      const cost=lots[nextBuild(state)!];
      const checklist:ChecklistRow[]=[{itemId:'item-scrap',have:state.inventory.count('item-scrap')+state.stores.scrap,need:cost.scrap}];
      if(cost.soil)checklist.push({itemId:'item-regolith',have:state.inventory.count('item-regolith')+state.stores.soil,need:cost.soil});
      return {id:'reserve',titleKey:'kitTitle',detailKey:'kitDetail',target:'landing',checklist};
    }
    case 'battery':return {id:'battery',titleKey:'bankTitle',detailKey:'bankDetail',target:'landing'};
    case 'tower':return {id:'clearance',titleKey:'clearTitle',detailKey:'clearDetail',target:'landing'};
    case undefined:return archiveObjective(state);
    default:{
      const p=lots[task];
      const checklist:ChecklistRow[]=state.hasFlag('kit-'+p.id)?[]:[
        {itemId:'item-scrap',need:p.scrap,have:p.scrap},
      ];
      if(checklist.length&&p.soil)checklist.push({itemId:'item-regolith',need:p.soil,have:p.soil});
      const titleKey=task==='solar'?'solarTitle':task==='east'?'eastTitle':task==='west'?'westTitle':'portTitle';
      return {id:task==='solar'?'linked':p.id,titleKey,detailKey:task==='solar'?'solarDetail':task==='port'?'portDetail':'roomsDetail',target:'landing',checklist};
    }
  }
}

/**
 * The building the player can raise right now on a free pad (or null).
 * Pads are generic: whatever the colony needs next goes there.
 */
export function pendingBuilding(state: GameState): BuildingDefinition | null {
  const relay = buildingDefinitions['building-relay-tower'];
  if (!state.colony.has(relay.id)) return relay;
  const workshop = buildingDefinitions['building-workshop'];
  if (state.hasFlag(flags.workshopUnlocked) && !state.colony.has(workshop.id)) return workshop;
  const greenhouse = buildingDefinitions['building-greenhouse'];
  if (state.hasFlag(flags.greenhouseUnlocked) && !state.colony.has(greenhouse.id)) return greenhouse;
  const canteen = buildingDefinitions['building-canteen'];
  if (state.hasFlag(flags.canteenUnlocked) && !state.colony.has(canteen.id)) return canteen;
  return null;
}

import {orbitStep} from './orbit.ts';

import {landingStep,lots,nextBuild} from './landing.ts';
