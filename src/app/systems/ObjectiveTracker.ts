import type { GameState } from '../../core/GameState.ts';
import { type ItemId, itemDefinitions } from '../../inventory/itemDefinitions.ts';
import { currentObjective, flags, glyphAim, type ObjectiveTarget, type ObjectiveView } from '../../progression/objectives.ts';
import { relativeBearing } from '../../progression/signals.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';
import { cargoLayout, mesaAim } from '../../world/arca7Layout.ts';
import { antennaPoint } from '../../world/structureLayout.ts';
import { worldData } from '../../world/worldData.ts';

type Point = { x: number; z: number };
type Detour = Pick<ObjectiveView,'id'|'titleKey'|'detailKey'> & {point:Point; done?:string};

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
  hopper(x:number,z:number):Point|null;
  iron(x:number,z:number):Point|null;
  /** Nearest untouched node of any of these items. */
  resource(items: ReadonlySet<ItemId>, x: number, z: number): Point | null;
}

export interface ObjectiveHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly locate: ObjectiveLocator;
  playerHeight(): number;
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
  private pin = 'story';
  private detour?: Detour;
  private job?: Contract;

  private jobPoint(job:Contract,x:number,z:number){
    return job===contracts[0]?this.host.locate.hopper(x,z):this.host.locate.greenhouse();
  }

  private jobTitle(job:Contract){
    return t(job.key)+' · '+progressOf(this.host.state,job)+'/'+job.goal;
  }

  private detours() {
    const state = this.host.state;
    const items: Detour[] = [];
    const open = state.hasFlag(flags.passOpened);
    for (const f of worldData.finds) {
      if (state.hasFlag(f.flag) || (!open && Math.hypot(f.x, f.z) > worldData.boundsRadius)) continue;
      const kind = 'text' in f ? f.text : f.kind;
      const titleKey = ({probe:'mapProbe', marker:'mapMarker', supply:'mapSupply', camp:'mapCamp', cache:'mapCache'} as const)[kind];
      const detailKey = 'reward' in f ? 'routeScrap' : kind === 'marker' ? 'routeSurvey' : 'routeInspect';
      items.push({id:f.id, titleKey, detailKey, point:f, done:f.flag});
    }
    if (outerOpen(state)) {
      for (const p of [...glassSites, ...basaltSites]) if (!state.hasFlag(p.id)) items.push({id:p.id, point:p, done:p.id, titleKey:p.key, detailKey:p.detail});
    }
    if (state.hasFlag(tree.id)) {
      for(const g of gates)items.push({id:g.id,point:g,titleKey:g.key,detailKey:g.detail});
      for (const site of chambers) {
        if (!state.hasFlag(site.id)) items.push({id:site.id,point:site,done:site.id,titleKey:site.key,detailKey:site.detail});
      }
      if (!recorded(state)) items.push({id:'ice-song', point:ice, done:records[0].id, titleKey:'northTitle', detailKey:'northDetail'});
      // A cave shows up once its probe has told about it.
      tubes.forEach((p,i) => {
        if (state.hasFlag(probes[i]!.id) && !state.hasFlag(p.id)) items.push({id:p.id, point:p, done:p.id, titleKey:p.key, detailKey:'trailGuide'});
      });
      for (const p of [...probes, ...trials, ...(scope.cuttings ? gardens : [])]) {
        if (!state.hasFlag(p.id)) items.push({id:p.id, point:p, done:p.id, titleKey:p.key,
          detailKey:'detail' in p ? p.detail : 'plantCutting'});
      }
    }
    return items;
  }

  /** Compute destinations only when opening the journal. The story keeps progressing independently. */
  routes(px:number, pz:number) {
    const state = this.host.state;
    const story = currentObjective(state);
    const storyPoint = story.target ? this.locateTarget(story.target, story, px, pz) : null;
    const options = this.detours().filter(d => !storyPoint || Math.hypot(d.point.x-storyPoint.x,d.point.z-storyPoint.z)>1);
    const routes = options.map(d => ({id:d.id, title:t(d.titleKey), point:d.point, hint:t(d.detailKey)}));
    routes.sort((a,b) => Math.hypot(a.point.x-px,a.point.z-pz)-Math.hypot(b.point.x-px,b.point.z-pz));
    if (story.id !== 'obj-rover' && state.hasFlag(flags.passOpened) && !state.hasFlag(flags.roverRepaired)) {
      const repair = this.repairRoute(px,pz);
      routes.unshift({id:'rover',title:t('repairTitle'),hint:t(repair.detailKey),
        point:(repair.target && this.locateTarget(repair.target,repair,px,pz)) || worldData.rover});
    }
    const jobs=scope.contracts&&state.hasFlag(tree.id)?contracts.filter(job=>!state.hasFlag(job.id)).map(job=>({
      id:job.id,title:this.jobTitle(job),hint:t(job.detail),point:this.jobPoint(job,px,pz)
    })):[];
    return {pin:this.pin, choices:[
      {id:'story', title:t(story.titleKey), hint:t(story.detailKey), point:storyPoint},
      {id:'free', title:t('routeFree'), hint:t('routeFreeHint'), point:null},
      ...jobs,...routes
    ]};
  }

  selectRoute(id:string) {
    this.detour = this.detours().find(d=>d.id===id);
    const state=this.host.state;
    this.job=contracts.find(job=>scope.contracts&&state.hasFlag(tree.id)&&id===job.id&&!state.hasFlag(id));
    this.pin = (this.job || this.detour || id==='rover' || id==='free') ? id : 'story';
  }

  private campaignId='';
  toggleRover(){
    const {state,hud}=this.host;
    if(!state.hasFlag(flags.passOpened)||state.hasFlag(flags.roverRepaired))return;
    this.selectRoute(this.pin==='rover' ? 'story' : 'rover');
    hud.showToast(t(this.pin==='rover'?'roverPinned':'roverBack'));
  }
  private repairRoute(px:number,pz:number):ObjectiveView{
    const {state,locate}=this.host;
    const checklist=roverCost(state).map(c=>({itemId:c.itemId,have:Math.min(c.quantity,state.inventory.count(c.itemId)),need:c.quantity}));
    const missing=(key:ItemId)=>checklist.some(r=>r.itemId===key&&r.have<r.need);
    const iron=missing('item-iron'),scrap=missing('item-scrap');
    const found=state.hasFlag(flags.roverFound);
    let target:ObjectiveTarget|undefined='rover';
    let detailKey:ObjectiveView['detailKey']=found?'repairReady':'repairSearch';
    if(found&&iron&&locate.iron(px,pz)){
      target='iron';detailKey='repairIron';
    }else if(found&&scrap){
      target='resources';detailKey='repairScrap';
    }else if(found&&iron){
      target=undefined;detailKey='repairWait';
    }
    return {id:'rover-repair',titleKey:'repairTitle',detailKey,checklist,target};
  }
  private objective: ObjectiveView | null = null;

  private readonly host: ObjectiveHost;

  constructor(host: ObjectiveHost) {
    this.host = host;
  }

  /** After loading a save: the next objective seen is not a "just finished" one. */
  forget(): void {
    this.objective = null;
    this.selectRoute('story');this.campaignId='';
  }

  get current(): ObjectiveView | null {
    return this.objective;
  }

  /** Story flags from position + the current objective note (the HUD only touches the DOM on change). */
  update(px: number, pz: number): void {
    const { state, hud } = this.host;
    const w = worldData.wreck;
    if (Math.hypot(px - w.x, pz - w.z) < 16 && state.setFlag(flags.reachedWreck)) {
      // Straight to the ship without calling Anne first: the suit clock still starts.
      state.setFlag(flags.reachedBase);
    }
    const story=currentObjective(state);
    if(this.campaignId&&this.campaignId!==story.id)this.host.onObjectiveDone?.(this.campaignId);
    this.campaignId=story.id;
    // Cadó speaks once Guga is done, so neither line eats the other.
    if(story.id==='obj-rover'&&!hud.cardBusy&&state.setFlag(flags.roverKit)){
      hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`,t('roverCall'),undefined,'instant',()=>!state.hasFlag(flags.roverRepaired));
    }
    if ((gates.some(g=>g.id===this.pin) && story.id===this.pin) || (this.job&&state.hasFlag(this.job.id)) || (this.pin==='rover' && state.hasFlag(flags.roverRepaired)) ||
        (this.detour?.done && state.hasFlag(this.detour.done))) this.selectRoute('story');
    let objective = story;
    if(this.job)objective={id:this.job.id,titleKey:this.job.key,detailKey:this.job.detail};
    else if (this.pin==='rover') objective=this.repairRoute(px,pz);
    else if (this.pin==='free') objective={id:'free',titleKey:'routeFree',detailKey:'routeFreeHint'};
    else if (this.detour) objective=this.detour;
    this.objective=objective;
    hud.setObjective({
      id: objective.id,
      title: this.job?this.jobTitle(this.job):t(objective.titleKey),
      detail: this.pin==='free' ? '' : t(objective.detailKey),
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
    if(this.job)return this.jobPoint(this.job,px,pz);
    if (this.detour) return this.detour.point;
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
      case 'iron':return locate.iron(px,pz);
      case 'rover':return worldData.rover;
      case 'archive':return archiveTarget(this.host.state)??null;
      case 'landing':return landingTarget(this.host.state)??null;
      case 'orbit': return orbitTarget(this.host.state)??null;
      case 'garden': return garden;
      case 'glyph': return glyphAim(this.host.state,px,pz) ?? null;
      case 'wreck':
        return { x: worldData.wreck.x, z: worldData.wreck.z };
      case 'cargo': {
        const c = cargoLayout();
        return { x: c.doorX, z: c.doorZ };
      }
      case 'antenna': return antennaPoint();
      case 'mesa': return mesaAim(px, this.host.playerHeight(), pz);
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
        if(o.id==='rover-repair')return locate.resource(new Set(['item-scrap']),px,pz);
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

import {scope} from '../../progression/scope.ts';
import {gates,contracts,progressOf,type Contract} from '../../progression/afterglow.ts';
import {chambers} from '../../progression/chambers.ts';
import {outerOpen} from '../../progression/reach.ts';
import {glassSites,basaltSites,archiveTarget,bearingPoint,probes,tubes,trials,tree,gardens} from '../../progression/archive.ts';

import {ice,recorded,records} from '../../progression/polar.ts';
import {roverCost} from './RoverSystem.ts';
