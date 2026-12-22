import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameState} from '../src/core/GameState.ts';
import {Jetpack} from '../src/player/Jetpack.ts';
import {PlayerController,type MoveIntent} from '../src/player/PlayerController.ts';
import {astronautConfig,playerConfig} from '../src/player/PlayerConfig.ts';
import {gates,planets} from '../src/progression/afterglow.ts';
import {unstaffedSite} from '../src/progression/colonySurvey.ts';
import {advanceNetwork,settle,staff} from '../src/colony/freight.ts';
import {terminals} from '../src/progression/landing.ts';

const pilot=(gravity:number,floor:number)=>new PlayerController({...astronautConfig,gravity,spawn:{x:0,z:0,facing:0}},
  {heightAt:()=>floor,obstacles:[],columns:[],boundsRadius:46});
const move=():MoveIntent=>({moveX:0,moveZ:0,jumpHeld:false,jumpPressed:false,run:false});

test('one arch per world, far enough apart to never answer for each other',()=>{
  assert.deepEqual(gates.map(g=>g.site),planets.map(p=>p.id));
  assert.ok(Math.hypot(gates[0].x-gates[1].x,gates[0].z-gates[1].z)>6);
});
test('gravity differs clearly between the Moon and both worlds',()=>{
  const g=Object.fromEntries(planets.map(p=>[p.id,p.gravity]));
  assert.ok(g.vesper!>playerConfig.gravity*3);
  assert.ok(g.nivea!<playerConfig.gravity*.65);
});
test('the jet reaches the highest amber vein and stops a fall on both worlds',()=>{
  for(const {id,gravity} of planets){
    const p=pilot(gravity,0),jet=new Jetpack(gravity),m=move();
    let top=0;
    for(let i=0;i<90*3;i++){
      jet.step(p,1/90,true,m);
      m.jumpHeld=jet.firing;
      p.fixedUpdate(1/90,m);
      top=Math.max(top,p.position.y);
    }
    assert.ok(top>9,`${id} ${top}`);
    const f=pilot(gravity,-60),late=new Jetpack(gravity),n=move();
    f.position.y=0;
    f.fixedUpdate(1/90,n);
    f.velocity.y=-9;
    for(let i=0;i<90;i++){
      late.step(f,1/90,true,n);
      n.jumpHeld=late.firing;
      f.fixedUpdate(1/90,n);
    }
    assert.ok(f.velocity.y>0,`${id} ${f.velocity.y}`);
  }
});
test('picking someone on site staffs that world at once and keeps the save valid',()=>{
  const s=new GameState();
  assert.equal(settle(s,'nivea',1),false);
  for(const f of [terminals.tower.id,'nivea'])s.setFlag(f);
  assert.equal(unstaffedSite(s,'nivea'),'nivea');
  assert.equal(unstaffedSite(s,'vesper'),undefined);
  assert.ok(settle(s,'nivea',1));
  assert.equal(settle(s,'nivea',1),false);
  assert.equal(unstaffedSite(s,'nivea'),undefined);
  assert.equal(staff(s.network,'nivea'),1);
  advanceNetwork(s,20);
  assert.equal(s.network.nivea.stock,1);
});
