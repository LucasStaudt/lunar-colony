import { podLayout } from '../world/podLayout.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { GameState } from '../core/GameState.ts';
import { createSave, type SaveData } from '../persistence/SaveSchema.ts';
import { glyphs, flags } from '../progression/objectives.ts';
import { scope } from '../progression/scope.ts';
import { wayside } from '../world/regions.ts';
import { worldData } from '../world/worldData.ts';

/**
 * Developer shortcut: `?capitulo=<nome>` starts the game at a later point of
 * the story, so new content can be tested without replaying everything.
 * The progress is built as an ordinary save (same restore path as a real
 * one) and is never written to storage, so the player's own save is safe.
 */
export const chapterNames = ['oficina', 'planicies', 'chawla', 'luna3', 'estufa', 'refeitorio', 'sinais', 'jardim', 'subsolo','orbita','pouso','colonia','nari','horizonte','polos','devorador','prismas','pedras'] as const;
// Optional activities are available independently of campaign chapter order.
import {gateOf} from '../progression/afterglow.ts';
import {chambers} from '../progression/chambers.ts';
export const activityNames=['ferro','ride','espiral','shepard','yaping','leonov','arena','capsula','volta','volta-noite','arquivo','socorro','noturna','fenda','colheita','cafe','foto','toca','garganta','cadeiras','roda','caixa','agulha','bancada','eco','flor','farol','reserva','cado','raizes','rotas','portal','lucia','eixo','inercia','mares','ninho','limite','borda','rover','mare','sonda','gruta','nivea','vespera','vidro','basalto','vigilia'] as const;
const shortcuts:readonly string[]=[...chapterNames,...activityNames];
export type ChapterName = (typeof chapterNames)[number] | (typeof activityNames)[number];

/** Everything up to and including the workshop and the upgraded Pulsador. */
const workshopFlags = [
  // The how-to cards were seen long before any of these chapters.
  flags.tipWaypoint,
  flags.tipAir,
  flags.reachedBase,
  flags.reachedWreck,
  flags.signalReceived,
  flags.cargoOpened,
  flags.hasPulsador,
  flags.heardLog,
  flags.podReached,
  flags.hatchFreed,
  flags.rescued,
  flags.survivorHome,
  flags.workshopUnlocked,
  flags.pulsadorUpgraded,
];

/** Previews of the optional stops between environments. */
const sideStop={cadeiras:'lookout',roda:'hearth',caixa:'capsule',agulha:'needle'} as const;

export function isChapter(name: string | null): name is ChapterName {
  return name !== null && shortcuts.includes(name) && (scope.wayside || !(name in sideStop));
}

export function chapterSave(name: ChapterName, playerName = ''): SaveData {
  const selected=name;
  if(name==='volta'||name==='volta-noite')name='oficina';
  if(name==='capsula')name='orbita';
  if(name==='toca')name='luna3';
  if(name in sideStop)name='refeitorio';
  if(name==='garganta')name='prismas';
  if(name==='shepard')name='jardim';
  if(name==='yaping')name='prismas';
  if(name==='ferro')name='jardim';
  if(name==='colheita'||name==='leonov'||name==='ride'||name==='espiral')name='sinais';
  if(name==='arquivo'||name==='socorro'||name==='noturna'||name==='fenda'||name==='foto')name='refeitorio';
  if(name==='cafe'||name==='bancada'||name==='eco'||name==='flor')name='refeitorio';
  if(name==='farol')name='refeitorio';
  if(name==='lucia')name='chawla';
  if(name==='portal'||name==='rotas'||name==='raizes'||name==='nivea'||name==='vespera')name='horizonte';
  if(name==='eixo'||name==='inercia'||name==='mares')name='horizonte';
  if(name==='rover'||name==='limite'||name==='borda')name='planicies';
  if(name==='ninho'||name==='arena')name='devorador';
  const explore=name==='mare'||name==='gruta'||name==='sonda';
  const far=explore||name==='horizonte'||name==='polos'||name==='vidro'||name==='basalto',nari=name==='prismas'||name==='pedras'||name==='nari'||name==='devorador'||far;
  const settled=name==='colonia'||name==='vigilia'||nari;
  const arrival=name==='pouso'||settled;
  const orbital=name==='orbita'||arrival;
  const underground=name==='subsolo'||orbital;
  if(underground)name='jardim';
  const state = new GameState();
  state.playerName = playerName;
  if (selected === 'reserva') {
    for (const flag of workshopFlags) {
      if (flag === flags.heardLog) break;
      state.setFlag(flag);
    }
    state.colony.add({ id:'chapter-relay', definitionId:'building-relay-tower', padId:'pad-relay-01', rotation:0 });
    const x=-22, z=-22;
    return createSave(state, {
      player: { x, y:terrainHeight(x,z), z, facing:-1.93 },
      pulsador: { charges:1, maxCharges:1 },
      survivor: { mode:'trapped', x:worldData.pod.x, z:worldData.pod.z },
      props:[]
    }, new Date(), {clock:{time:240,nights:0,lightSeconds:660}});
  }
  if (selected === 'cado') {
    for (const flag of workshopFlags) {
      if (flag === flags.rescued) break;
      state.setFlag(flag);
    }
    state.colony.add({ id:'chapter-relay', definitionId:'building-relay-tower', padId:'pad-relay-01', rotation:0 });
    const pod = podLayout();
    const x = pod.hatchX + 1.8*Math.sin(pod.facing);
    const z = pod.hatchZ + 1.8*Math.cos(pod.facing);
    const sx = pod.hatchX - 3.2*Math.cos(pod.facing);
    const sz = pod.hatchZ + 3.2*Math.sin(pod.facing);
    return createSave(state, {
      player: { x, y:terrainHeight(x,z), z, facing:pod.facing+Math.PI },
      pulsador: { charges:2, maxCharges:2 },
      survivor: { mode:'trapped', x:pod.x, z:pod.z },
      props: [{ id:pod.slab.id, x:sx, y:terrainHeight(sx,sz)+pod.slab.radius, z:sz }]
    }, new Date(), {clock:{time:240,nights:0,lightSeconds:660}});
  }
  for (const f of workshopFlags) state.setFlag(f);
  state.colony.add({ id: 'chapter-relay', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 0 });
  state.colony.add({ id: 'chapter-workshop', definitionId: 'building-workshop', padId: 'pad-relay-02', rotation: 0 });
  state.inventory.add('item-scrap', 4);
  state.inventory.add('item-regolith', 2);

  const base = worldData.base;
  const p = worldData.pass;
  // In the open just north of the base (clear of the buildings), facing the pass.
  let player = { x: base.x - 4, z: base.z - 11, facing: Math.atan2(p.dirX, p.dirZ) };
  if (name === 'planicies' || name === 'chawla' || name === 'luna3' || name === 'estufa' || (name === 'refeitorio' || name === 'jardim') || name === 'sinais') {
    state.setFlag(flags.passBriefed);
    state.setFlag(flags.passOpened);
    // Just through the pass, looking out over the plains.
    player = { x: p.dirX * 80, z: p.dirZ * 80, facing: Math.atan2(p.dirX, p.dirZ) };
  }
  if (name === 'luna3' || name === 'estufa' || (name === 'refeitorio' || name === 'jardim') || name === 'sinais') {
    // Guga and Lucia are home and Guga has just heard the beep.
    for (const f of [flags.campFound, flags.reachedChawla, flags.chawlaPowered, flags.crewHome, flags.luna3Heard]) state.setFlag(f);
    for (const c of worldData.chawla.cells) state.setFlag(c.flag);
    // Met the Saltadores on the way (their journal page; US-47 wake-ups pick up from here).
    state.setFlag(flags.saltadorSeen);
    if (name === 'estufa' || (name === 'refeitorio' || name === 'jardim') || name === 'sinais') {
      // The rover came along for the east legs.
      state.setFlag(flags.roverKit);
      state.setFlag(flags.roverFound);
      state.setFlag(flags.roverRepaired);
      // Anne is home with her seeds; materials for the greenhouse in the cargo.
      for (const f of [flags.surveyChawla, flags.surveyGlenn, flags.reachedModule, flags.AnneFree, flags.AnneHome]) state.setFlag(f);
      for (const o of worldData.luna3.oxygen) state.setFlag(o.flag);
      state.inventory.add('item-scrap', 2);
      state.inventory.add('item-regolith', 4);
      state.inventory.add('item-alien-gel', 2);
    }
    if ((name === 'refeitorio' || name === 'jardim') || name === 'sinais') {
      // Greenhouse up, first potatoes in the bag, Anne has asked for a canteen.
      for (const f of [flags.greenhouseUnlocked, flags.firstPlanted]) state.setFlag(f);
      state.colony.add({ id: 'chapter-greenhouse', definitionId: 'building-greenhouse', padId: 'pad-colony-03', rotation: 0 });
      state.inventory.add('item-scrap', 2);
      if ((name === 'refeitorio' || name === 'jardim')) state.inventory.add('item-potato', 5);
    }
    if ((name === 'refeitorio' || name === 'jardim')) {
      state.setFlag(flags.firstHarvest);
      state.setFlag(flags.canteenUnlocked);
      for (const g of glyphs) state.setFlag(g.id);
      state.setFlag(flags.answered);
    }
    if (name==='jardim') {
      state.colony.add({id:'chapter-canteen',definitionId:'building-canteen',padId:'pad-colony-04',rotation:0});
      state.setFlag(flags.pantryStocked);
      state.setFlag(flags.firstBreakfast);
    }
    player = { x: base.x - 4, z: base.z - 11, facing: Math.atan2(p.dirX, p.dirZ) };
  }
  if (name === 'chawla') {
    state.setFlag(flags.campFound);
    const camp = worldData.finds.find((f) => f.id === 'find-camp');
    const st = worldData.chawla;
    const cx = camp?.x ?? -16;
    const cz = camp?.z ?? -100;
    player = { x: cx, z: cz - 3, facing: Math.atan2(st.x - cx, st.z - cz) };
  }
  if(selected==='lucia'){
    state.setFlag(flags.reachedChawla);
    state.setFlag(flags.chawlaPowered);
    for(const c of worldData.chawla.cells)state.setFlag(c.flag);
    player={x:-27,z:-119,facing:Math.PI};
  }
  if(underground){
    for(const key of [garden.traced,...chimes.map(c=>c.id),garden.tuned,garden.open])state.setFlag(key);
    player={x:garden.x,z:garden.z+2.35,facing:Math.PI};
  }
  if(orbital){
    for(const p of Object.values(hollow))state.setFlag(p.flag);
    player={x:-141,z:88,facing:Math.atan2(-6,6)};
  }
  if(arrival){
    for(const p of Object.values(orbitSites))state.setFlag(p.id);
    player={x:-19,z:21.4,facing:0};
  }
  if(settled){
    for(const p of [...Object.values(lots),terminals.battery,terminals.tower])state.setFlag(p.id);
    state.gridCharge=6;
    player={x:-15.5,z:24.3,facing:Math.PI};
  }
  if(nari){
    state.setFlag(receiver.id);
    if(selected!=='prismas'&&selected!=='yaping')for(const m of mirrors)for(let n=m.turns;n>0;n--)state.setFlag(m.id+'-'+n);
    player={x:core.x+1.8,z:core.z+.36,facing:Math.atan2(-1.8,-.36)};
  }
  if(selected==='prismas'){
    player={x:core.x+1.5,z:core.z+7.42,facing:-2.17};
  }
  if(selected==='arena'){
    for(const entry of [...memories,contact])state.setFlag(entry.id);
    state.setFlag('nest-entered');
    player={x:watcher.x,z:watcher.z-2,facing:0};
  }
  if(selected==='devorador'||selected==='ninho'){
    player={x:110,z:126,facing:0};
    for(const entry of [...memories,contact])state.setFlag(entry.id);
  }
  if(selected==='pedras'){
    for(const m of [...memories,contact,watcher,core])state.setFlag(m.id);
    player={x:rain.x+.9,z:rain.z+2,facing:Math.PI};
  }
  if(far){
    for(const m of [...memories,contact,watcher,core,rain,tree])state.setFlag(m.id);
    player={x:240,z:0,facing:Math.PI/2};
  }
  if(selected==='polos'){
    for(const trial of trials)state.setFlag(trial.id);
    player={x:-7,z:-232,facing:Math.PI};
  }
  if(explore||selected==='vidro'||selected==='basalto'){
    for(const p of [...trials,...gardens,...records,south,iri])state.setFlag(p.id);
    if(selected==='basalto')for(const p of glassSites)state.setFlag(p.id);
    player=selected==='vidro'?{x:211,z:-179,facing:Math.PI}:{x:-215,z:174,facing:0};
  }
  if(explore){
    for(const p of [...glassSites,...basaltSites])state.setFlag(p.id);
    state.setFlag(flags.roverRepaired);
    if(selected==='gruta')state.setFlag(probes[0].id);
    player={x:140,z:selected==='gruta'?228:193.6,facing:0};
    if(selected==='mare'){
      for(const p of [...probes,tubes[0]])state.setFlag(p.id);
      player={x:-145,z:-228,facing:Math.PI};
    }
  }
  if(selected==='limite'||selected==='borda')player={x:164,z:-143,facing:2.29};
  if(selected==='borda')state.setFlag(flags.roverRepaired);
  if(selected==='rotas'||selected==='nivea'||selected==='vespera'){
    for(const site of ['vesper','nivea'] as const){
      state.setFlag(site);
      for(let i=0;i<3;i++)state.setFlag(site+'-site-'+i);
      state.network[site].stock=3;
    }
    state.network.crew=['moon','vesper','nivea'];
  }
  if(selected==='raizes'){
    for(let i=0;i<3;i++)state.setFlag('vesper-site-'+i);
    state.setFlag('jet-guided');
  }
  if(selected==='nivea'||selected==='vespera'){
    const gate=gateOf(selected==='nivea'?'nivea':'vesper');
    state.setFlag('jet-guided');
    player={x:gate.x,z:gate.z+2.1,facing:Math.PI};
  }
  // Between both arches, or right at the one for Véspera.
  if(selected==='portal')player={x:-21,z:12,facing:Math.PI};
  if(selected==='rotas'||selected==='raizes')player={x:gateOf('vesper').x,z:gateOf('vesper').z+2.1,facing:Math.PI};
  if(selected==='eixo'||selected==='inercia'||selected==='mares'){
    const site=chambers[selected==='eixo'?2:selected==='inercia'?0:1];
    player={x:site.x,z:site.z+2.25,facing:Math.PI};
  }
  if(selected==='rover'){
    player={x:worldData.rover.x,z:worldData.rover.z+7,facing:Math.PI};
    state.inventory.add('item-iron',3);
  }
  if(selected==='ferro'){
    // Iron in the pack and four buildings to reinforce.
    state.setFlag(flags.ironFound);
    state.setFlag(flags.suitTankUpgraded);
    state.inventory.add('item-iron',26);
    player={x:3,z:17,facing:-.6};
  }
  if(selected==='bancada')player={x:4,z:18,facing:-.98};
  if(selected==='eco')player={x:10,z:20,facing:2.55};
  if(selected==='flor')player={x:4.5,z:1,facing:-.97};
  if(selected==='volta'||selected==='volta-noite')player={x:-10,z:-53,facing:Math.atan2(16,66)};
  if(selected==='capsula'){
    state.setFlag(orbitSites.recorder.id);
    state.setFlag(orbitSites.dish.id);
    player={x:orbitSites.cargo.x,z:orbitSites.cargo.z+4.5,facing:Math.PI};
  }
  if(selected==='garganta')player={x:92,z:86,facing:Math.atan2(5,17)};
  const stop=wayside[sideStop[selected as keyof typeof sideStop]];
  if(stop)player={x:stop.x+2.5,z:stop.z+7,facing:Math.atan2(-2.5,-7)};
  if(selected==='toca')player={x:-9,z:-14,facing:-2.72};
  if(selected==='ride'||selected==='espiral'){
    state.setFlag(glyphs[0].id);
    if(selected==='espiral')state.setFlag(glyphs[1].id);
    const g=selected==='ride'?glyphs[1]:glyphs[2];
    player={x:g.x,z:g.z+10,facing:Math.PI};
  }
  if(selected==='shepard')player={x:-85,z:30,facing:-Math.PI/2};
  if(selected==='yaping')player={x:70,z:77,facing:0};
  if(selected==='leonov')player={x:139,z:-70,facing:Math.atan2(17,-6)};
  if(selected==='arquivo')player={x:22,z:-16.5,facing:2.66};
  if(selected==='socorro')player={x:22,z:1,facing:2.73};
  if(selected==='noturna')player={x:4,z:16,facing:-2};
  if(selected==='fenda')player={x:34,z:-7,facing:Math.PI};
  if(selected==='foto')player={x:7.8,z:5.3,facing:-1.14};
  if(selected==='cafe'){
    // Canteen up and potatoes stored: only the knock is missing.
    state.colony.add({id:'chapter-canteen',definitionId:'building-canteen',padId:'pad-colony-04',rotation:0});
    state.setFlag(flags.pantryStocked);
    state.inventory.remove('item-potato',5);
    player={x:7.5,z:19.6,facing:0};
  }
  if(selected==='colheita')player={x:-1,z:8,facing:Math.PI};
  if(selected==='farol')player={x:-16,z:-14,facing:Math.atan2(22,27)};
  if(selected==='vigilia'){
    state.setFlag('unlock-pulsador-3');
    state.stores.scrap=10;
    player={x:-4,z:10,facing:Math.PI};
  }
  return createSave(
    state,
    {
      player: { x: player.x, y: 0, z: player.z, facing: player.facing },
      pulsador: { charges: 2, maxCharges: 2 },
      survivor: { mode: 'idle', x: base.x, z: base.z },
      props: [],
    },
    new Date(),
    {
      ...(selected==='cafe'?{canteen:{meals:5,hungry:[],served:0}}:{}),
      ...(selected==='lucia'?{expedition:{Lucia:{x:-30,z:-126},Guga:{x:-27,z:-127}}}:{}),
      ...(state.hasFlag(flags.roverRepaired)&&!explore&&selected!=='borda'?{rover:{mode:'parked',x:24,z:10,yaw:.6}}:{}),
      ...(explore||selected==='borda'?{rover:{mode:'parked',x:player.x-4,z:player.z-1,yaw:player.facing}}:{}),
      // Mid-morning, so there is daylight to test in.
      clock: { time: selected==='volta-noite'||selected==='farol'||selected==='noturna'?780:selected==='ninho'?840:selected==='vigilia'?675:240, nights: selected==='volta-noite'||selected==='noturna'||selected==='farol'||selected==='ninho'||selected==='vigilia'?1:0, lightSeconds:660 },
      farm: name === 'sinais' ? [{state:'growing',remaining:selected==='colheita'?0:25,total:25,fertilised:false}] : [],
      // The first creature meeting stays a surprise (not pre-seen), except
      // once you have been as far as Chawla.
      creatures: { firstDone: name === 'luna3' || name === 'estufa' || (name === 'refeitorio' || name === 'jardim') || name === 'sinais', companions: selected==='vigilia'?[
        {speciesId:'saltador',rare:false,name:'Eco',role:'lookout',mode:'resident',x:6,z:12},
        {speciesId:'saltador',rare:false,name:'Faísca',role:'guard',mode:'resident',x:7,z:14}
      ]:[] },
    },
  );
}

import { garden, chimes } from '../progression/garden.ts';

import {hollow} from '../progression/hollow.ts';

import {orbitSites} from '../progression/orbit.ts';

import {lots,terminals} from '../progression/landing.ts';

import {records,south,iri} from '../progression/polar.ts';
import {tubes,probes,basaltSites,gardens,glassSites,receiver,mirrors,memories,contact,watcher,core,rain,tree,trials} from '../progression/archive.ts';
