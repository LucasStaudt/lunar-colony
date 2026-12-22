import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameState} from '../src/core/GameState.ts';
import {flags} from '../src/progression/objectives.ts';
import {laneAt,outerOpen,reachAt} from '../src/progression/reach.ts';
import {basaltSites,glassSites,probes,trials,tubes} from '../src/progression/archive.ts';
import {records,south} from '../src/progression/polar.ts';
import {newRover,stepRover,type RoverWorld} from '../src/vehicle/roverPhysics.ts';
import {terrainHeight} from '../src/world/terrainHeight.ts';
import {worldData} from '../src/world/worldData.ts';
import {isChapter,chapterSave} from '../src/app/chapters.ts';
import {setLocale,t} from '../src/ui/strings.ts';

const state=(...f:string[])=>{const s=new GameState();for(const x of f)s.setFlag(x);return s;};
const rover=()=>state(flags.passOpened,flags.roverRepaired);

test('the world opens in four steps',()=>{
  const g=glassSites[0]!;
  assert.equal(reachAt(state(),g.x,g.z),worldData.boundsRadius);
  assert.equal(reachAt(state(flags.passOpened),g.x,g.z),worldData.outerBoundsRadius);
  assert.ok(reachAt(rover(),g.x,g.z)>330);
  assert.equal(reachAt(state(flags.passOpened,'archive-tree'),1,0),worldData.horizonRadius);
  assert.equal(outerOpen(state(flags.passOpened)),false);
  assert.equal(outerOpen(rover()),true);
});
test('the rover reaches both regions and nothing that still sleeps',()=>{
  const s=rover();
  for(const p of [...glassSites,...basaltSites])assert.ok(reachAt(s,p.x,p.z)>Math.hypot(p.x,p.z)+30,p.id);
  for(const p of [...trials,...tubes,...records,south,...probes])assert.ok(laneAt(p.x,p.z)<.02,JSON.stringify(p));
});
test('the edge of a lane guides a fast rover instead of throwing it',()=>{
  const s=rover();
  const world:RoverWorld={heightAt:terrainHeight,obstacles:[],columns:[],get boundsRadius(){return reachAt(s,r.x,r.z);}};
  const r=newRover(200,-205,Math.PI/2,{heightAt:terrainHeight,obstacles:[],boundsRadius:360});
  let worst=0;
  for(let i=0;i<60*12;i++){
    const x=r.x,z=r.z;
    stepRover(r,1/60,{throttle:1,steer:0},world);
    worst=Math.max(worst,Math.hypot(r.x-x,r.z-z));
  }
  assert.ok(worst<1,`jump of ${worst} m in one step`);
  assert.ok(Math.hypot(r.x,r.z)<=reachAt(s,r.x,r.z)+.01);
});
test('a straight drive from the plains to each region has no wall of terrain',()=>{
  for(const p of [glassSites[0]!,basaltSites[0]!]){
    const d=Math.hypot(p.x,p.z);
    let steep=0;
    for(let q=200;q<d-8;q+=1){
      const h=(k:number)=>terrainHeight(p.x/d*k,p.z/d*k);
      steep=Math.max(steep,h(q+1)-h(q));
    }
    assert.ok(steep<1.4,`${p.id} ${steep}`);
  }
});
test('preview and lines exist in both languages',()=>{
  assert.ok(isChapter('borda'));
  const save=chapterSave('borda');
  assert.ok(save.flags.includes(flags.roverRepaired)&&!save.flags.includes('archive-tree'));
  for(const l of ['pt-BR','en'] as const){setLocale(l);for(const k of ['outerSignal','glassEarly','basaltEarly','valleyLimit'] as const)assert.notEqual(t(k),k);}
});
