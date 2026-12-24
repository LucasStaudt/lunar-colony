import { achievementFlag, achievements, earned, platinum, progress } from '../progression/achievements.ts';
import type { CapsuleCollider } from '../world/collision.ts';
import {gates} from '../progression/afterglow.ts';
import {chambers} from '../progression/chambers.ts';
import { chimes, garden, playNote, bloom, tunedNotes } from '../progression/garden.ts';
import { GardenView } from '../world/GardenView.ts';
import type { GameState } from '../core/GameState.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import type { InputManager } from '../input/InputManager.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import { type ItemId, itemDefinitions, itemIds } from '../inventory/itemDefinitions.ts';
import { baseZone, buildReport, type ExpeditionSnapshot, type ReportUnlock } from '../progression/expeditionReport.ts';
import { unlockedEntries } from '../progression/journal.ts';
import { findFlags, journalEntries } from '../progression/journalEntries.ts';
import { EchoTrail } from '../world/EchoTrail.ts';
import { SignalLands } from '../world/SignalLands.ts';
import { flags, glyphs, glyphAim, nextGlyph, scanGlyph, canAnswer } from '../progression/objectives.ts';
import { mapHint, scan, scannerConfig, type SignalSource } from '../progression/signals.ts';
import { Compass } from '../ui/Compass.ts';
import { cellKey, type FieldMapModel, MAP_CELL, type MapPlace } from '../ui/fieldMap.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import { JournalView } from '../ui/JournalView.ts';
import { type StringKey, t } from '../ui/strings.ts';
import { mesaLayout } from '../world/arca7Layout.ts';
import { type FindDef, FindsView } from '../world/FindsView.ts';
import { createRocks } from '../world/rockObstacles.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { scope } from '../progression/scope.ts';
import { upgradeOf } from '../colony/upgrades.ts';
import { refuges } from '../player/refuges.ts';
import { outerOpen } from '../progression/reach.ts';
import { stops } from '../progression/wayside.ts';
import { regionAt, regionFlag, regions } from '../world/regions.ts';
import { worldData } from '../world/worldData.ts';

/** Flag set the first time the player walks into a crater. */
export function craterFlag(craterId: string): string {
  return `flag-visit-${craterId}`;
}

type FindTextKey = FindDef['kind'] | 'camp' | 'cache';
const FIND_TEXT: Record<FindTextKey, { name: StringKey; description: StringKey; map: StringKey }> = {
  probe: { name: 'probeName', description: 'probeDescription', map: 'mapProbe' },
  supply: { name: 'supplyName', description: 'supplyDescription', map: 'mapSupply' },
  marker: { name: 'markerName', description: 'markerDescription', map: 'mapMarker' },
  camp: { name: 'campName', description: 'campDescription', map: 'mapCamp' },
  cache: { name: 'cacheName', description: 'cacheDescription', map: 'mapCache' },
};

/** Text for a find: its own (`text`) when it has one, else its kind's. */
function findText(f: FindDef): (typeof FIND_TEXT)[FindTextKey] {
  return FIND_TEXT['text' in f ? f.text : f.kind];
}

export interface AnticipationHost {
  readonly player: import('../player/PlayerController.ts').PlayerController;
  driving():boolean;
  readonly state: GameState;
  readonly hud: HUD;
  readonly input: InputManager;
  readonly rings: ShockRings;
  /** Discovery ceremony (slow motion + card). */
  celebrate(model: DiscoveryModel): void;
  /** Gives items; returns how many fit. */
  giveItems(itemId: ItemId, quantity: number): number;
  addTrauma(amount: number): void;
  addSolid(capsules: readonly CapsuleCollider[]): void;
  /** Where the current objective points (drawn as a flag on the map). */
  sound(cue: import('../audio/sounds.ts').SoundCue): void;
  polarScan(x:number,z:number):boolean;
  onScan():{x:number;y:number;z:number};
  enterHollow():void;
  scanWithGuga(x: number, z: number): { x: number; z: number } | null;
  routes(x:number,z:number): import('../ui/JournalView.ts').JournalModel['routes'];
  trackRoute(id:string):void;
  objectiveTarget(): { x: number; z: number } | null;
  /** Cado on the map once rescued (null before). */
  survivorPosition(): { x: number; z: number } | null;
  /** Iron lying around, for the reinforced relay tower. */
  ironSpots(): readonly { x: number; z: number }[];
}

/**
 * M6 "antecipação": signal scanner, field journal, expedition report and the
 * optional finds. Owns its views; reads and writes GameState; Game only
 * forwards input and per-frame data.
 */
export class Anticipation {
  readonly finds = new FindsView();
  readonly trail = new EchoTrail();
  private readonly lands = new SignalLands();
  readonly gardenView = new GardenView();
  private gardenSolid = false;
  private gardenTime=0;
  private readonly compass: Compass;
  private readonly journal: JournalView;
  private readonly sources: SignalSource[];
  private readonly rocks = createRocks().filter((r) => r.radius > 1);
  private scanCooldownUntil = 0;
  private pendingNothingAt = 0;
  private expeditionStart: ExpeditionSnapshot | null = null;
  private inBase = true;
  private reports = 0;
  private visitTimer = 0;

  private readonly host: AnticipationHost;

  constructor(host: AnticipationHost) {
    this.host = host;
    this.finds.root.add(this.lands.root,this.trail.root);
    host.addSolid(this.lands.solids);
    this.compass = new Compass(host.hud.container);
    this.journal = new JournalView(host.hud.container);
    const w = worldData.wreck;
    const mesa = mesaLayout();
    this.sources = [
      { id: 'sig-arca7', x: w.x, z: w.z, foundFlag: flags.reachedWreck },
      { id: 'sig-mesa', x: mesa.x, z: mesa.z, foundFlag: flags.heardLog },
      ...worldData.finds.map((f) => ({ id: `sig-${f.id}`, x: f.x, z: f.z, foundFlag: f.flag })),
      // M7: the pod is a real place now.
      { id: 'sig-pod', x: worldData.pod.x, z: worldData.pod.z, foundFlag: flags.podReached },
    ];
  }

  /** Loading a save: finds already examined, and whether we start out on an expedition. */
  restore(px: number, pz: number): void {
    for (const f of worldData.finds) if (this.host.state.hasFlag(f.flag)) this.finds.markFound(f.id, true);
    const away = Math.hypot(px - worldData.base.x, pz - worldData.base.z) > baseZone.enterRadius;
    this.inBase = !away;
    this.expeditionStart = away ? this.snapshot() : null;
  }

  /** "E — Examinar" points for the finds. */
  interactables(): Interactable[] {
    return [
      ...worldData.finds.map(f=>({id:f.id,...FindsView.anchor(f), range:3, promptKey:'promptExamine' as const})),
      ...chimes.map(p=>({...p,y:terrainHeight(p.x,p.z)+.9,range:2.8})),
      {id:'below-door',x:garden.x,z:garden.z,y:terrainHeight(garden.x,garden.z)+.8,range:3,promptKey:'enterHollow'},
      {id:'garden-seed',x:garden.x,z:garden.z,y:terrainHeight(garden.x,garden.z)+.8,range:3,promptKey:'touchSeed'}
    ];
  }

  isFindAvailable(id: string): boolean | undefined {
    const f = worldData.finds.find((d) => d.id === id);
    return f ? !this.host.state.hasFlag(f.flag) : undefined;
  }

  /** InteractionHandler: the finds. */
  isAvailable(id: string): boolean | undefined {
    const s=this.host.state;
    if(id==='below-door')return s.hasFlag(garden.open);
    if(id==='garden-seed')return s.hasFlag(garden.tuned)&&!s.hasFlag(garden.open);
    if(chimes.some(p=>p.id===id))return s.hasFlag(garden.traced)&&!s.hasFlag(garden.tuned)&&!s.hasFlag(id);
    return this.isFindAvailable(id);
  }

  use(id: string): boolean {
    const {state,hud}=this.host;
    const bell=chimes.find(c=>c.id===id);
    if(bell){
      const result=playNote(state,id);
      if(result==='inactive')return true;
      this.host.sound(bell.cue);
      if(result==='miss') hud.showToast(t('wrongNote'),'warning');
      else {
        this.host.rings.spawn(bell.x,terrainHeight(bell.x,bell.z)+1,bell.z,0,1,0,3,.8);
        hud.showToast(result==='complete'?t('bloomDetail'):t('rightNote',{n:tunedNotes(state)}));
      }
      return true;
    }
    if(id==='below-door' && state.hasFlag(garden.open)){this.host.enterHollow();return true;}
    if(id==='garden-seed'){
      if(bloom(state)){
        this.host.sound('reply');
        this.host.celebrate({stamp:t('signalStamp'),name:t('havenTitle'),description:t('havenBody'),hints:[t('havenDetail')]});
      }
      return true;
    }
    return this.examine(id);
  }

  get journalOpen(): boolean {
    return this.journal.open;
  }

  /** Returns true if `id` was one of the finds (handled here). */
  examine(id: string): boolean {
    const f = worldData.finds.find((d) => d.id === id);
    if (!f) return false;
    const { state, hud } = this.host;
    if (!state.setFlag(f.flag)) return true;
    this.finds.markFound(f.id);
    if ('reward' in f && f.reward) {
      const given = this.host.giveItems(f.reward.itemId as ItemId, f.reward.quantity);
      if (given > 0) hud.showToast(t('toastSupply', { amount: given, item: t(itemDefinitions[f.reward.itemId as ItemId].nameKey) }));
    }
    const text = findText(f);
    this.host.celebrate({ stamp: t('discoveredStamp'), name: t(text.name), description: t(text.description), hints: [t('discoveryJournalHint')] });
    return true;
  }

  /** Discrete input + per-frame upkeep. `now` is wall-clock ms. */
  update(dt: number, elapsed: number, now: number, px: number, pz: number, facing: number, forwardX: number, forwardZ: number): void {
    const { input, state, hud } = this.host;
    this.gardenTime=elapsed;
    this.gardenView.update(state,elapsed,dt,px,pz);
    if(!this.gardenSolid&&this.gardenView.root.visible){
      this.gardenSolid=true;
      this.host.addSolid(this.gardenView.solids());
    }
    this.finds.update(dt, elapsed);
    this.lands.update(px,pz,elapsed,this.host.sound,aligned(this.host.state));
    this.trail.update(state,this.host.player,this.host.driving(),elapsed,this.host.sound);
    const target = nextGlyph(state);
    this.finds.lightGlyphs(elapsed, target?.id, state);

    const up = input.consumePress('forward'), down = input.consumePress('back');
    const confirm = input.consumePress('trackRoute');
    const wasReading = this.journal.open;
    if (input.consumePress('journal')) this.toggleJournal(px, pz, facing);
    if (this.journal.open) {
      // The game holds the mouse, so the page never gets the wheel by itself.
      const wheel = input.consumeZoom();
      if (input.consumePress('page1')) this.journal.setTab('map');
      if (input.consumePress('page2')) this.journal.setTab('logs');
      if (input.consumePress('page3')) this.journal.setTab('finds');
      if (input.consumePress('page4')) this.journal.setTab('feats');
      if (wasReading && input.pointerLocked && this.journal.currentTab === 'map') {
        if (up !== down) this.journal.moveRoute(up ? -1 : 1);
        else if (wheel) this.journal.moveRoute(Math.sign(wheel));
        if (confirm) {
          this.host.trackRoute(this.journal.selectedRoute);
          this.journal.setOpen(false);
        }
      } else if (wasReading && input.pointerLocked) {
        const held = Number(input.isDown('back')) - Number(input.isDown('forward'));
        this.journal.scroll((Number(down) - Number(up)) * 60 + held * 620 * dt + wheel * 110);
      }
      this.markTabSeen();
    } else {
      input.consumePress('page1');
      input.consumePress('page2');
      input.consumePress('page3');
      input.consumePress('page4');
    }

    const tutorial = state.hasFlag(flags.crewHome) && !state.hasFlag(flags.luna3Heard);
    const gardenScan=state.hasFlag(flags.firstBreakfast) && state.hasFlag(flags.answered) && !state.hasFlag(garden.tuned)
      && (state.hasFlag(garden.traced) ? Math.hypot(px-garden.x,pz-garden.z)<15 : Math.hypot(px-worldData.base.x,pz-worldData.base.z)<=10);
    const inRange = nearIce(state,px,pz)||(state.hasFlag(tree.id)&&tubes.some(p=>!state.hasFlag(p.id)&&Math.hypot(px-p.x,pz-Math.sign(p.z)*234)<53))||(outerOpen(state)&&glassSites.some(p=>Math.hypot(px-p.x,pz-p.z)<=6))||gardenScan || canAnswer(state, Math.hypot(px-worldData.base.x,pz-worldData.base.z)) || target && Math.hypot(target.x-px, target.z-pz) <= 6;
    if (input.consumePress('scan') && input.pointerLocked && !this.journal.open && (tutorial || inRange || now >= this.scanCooldownUntil)) {
      this.scan(now, px, pz);
    }
    if (this.pendingNothingAt > 0 && now >= this.pendingNothingAt) {
      this.pendingNothingAt = 0;
      this.compass.showNothing(now);
    }
    this.compass.update(forwardX, forwardZ, now);

    // Found sources leave the map as question marks.
    for (const s of this.sources) if (state.hasFlag(s.foundFlag)) state.scanHints.delete(s.id);

    // Fog of the field map: reveal cells around the player a few times a second.
    this.visitTimer -= dt;
    if (this.visitTimer <= 0) {
      this.visitTimer = 0.4;
      for (let dx = -12; dx <= 12; dx += MAP_CELL / 2) for (let dz = -12; dz <= 12; dz += MAP_CELL / 2) if (dx * dx + dz * dz <= 144) state.visitedCells.add(cellKey(px + dx, pz + dz));
    }

    hud.setJournalNote(!this.journal.open ? t('journalNew') : '');

    this.updateExpedition(px, pz);
    this.updateCraterVisits(px, pz);
  }

  /** First time inside a named crater: say its name (and write it on the map). */
  private updateCraterVisits(px: number, pz: number): void {
    const { state, hud } = this.host;
    for (const c of worldData.craters) {
      if (!c.name || c.id === 'crater-home') continue;
      if (Math.hypot(px - c.x, pz - c.z) > c.radius * 0.8) continue;
      if (state.setFlag(craterFlag(c.id))) hud.showToast(t('enteredCrater', { name: c.name }));
    }
  }

  // ------------------------------------------------------------ scanner

  markThreat(target:{x:number;z:number},player:{x:number;z:number},ms:number){
    const now=performance.now(),dx=target.x-player.x,dz=target.z-player.z;
    this.compass.startScan(now);
    this.compass.addEcho('intruder',Math.atan2(dx,dz),Math.round(Math.hypot(dx,dz)),now,0,ms);
  }

  private scan(now: number, px: number, pz: number): void {
    const lens=this.host.state.hasFlag('shepard-filter');
    const { state } = this.host;
    this.scanCooldownUntil = now + scannerConfig.cooldown * (lens?600:1000);
    this.compass.startScan(now);
    this.host.sound('radar');
    if(lens)this.host.rings.spawn(px,terrainHeight(px,pz)+.22,pz,0,1,0,15,1.4,{delay:.27,color:0xffc869});
    const emit=this.host.onScan();
    this.host.rings.spawn(emit.x,emit.y,emit.z,0,1,0,1.45,.34,{color:0x70ffe1});
    this.host.rings.spawn(px,terrainHeight(px,pz)+.17,pz,0,1,0,9,1.1,{delay:.14,color:0x70ffe1});
    this.host.addTrauma(0.05);
    this.pendingNothingAt = 0;
    if(this.host.polarScan(px,pz))return;
    const orbital=orbitTarget(state)??landingTarget(state)??archiveTarget(state);
    if(orbital){
      const aim=bearingPoint(state,orbital,px,pz);
      const dx=aim.x-px,dz=aim.z-pz;
      this.compass.addEcho(orbital.id,Math.atan2(dx,dz),Math.round(Math.hypot(dx,dz)),now,350,scannerConfig.echoLifetime*1000);
      return;
    }
    if(state.hasFlag(flags.firstBreakfast) && state.hasFlag(flags.answered) && !state.hasFlag(garden.tuned)){
      if(!state.hasFlag(garden.traced) && Math.hypot(px-worldData.base.x,pz-worldData.base.z)<=10){
        state.setFlag(garden.traced);
        this.host.sound('gardenSong');
        this.host.hud.showDiscovery({stamp:t('signalStamp'),name:t('traceTitle'),description:t('traceBody'),hints:[t('discoveryJournalHint')]});
        return;
      }
      if(state.hasFlag(garden.traced)){
        const dx=garden.x-px,dz=garden.z-pz,d=Math.hypot(dx,dz);
        if(d<15){
          this.gardenView.play(this.gardenTime);
          this.host.sound('gardenSong');
          this.host.hud.showToast(t('songHelp'));
        } else this.compass.addEcho('garden',Math.atan2(dx,dz),Math.round(d),now,350,scannerConfig.echoLifetime*1000);
        return;
      }
    }
    const glyph=nextGlyph(state);
    const aim=glyphAim(state,px,pz);
    const distance=glyph?Math.hypot(px-glyph.x,pz-glyph.z):Infinity;
    // A pulse from the rover or the bottom of the bowl cannot read the raised echo.
    const {player}=this.host;
    const airborne=!player.grounded&&!this.host.driving()&&player.position.y-terrainHeight(px,pz)>.8;
    const ready=glyph===glyphs[1] ? aim===glyph&&distance<=3.3 :
      glyph===glyphs[2] ? airborne&&distance<=3.5 : true;
    const mark = ready ? scanGlyph(state,px,pz) : undefined;
    if (mark) {
      this.host.sound('glyph');
      this.host.hud.showDiscovery({ stamp: t('signalStamp'), name: t(mark.title), description: t(mark.body), hints: [t('discoveryJournalHint')] });
      return;
    }
    if (canAnswer(state, Math.hypot(px-worldData.base.x,pz-worldData.base.z))) {
      state.setFlag(flags.answered);
      this.host.sound('reply');
      this.host.hud.showDiscovery({stamp:t('signalStamp'), name:t('replyTitle'), description:t('replyBody'), hints:[t('discoveryJournalHint')]});
      return;
    }
    const next = aim;
    if (next) {
      const dx=next.x-px, dz=next.z-pz;
      this.compass.addEcho(next.id, Math.atan2(dx,dz), Math.round(Math.hypot(dx,dz)), now, 350, scannerConfig.echoLifetime*1000);
      return;
    }
    const tripod = this.host.scanWithGuga(px, pz);
    if (tripod) {
      const dx = tripod.x - px, dz = tripod.z - pz;
      this.compass.addEcho('survey', Math.atan2(dx, dz), Math.round(Math.hypot(dx, dz)), now, 350, scannerConfig.echoLifetime * 1000);
      return;
    }
    const echoes = scan(this.sources, (f) => state.hasFlag(f), px, pz,scannerConfig.range*(lens?1.5:1));
    for (const e of echoes) {
      this.compass.addEcho(e.id, e.bearing, e.distance, now, e.delay * 1000, scannerConfig.echoLifetime * 1000);
      const source = this.sources.find((s) => s.id === e.id);
      if (source && !state.scanHints.has(e.id)) state.scanHints.set(e.id, mapHint(source, px, pz));
    }
    if (echoes.length === 0) this.pendingNothingAt = now + 900;
  }

  // ------------------------------------------------------------ journal

  private toggleJournal(px: number, pz: number, facing: number): void {
    if (this.journal.open) {
      this.journal.setOpen(false);
      return;
    }
    const { state } = this.host;
    const has = (f: string): boolean => state.hasFlag(f);
    const unseen = new Set(unlockedEntries(journalEntries, has).filter((e) => !state.journalSeen.has(e.id)).map((e) => e.id));
    this.journal.setOpen(true, {
      routes: this.host.routes(px,pz),
      map: this.mapModel(px, pz, facing),
      logs: unlockedEntries(journalEntries, has, 'logs'),
      finds: unlockedEntries(journalEntries, has, 'finds'),
      feats: { list: achievements.map((a) => ({ a, done: earned(state, a), ...progress(state, a) })), platinum: has(achievementFlag(platinum.id)) },
      unseen,
    });
    this.markTabSeen();
  }

  /** Pages on the tab being looked at count as seen (the highlight stays until reopened). */
  /** Controller: LB/RB turn the pages. */
  turnPage(step: -1 | 1): void {
    const order = ['map', 'logs', 'finds', 'feats'] as const;
    this.journal.setTab(order[(order.indexOf(this.journal.currentTab) + step + order.length) % order.length]!);
    this.markTabSeen();
  }

  private markTabSeen(): void {
    const tab = this.journal.currentTab;
    if (tab === 'map' || tab === 'feats') return;
    const { state } = this.host;
    for (const e of unlockedEntries(journalEntries, (f) => state.hasFlag(f), tab)) state.journalSeen.add(e.id);
  }

  private mapModel(px: number, pz: number, facing: number): FieldMapModel {
    const { state } = this.host;
    const has = (f: string): boolean => state.hasFlag(f);
    const w = worldData.wreck;
    const places: MapPlace[] = [{ x: worldData.base.x, z: worldData.base.z, label: t('baseName'), kind: 'base' }];
    if(has(upgradeOf('building-relay-tower')))for(const f of this.host.ironSpots())places.push({x:f.x,z:f.z,label:'Fe',kind:'find'});
    if(has(flags.reachedBase))for(const r of refuges)if(!r.needs||has(r.needs))places.push({x:r.x,z:r.z,label:t('mapAir'),kind:'beacon'});
    if(has(flags.passOpened)&&!has(flags.roverRepaired))places.push({...worldData.rover,label:t('repairMap'),kind:'wreck'});
    if(has(tree.id))for(const g of gates)places.push({...g,label:t(g.key),kind:'beacon'});
    if(has(tree.id))for(const site of chambers){
      places.push({...site,label:(has(site.id)?'✓ ':'')+t(site.key),kind:has(site.id)?'find':'beacon'});
    }
    if(has(receiver.id))places.push({...core,label:'Yaping',kind:'beacon'});
    if(has(contact.id)&&!has(watcher.id))places.push({...nestMouth,label:t('nestName'),kind:'beacon'});
    if(outerOpen(state))for(const p of [...glassSites,...basaltSites])places.push({...p,label:(has(p.id)?'✓ ':'')+t(p.key),kind:'beacon'});
    if(has(tree.id)){
      for(const p of probes)places.push({...p,label:(has(p.id)?'✓ ':'')+t(p.key),kind:'wreck'});
      for(const p of tubes)if(has(p.id))places.push({...p,label:t(p.key),kind:'find'});
      places.push({x:ice.x,z:ice.z,label:t('iceMap'),kind:'beacon'});
      if(has(south.id))places.push({...south,label:t('pipesMap'),kind:'beacon'});
      for(const p of trials)places.push({...p,label:(has(p.id)?'✓ ':'')+t(p.key),kind:'beacon'});
      for(const p of gardens)if(has(p.id))places.push({...p,label:t('mapAir'),kind:'beacon'});
    }
    if(has(lots.port.id))places.push({...lots.port,label:t('mapPort'),kind:'base'});
    if(has(flags.survivorHome))places.push({x:-4,z:14,label:t('crewLog'),kind:'base'});
    if(has(orbitSites.recorder.id))places.push({...orbitSites.recorder,label:'LUNA-2',kind:'wreck'});
    if(has(orbitSites.dish.id))places.push({...orbitSites.dish,label:'LUNA-1',kind:'beacon'});
    if (has(flags.reachedWreck)) places.push({ x: w.x, z: w.z, label: t('mapArca'), kind: 'wreck' });
    const mesa = mesaLayout();
    if (has(flags.heardLog) || has(flags.reachedWreck)) places.push({ x: mesa.x, z: mesa.z, label: t('mapMesa'), kind: 'rock' });
    if (has(flags.heardLog)) {
      if (has(flags.podReached)) places.push({ x: worldData.pod.x, z: worldData.pod.z, label: t('mapPodFound'), kind: 'find' });
      else places.push({ x: worldData.arca7.podBeacon.x, z: worldData.arca7.podBeacon.z, label: t('mapPod'), kind: 'beacon' });
    }
    // Colony buildings on their pads.
    for (const pad of worldData.buildPads) {
      const placed = state.colony.onPad(pad.id);
      if (placed) places.push({ x: pad.x, z: pad.z, label: t(placed.definitionId === 'building-workshop' ? 'workshopName' : 'relayName'), kind: 'base' });
    }
    if (scope.wayside) for (const s of stops) if (has(s.id)) places.push({ x: s.x, z: s.z, label: t(s.titleKey), kind: 'find' });
    for (const f of worldData.finds) if (has(f.flag)) places.push({ x: f.x, z: f.z, label: t(findText(f).map), kind: 'find' });
    const ines = this.host.survivorPosition();
    if(has(garden.open)){
      places.push({...garden,label:t('mapAir'),kind:'beacon'});
      for(const g of glyphs)places.push({...g,label:t('mapAir'),kind:'beacon'});
    }
    if (ines) places.push({ x: ines.x, z: ines.z, label: t('mapSally'), kind: 'person' });
    return {
      expanded: has(flags.passOpened),
      surveyed: has(tree.id)||has(findFlags.marker),
      visited: state.visitedCells,
      places,
      regions: regions.map((r) => ({ ...r, label: t(r.nameKey), known: has(regionFlag(r.id)), here: regionAt(px, pz) === r.id })),
      hints: [...state.scanHints.values()],
      player: { x: px, z: pz, facing },
      trench: { x1: w.x - Math.sin(w.heading) * w.trenchLength, z1: w.z - Math.cos(w.heading) * w.trenchLength, x2: w.x, z2: w.z },
      rocks: this.rocks,
      scaleLabel: t('mapScale'),
      craterLabels: worldData.craters
        .filter((c) => c.name && (has(findFlags.marker) || c.id === 'crater-home' || has(craterFlag(c.id))))
        .map((c) => ({ x: c.x, z: c.z, radius: c.radius, label: t('craterName', { name: c.name ?? '' }) })),
      objective: this.host.objectiveTarget(),
      objectiveLabel: t('mapObjective'),
    };
  }

  // ------------------------------------------------------------ expedition report

  private snapshot(): ExpeditionSnapshot {
    const { state } = this.host;
    const items: Record<string, number> = {};
    for (const id of itemIds) items[id] = state.inventory.count(id);
    return { items, flags: state.flagSnapshot() };
  }

  private updateExpedition(px: number, pz: number): void {
    const d = Math.hypot(px - worldData.base.x, pz - worldData.base.z);
    if (this.inBase && d > baseZone.leaveRadius) {
      this.inBase = false;
      this.expeditionStart = this.snapshot();
    } else if (!this.inBase && d < baseZone.enterRadius) {
      this.inBase = true;
      const start = this.expeditionStart;
      this.expeditionStart = null;
      if (start) this.showReport(start, this.snapshot());
    }
  }

  private showReport(before: ExpeditionSnapshot, after: ExpeditionSnapshot): void {
    const finds: ReportUnlock[] = journalEntries.filter((e) => e.tab === 'finds').map((e) => ({ flag: e.flag, label: t(e.titleKey) }));
    const logs: ReportUnlock[] = journalEntries.filter((e) => e.tab === 'logs').map((e) => ({ flag: e.flag, label: t(e.titleKey) }));
    const unlocks: ReportUnlock[] = [
      { flag: flags.hasPulsador, label: t('unlockPulsador') },
      { flag: flags.signalReceived, label: t('unlockRadio') },
      { flag: findFlags.marker, label: t('unlockMap') },
    ];
    const report = buildReport(before, after, finds, unlocks);
    const newLogs = buildReport(before, after, logs, [])?.discovered.length ?? 0;
    if (!report && newLogs === 0) return;
    this.reports++;
    const rows: { label: string; value: string }[] = [];
    const brought = (report?.broughtBack ?? []).map((r) => `+${r.amount} ${t(itemDefinitions[r.itemId as ItemId].nameKey).toLowerCase()}`).join(' · ');
    rows.push({ label: t('reportBrought'), value: brought || t('reportNothing') });
    if (report && report.discovered.length > 0) rows.push({ label: t('reportDiscovered'), value: report.discovered.join(', ') });
    if (newLogs > 0) rows.push({ label: t('reportLogs'), value: t('reportLogsValue', { n: newLogs }) });
    if (report && report.unlocked.length > 0) rows.push({ label: t('reportUnlocked'), value: report.unlocked.join(', ') });
    this.host.hud.showReport({ title: t('reportHeader', { n: this.reports }), rows });
  }
}


import {orbitTarget,orbitSites} from '../progression/orbit.ts';

import {landingTarget,lots} from '../progression/landing.ts';

import {aligned,bearingPoint,archiveTarget,contact,watcher,nestMouth,tubes,probes,glassSites,basaltSites,trials,tree,gardens,core,receiver} from '../progression/archive.ts';

import {nearIce,ice,south} from '../progression/polar.ts';
