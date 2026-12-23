import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chapterSave} from '../src/app/chapters.ts';
import {GameState} from '../src/core/GameState.ts';
import {applySave} from '../src/persistence/SaveSchema.ts';
import {aligned,archiveTarget,mirrors} from '../src/progression/archive.ts';
import {currentObjective,flags} from '../src/progression/objectives.ts';
import {iri,south} from '../src/progression/polar.ts';
import {worldData} from '../src/world/worldData.ts';

const load=(name:Parameters<typeof chapterSave>[0])=>{
  const s=new GameState();
  applySave(s,chapterSave(name));
  return s;
};

// Playtest 23/12: people quit when the story sent them from one end of the map to the other.
test('after the tree every story objective stays at Collins',()=>{
  const s=load('horizonte');
  const home=()=>{
    const p=archiveTarget(s);
    if(p)assert.ok(Math.hypot(p.x-worldData.base.x,p.z-worldData.base.z)<45,p.id);
    return currentObjective(s).id;
  };
  assert.equal(home(),'gates');
  s.setFlag('vesper');
  s.network.crew[0]='vesper';
  assert.equal(home(),'nari-transit-nivea');
  s.setFlag('nivea');
  s.network.crew[1]='nivea';
  assert.equal(home(),'free');
  assert.equal(currentObjective(s).target,undefined);
  s.setFlag(south.id);
  assert.equal(home(),iri.id);
  s.setFlag(iri.id);
  assert.equal(home(),'free');
});

test('the prisms are one stop: the objective points at the middle until all three are awake',()=>{
  const s=load('prismas');
  const first=archiveTarget(s)!;
  for(const m of mirrors){
    assert.equal(aligned(s),false);
    assert.deepEqual([archiveTarget(s)!.x,archiveTarget(s)!.id],[first.x,first.id]);
    for(let n=m.turns;n>0;n--)s.setFlag(m.id+'-'+n);
  }
  assert.ok(aligned(s));
  assert.equal(currentObjective(s).id,'nari-contact');
});

test('nobody can finish the story without the rover, and old saves are not dragged back mid mission',()=>{
  const s=load('luna3');
  assert.equal(currentObjective(s).id,'obj-rover');
  assert.equal(currentObjective(s).target,'rover');
  // A save from before this change, already past the tripods.
  s.setFlag(flags.surveyChawla);
  s.setFlag(flags.surveyGlenn);
  assert.equal(currentObjective(s).id,'obj-reach-module');
  // It finds the rover at the end instead of never.
  const saved=chapterSave('horizonte');
  const old=new GameState();
  applySave(old,{...saved,flags:saved.flags.filter(f=>f!==flags.roverRepaired)});
  for(const site of ['vesper','nivea'])old.setFlag(site);
  old.network.crew=['vesper','nivea','moon'];
  assert.equal(currentObjective(old).id,'obj-rover');
});
