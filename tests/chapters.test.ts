import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterNames, chapterSave, isChapter } from '../src/app/chapters.ts';
import { GameState } from '../src/core/GameState.ts';
import { applySave, parseSave } from '../src/persistence/SaveSchema.ts';
import { currentObjective, glyphs, scanGlyph, canAnswer, flags } from '../src/progression/objectives.ts';

const expected = { oficina: 'obj-open-pass', planicies: 'obj-follow-trail', chawla: 'obj-reach-chawla', luna3: 'obj-triangulate-0', estufa: 'obj-talk-Anne', refeitorio: 'obj-build-canteen', sinais: 'glyph-arc', jardim:'trace', subsolo:'below',orbita:'contact',pouso:'linked',colonia:'settled' } as const;

test('every chapter is a valid save that lands on the right objective', () => {
  for (const name of chapterNames) {
    const parsed = parseSave(JSON.stringify(chapterSave(name, 'Lucas')));
    assert.ok(parsed.ok, name);
    const state = new GameState();
    applySave(state, parsed.data);
    assert.equal(currentObjective(state).id, expected[name], name);
    assert.equal(state.playerName, 'Lucas');
    assert.equal(parsed.data.world.pulsador.maxCharges, 2);
  }
});

test('only known chapter names are accepted', () => {
  assert.equal(isChapter('chawla'), true);
  assert.equal(isChapter('saltador'), false);
  assert.equal(isChapter(null), false);
});


test('the telescope sequence requires three nearby scans in order', () => {
  const state = new GameState();
  assert.equal(scanGlyph(state, 22, -18), undefined);
  applySave(state, chapterSave('sinais'));
  assert.equal(scanGlyph(state, 0, 0), undefined);
  assert.equal(scanGlyph(state, glyphs[1].x, glyphs[1].z), undefined);
  assert.equal(canAnswer(state,0),false);
  assert.equal(state.hasFlag(flags.firstHarvest),false);
  for (const g of glyphs) {
    assert.equal(currentObjective(state).id, g.id);
    assert.equal(scanGlyph(state, g.x, g.z)?.id, g.id);
    assert.equal(scanGlyph(state, g.x, g.z), undefined);
  }
  assert.equal(currentObjective(state).id, 'obj-reply');
  assert.equal(canAnswer(state,11),false);
  assert.equal(canAnswer(state,10),true);
  state.setFlag(flags.answered);
  assert.equal(canAnswer(state,0),false);
  assert.equal(currentObjective(state).id,'obj-grow');
});


import {playNote, bloom, garden, tunedNotes} from '../src/progression/garden.ts';

test('Shepard keeps correct notes and opens once after the sequence',()=>{
  const s=new GameState();
  applySave(s, chapterSave('jardim'));
  assert.equal(playNote(s,'chime-two'),'inactive');
  assert.equal(bloom(s),false);
  s.setFlag(garden.traced);
  assert.equal(currentObjective(s).id,'chimes');
  assert.equal(playNote(s,'chime-two'),'note');
  assert.equal(playNote(s,'chime-three'),'miss');
  assert.equal(tunedNotes(s),1);
  assert.equal(playNote(s,'chime-one'),'note');
  assert.equal(playNote(s,'chime-three'),'complete');
  assert.equal(currentObjective(s).id,'bloom');
  assert.equal(bloom(s),true);
  assert.equal(bloom(s),false);
  assert.equal(currentObjective(s).id,'below');
});



import { destination, hollow, interactBelow } from '../src/progression/hollow.ts';
import { Pulsador } from '../src/tools/Pulsador.ts';
import { t, setLocale } from '../src/ui/strings.ts';

test('the cave needs both samples, a live scan and first contact, in order',()=>{
  const state=new GameState();
  const data=chapterSave('subsolo');
  applySave(state,data);
  const act=(site:keyof typeof hollow,q=false)=>interactBelow(state,hollow[site].x,hollow[site].z,q);
  assert.equal(act('keeper',true),undefined);
  assert.equal(act('east'),undefined);
  assert.equal(act('henrique'),'henrique');
  assert.equal(act('east'),'east');
  assert.equal(act('east'),undefined);
  assert.equal(act('gabriel'),undefined);
  assert.equal(act('lift'),'lift');
  assert.equal(currentObjective(state).id,'below');
  const parsed=parseSave(JSON.stringify({...data,flags:[...state.flagSnapshot()]}));
  assert.ok(parsed.ok);
  const restored=new GameState();
  applySave(restored,parsed.data);
  assert.equal(destination(restored,0,0),'west');
  assert.equal(act('west'),'west');
  assert.equal(act('shoal'),undefined);
  assert.equal(act('shoal',true),'shoal');
  assert.equal(act('gabriel'),'gabriel');
  assert.equal(act('keeper',true),'keeper');
  assert.equal(act('lift'),'lift');
  assert.equal(currentObjective(state).id,'contact');
  const p=new Pulsador();
  p.tryPulseJump();
  p.update(.34,true,true);
  assert.equal(p.charges,0);
  p.update(.01,true,true);
  assert.equal(p.charges,1);
});

test('six distinct lunar characters and Houston control in both locales',()=>{
  for(const locale of ['pt-BR','en'] as const){
    setLocale(locale);
    const names=[t('sallyName'),t('LuciaName'),t('AnneName'),t('GugaName'),t('henriqueTitle').split(' ')[0],t('gabrielTitle').split(' ')[0]];
    assert.deepEqual(names,['Cado','Lucia','Anne','Guga','Henrique','Gabriel']);
    assert.match(t('introCall'),/HOUSTON/);
    assert.match(t('labTwo'),/HOUSTON/);
  }
  setLocale('pt-BR');
});



import {orbitStep,completeStep,signalStrength} from '../src/progression/orbit.ts';
import {newSuitAir,tickAir} from '../src/player/suitAir.ts';
import {createSave} from '../src/persistence/SaveSchema.ts';

test('orbital chapter resumes in order and cannot duplicate the delivery',()=>{
  const state=new GameState();
  applySave(state,chapterSave('subsolo'));
  assert.equal(completeStep(state,'recorder'),false);
  const save=chapterSave('orbita');
  applySave(state,save);
  assert.equal(completeStep(state,'dish'),false);
  for(const step of ['recorder','dish','cargo'] as const){
    assert.equal(orbitStep(state),step);
    assert.ok(completeStep(state,step));
    const loaded=parseSave(JSON.stringify(createSave(state,save.world)));
    assert.ok(loaded.ok);
    applySave(state,loaded.data);
    assert.equal(completeStep(state,step),false);
  }
  assert.equal(currentObjective(state).id,'linked');
});
test('tracking requires a sustained signal and loses strength off target',()=>{
  assert.equal(signalStrength(.2,.3,1),0);
  assert.equal(signalStrength(0,.04,1.25),1);
  assert.ok(signalStrength(0,.01,.6)<1);
});
test('the LUNA-1 recycler saves 20 percent of sprint air only',()=>{
  const air=newSuitAir(100);
  tickAir(air,10,false,true,true);
  assert.equal(air.air,88);
  tickAir(air,10,false,false,true);
  assert.equal(air.air,78);
});



import {landingStep,landingTarget,finishWork,grid,terminals,supplyRate} from '../src/progression/landing.ts';
test('power, twelve beds and runway are required for landing, including after reload',()=>{
  const state=new GameState(),save=chapterSave('pouso');
  applySave(state,save);
  for(const step of ['solar','battery','east','west','port','tower']){
    assert.equal(landingStep(state),step);
    if(step!=='tower')assert.equal(finishWork(state,terminals.tower.id),false);
    assert.ok(finishWork(state,landingTarget(state)!.id));
    const parsed=parseSave(JSON.stringify(createSave(state,save.world)));
    assert.ok(parsed.ok);applySave(state,parsed.data);
  }
  assert.equal(currentObjective(state).id,'settled');
  assert.equal(state.inventory.count('item-scrap'),1);
  assert.equal(state.inventory.count('item-regolith'),0);
  assert.deepEqual(grid(state),{beds:12,capacity:6,load:6,ready:true});
  assert.equal(finishWork(state,terminals.tower.id),false);
  assert.equal(supplyRate(0),0);
  assert.equal(supplyRate(1),6);
});
test('limited reserves cover missing building materials without duplicating stock',()=>{
  const state=new GameState();
  applySave(state,chapterSave('pouso'));
  state.inventory.remove('item-scrap',8);
  state.inventory.remove('item-regolith',6);
  let kits=0;
  for(let i=0;i<10;i++){
    if(landingStep(state)==='salvage')kits++;
    assert.ok(finishWork(state,landingTarget(state)!.id));
  }
  assert.equal(kits,4);assert.equal(currentObjective(state).id,'settled');
  assert.equal(state.inventory.count('item-scrap'),0);
});



import {advancePower} from '../src/progression/landing.ts';
test('solar charge persists, does not grow at night and can support an entire night',()=>{
  const state=new GameState(),save=chapterSave('pouso');
  applySave(state,save);
  finishWork(state,landingTarget(state)!.id);
  assert.equal(advancePower(state,30,0),false);
  assert.equal(state.gridCharge,0);
  advancePower(state,4.5,1);
  const loaded=new GameState();
  applySave(loaded,createSave(state,save.world));
  assert.equal(loaded.gridCharge,3);
  assert.ok(advancePower(loaded,4.5,1));
  for(let i=0;i<3;i++)finishWork(loaded,landingTarget(loaded)!.id);
  advancePower(loaded,420,0);
  assert.ok(loaded.gridCharge>0&&loaded.gridCharge<2);
  advancePower(loaded,120,1);
  assert.equal(loaded.gridCharge,6);
});


import {work,route,readStores} from '../src/colony/shifts.ts';
import {newFarm,plant} from '../src/colony/farm.ts';
test('Anne only tends one vacant bed and preserves the first manual harvest',()=>{
  const state=new GameState(),beds=newFarm();
  applySave(state,chapterSave('sinais'));
  plant(beds[3]!,true);
  const manual={...beds[3]};
  work(state,75,beds);
  assert.deepEqual(beds[3],manual);
  assert.equal(state.stores.bed,2);
  assert.equal(state.stores.food,9);
  assert.equal(state.hasFlag(flags.firstHarvest),false);
  assert.equal(beds[0]?.state,'empty');
});
test('no crew member claims a planted bed or produces before rescue',()=>{
  const state=new GameState(),beds=newFarm();
  for(const b of beds)plant(b,false);
  work(state,100,beds);
  assert.equal(state.stores.scrap,0);
  applySave(state,chapterSave('sinais'));
  work(state,100,beds);
  assert.equal(state.stores.bed,-1);
  assert.equal(state.stores.food,0);
});
test('work is bounded, a long skip matches short steps, stock survives a save',()=>{
  const save=chapterSave('colonia'),state=new GameState(),other=new GameState();
  for(const s of [state,other])applySave(s,save);
  const beds=newFarm();work(state,420,newFarm());
  for(let i=0;i<420;i++)work(other,1,beds);
  assert.deepEqual(state.stores,other.stores);
  assert.equal(state.stores.iron,10);
  const parsed=parseSave(JSON.stringify(createSave(state,save.world)));
  assert.ok(parsed.ok);const loaded=new GameState();applySave(loaded,parsed.data);
  assert.deepEqual(loaded.stores,state.stores);
  assert.equal(readStores({bed:NaN,food:1000}).food,32);
});
test('each pair takes a break, works both posts and sleeps at night',()=>{
  for(let i=0;i<12;i++){
    const turns=Array.from({length:6},(_,j)=>route(i,j*32+15));
    assert.equal(turns.filter(r=>r.chat).length,1);
    assert.equal(turns.filter(r=>!r.chat&&!r.rest).length,2);
    assert.ok(route(i,690).rest);
  }
});

