import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Jetpack} from '../src/player/Jetpack.ts';
import {PlayerController,type MoveIntent} from '../src/player/PlayerController.ts';
import {astronautConfig} from '../src/player/PlayerConfig.ts';
import {planets} from '../src/progression/afterglow.ts';
import {canyon,canyonFloor,canyonZ,chamberFloor,colonyGround,lake,lakeDistance,nivea,niveaCeiling,niveaGround,niveaHeight,niveaSites,peak,spires,ventLift,vents} from '../src/world/niveaLand.ts';
import {GameState} from '../src/core/GameState.ts';
import {advanceNetwork,settle} from '../src/colony/freight.ts';
import {terminals} from '../src/progression/landing.ts';
import {scope} from '../src/progression/scope.ts';
import {isChapter} from '../src/app/chapters.ts';
import {setLocale,t} from '../src/ui/strings.ts';

const gravity=planets[1].gravity;
function walker(x:number,z:number,y?:number){
  const at={y:y??Infinity};
  const p=new PlayerController({...astronautConfig,gravity,spawn:{x,z,facing:0}},{heightAt:(a,b)=>niveaHeight(a,b,at.y),obstacles:[],columns:[],boundsRadius:nivea.radius,steepLimit:1.2});
  if(y!==undefined)p.position.y=y;
  const m:MoveIntent={moveX:0,moveZ:0,jumpHeld:false,jumpPressed:false,run:true};
  const jet=new Jetpack(gravity);
  const step=(fly=false)=>{
    at.y=p.position.y;
    jet.step(p,1/90,fly,m);
    m.jumpHeld=jet.firing||m.jumpHeld&&!p.grounded;
    p.fixedUpdate(1/90,m);
    const roof=niveaCeiling(p.position.x,p.position.z,p.position.y)-astronautConfig.height;
    if(p.position.y>roof){p.position.y=roof;p.velocity.y=Math.min(0,p.velocity.y);}
  };
  return {p,m,step,fuel:()=>jet.fuel};
}
const aim=(w:ReturnType<typeof walker>,x:number,z:number)=>{
  const dx=x-w.p.position.x,dz=z-w.p.position.z,d=Math.hypot(dx,dz)||1;
  w.m.moveX=dx/d;w.m.moveZ=dz/d;
  return d;
};

test('the old colony ground did not move',()=>{
  for(let x=-34;x<=34;x+=2)for(let z=-34;z<=34;z+=2)
    assert.ok(Math.abs(niveaGround(x,z)-colonyGround(x,z))<.45,`${x},${z}`);
});
test('a running jump crosses the canyon',()=>{
  for(const x of [-60,0,50]){
    const w=walker(x,canyonZ(x)+canyon.half+18);
    let jumped=false,low=0;
    for(let i=0;i<90*12&&w.p.position.z>canyonZ(x)-canyon.half-4;i++){
      w.m.moveX=0;w.m.moveZ=-1;
      w.m.jumpPressed=!jumped&&w.p.position.z<canyonZ(x)+canyon.half+2.5;
      jumped||=w.m.jumpPressed;
      w.m.jumpHeld=jumped;
      w.step();
      low=Math.min(low,w.p.position.y);
    }
    assert.ok(w.p.position.z<=canyonZ(x)-canyon.half-4&&low>-9,`${x}: ${w.p.position.z} ${low}`);
  }
});
test('the lake chamber can be entered, crossed and left with the first jet',()=>{
  const w=walker(lake.x,lake.z+20);
  for(let i=0;i<90*14&&w.p.position.y>lake.level-9;i++){aim(w,lake.x,lake.z);w.step();}
  assert.ok(w.p.position.y<=lake.level-9,'falls through the hole');
  const heart=niveaSites[1];
  for(let i=0;i<90*14&&lakeDistance(w.p.position.x,w.p.position.z)<13;i++){aim(w,heart.x,heart.z);w.step();}
  assert.ok(Math.hypot(w.p.position.x-heart.x,w.p.position.z-heart.z)<heart.reach,'reaches the root');
  for(let i=0;i<90*14&&lakeDistance(w.p.position.x,w.p.position.z)>.6;i++){aim(w,lake.x,lake.z);w.step();}
  w.m.moveX=w.m.moveZ=0;
  for(let i=0;i<90*4;i++)w.step();
  for(let i=0;i<90*9&&!(w.p.position.y>lake.level+1);i++)w.step(true);
  assert.ok(w.p.position.y>lake.level+1,`jet out ${w.p.position.y}`);
});
test('the canyon is a wall on foot and the first jet gets out of it',()=>{
  for(const x of [-130,-78,26,78,130]){
    const w=walker(x,canyonZ(x),canyonFloor(x)+.5);
    // Mounds stand every 52 m: walk to the nearest one, then fly.
    const mound=Math.round(x/(Math.PI/.06))*(Math.PI/.06);
    const goal=()=>aim(w,w.p.position.x,canyonZ(x)+canyon.half+9);
    for(let i=0;i<90*8;i++){goal();w.step();}
    assert.ok(w.p.position.z<canyonZ(x)+canyon.half+2,`walked out at ${x}: ${w.p.position.y}`);
    w.m.run=true;
    let t=0,rest=0;
    for(let i=0;i<90*20&&Math.abs(w.p.position.x-mound)>2;i++){const next=w.p.position.x+Math.sign(mound-w.p.position.x)*4;aim(w,next,canyonZ(next));w.step();}
    for(;t<90*40&&w.p.position.z<canyonZ(w.p.position.x)+canyon.half+4;t++){
      goal();
      if(w.fuel()<=0)rest=90*3;
      rest=Math.max(0,rest-1);
      w.m.run=false;
      w.step(rest===0);
    }
    assert.ok(t<90*40,`stuck at ${x}: ${w.p.position.y}`);
  }
});
test('nobody can stand inside the ice of the lake',()=>{
  const w=walker(lake.x+20,lake.z,chamberFloor(20));
  let top=-99;
  for(let i=0;i<90*4;i++){w.step(true);top=Math.max(top,w.p.position.y+astronautConfig.height);}
  assert.ok(top<=lake.level-.69,String(top));
});
test('the peak can be walked and every place is inside the world, clear of spires',()=>{
  const w=walker(40,60);
  let t0=0;
  for(;t0<90*60&&aim(w,peak.x,peak.z)>3;t0++)w.step();
  assert.ok(t0<90*60&&w.p.position.y>30,`${t0/90}s ${w.p.position.y}`);
  for(const p of [...niveaSites,...vents]){
    assert.ok(Math.hypot(p.x,p.z)<nivea.radius-15);
    assert.ok(spires.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>s.radius+3));
  }
  assert.ok(ventLift**2/(2*gravity)>14);
});
test('gifts last and the mirror speeds up water',()=>{
  const s=new GameState();
  for(const f of [terminals.tower.id,'nivea'])s.setFlag(f);
  settle(s,'nivea',0);
  s.setFlag('nivea-mirror');
  advanceNetwork(s,12.1);
  assert.equal(s.network.nivea.stock,1);
  const small=new Jetpack(gravity),big=new Jetpack(gravity);big.tank=1.6;
  const burn=(j:Jetpack)=>{const w=walker(0,20);let n=0;while(j.fuel>0&&n<9999){j.step(w.p,1/90,true);n++;}return n;};
  assert.ok(burn(big)>burn(small)*1.55);
});
test('hidden content stays hidden and Nívea speaks both languages',()=>{
  assert.deepEqual(Object.values(scope),[false,false,false]);
  assert.equal(isChapter('cadeiras'),false);
  assert.ok(isChapter('nivea'));
  for(const l of ['pt-BR','en'] as const){
    setLocale(l);
    for(const p of niveaSites)for(const k of [p.key,p.promptKey,p.log,p.gift])assert.ok(t(k)&&t(k)!==k,k);
  }
});
