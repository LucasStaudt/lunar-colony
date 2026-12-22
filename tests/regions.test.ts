import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regionAt,throatWeight,wayside} from '../src/world/regions.ts';
import {scope} from '../src/progression/scope.ts';
import {stops} from '../src/progression/wayside.ts';
import {createRocks} from '../src/world/rockObstacles.ts';
import {setLocale,t} from '../src/ui/strings.ts';
import {worldData} from '../src/world/worldData.ts';
import {basePadY,terrainHeight} from '../src/world/terrainHeight.ts';
import {baseColliders,habitatDoor} from '../src/world/structureLayout.ts';
import {glyphs} from '../src/progression/objectives.ts';
import {isChapter} from '../src/app/chapters.ts';

test('each environment is where the story puts it, and open ground belongs to none',()=>{
  assert.equal(regionAt(-14,-96),undefined);
  assert.equal(regionAt(-104,30),'shepard');
  assert.equal(regionAt(70,96),'yaping');
  assert.equal(regionAt(110,126),'throat');
  assert.equal(regionAt(6,13),undefined);
});
test('Yaping keeps its own ground next to the Deaf Throat',()=>{
  assert.equal(throatWeight(70,96),0);
  assert.ok(throatWeight(108,120)>.9);
});
test('stops leave the story sites and the boulders free',()=>{
  const sites=[...glyphs,worldData.rover,worldData.luna3.module,worldData.luna3.boulder,worldData.chawla,...worldData.chawla.cells,
    ...worldData.finds,...worldData.regolithNodes,...worldData.outerScrapNodes];
  const small=Object.values(wayside);
  for(const p of small)for(const s of sites)assert.ok(Math.hypot(p.x-s.x,p.z-s.z)>6,p.id);
  const rocks=createRocks();
  for(const p of small)assert.ok(rocks.every(r=>Math.hypot(r.x-p.x,r.z-p.z)>r.radius+1.1),p.id);
});
test('every stop has its words in both languages and a preview',()=>{
  for(const lang of ['pt-BR','en'] as const){
    setLocale(lang);
    for(const s of stops)for(const k of [s.promptKey,s.titleKey,s.bodyKey])assert.ok(t(k)&&t(k)!==k,k);
  }
  setLocale('pt-BR');
  assert.ok(isChapter('garganta'));
  for(const name of ['cadeiras','roda','caixa','agulha'])assert.equal(isChapter(name),scope.wayside,name);
});
test('the night flower grows on a high peak, away from Collins',()=>{
  const f=worldData.moonflower;
  assert.ok(Math.hypot(f.x-worldData.base.x,f.z-worldData.base.z)>60);
  assert.ok(terrainHeight(f.x,f.z)>terrainHeight(worldData.base.x,worldData.base.z)+8);
  assert.ok(createRocks().every(r=>Math.hypot(r.x-f.x,r.z-f.z)>r.radius+1.1));
});
test('the regolith bank never blocks the habitat door',()=>{
  const door=habitatDoor(),y=basePadY()+.5;
  for(const c of baseColliders().filter(c=>c.id.startsWith('base-berm'))){
    const dx=c.bx-c.ax,dz=c.bz-c.az;
    const k=Math.max(0,Math.min(1,((door.x-c.ax)*dx+(door.z-c.az)*dz)/(dx*dx+dz*dz)));
    assert.ok(Math.hypot(door.x-c.ax-k*dx,door.z-c.az-k*dz,y-c.ay)>c.radius+.45,c.id);
  }
});
