import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Jetpack} from '../src/player/Jetpack.ts';
import {PlayerController,type MoveIntent} from '../src/player/PlayerController.ts';
import {astronautConfig} from '../src/player/PlayerConfig.ts';
import {planets} from '../src/progression/afterglow.ts';
import {boulders,bridges,colonyDust,embers,embersX,garage,inTunnel,mesas,overEmbers,tunnel,tunnelHalf,tunnelLimits,tunnelX,vesper,vesperGround,vesperHeight,vesperPlace,vesperSites} from '../src/world/vesperLand.ts';
import {newRover,stepRover,type RoverWorld} from '../src/vehicle/roverPhysics.ts';
import {isChapter} from '../src/app/chapters.ts';
import {setLocale,t} from '../src/ui/strings.ts';

const gravity=planets[0].gravity;
function walker(x:number,z:number){
  const at={y:Infinity};
  const p=new PlayerController({...astronautConfig,gravity,spawn:{x,z,facing:0}},{heightAt:(a,b)=>vesperHeight(a,b,at.y),obstacles:[],columns:[],boundsRadius:vesper.radius,steepLimit:1.2});
  const m:MoveIntent={moveX:0,moveZ:0,jumpHeld:false,jumpPressed:false,run:true},jet=new Jetpack(gravity);
  return {p,m,jet,step(fly=false){at.y=p.position.y;jet.step(p,1/90,fly,m);m.jumpHeld=jet.firing;p.fixedUpdate(1/90,m);}};
}
const aim=(w:ReturnType<typeof walker>,x:number,z:number)=>{
  const dx=x-w.p.position.x,dz=z-w.p.position.z,d=Math.hypot(dx,dz)||1;w.m.moveX=dx/d;w.m.moveZ=dz/d;return d;
};
function car(x:number,z:number,yaw:number){
  const at={y:Infinity};
  const world:RoverWorld={heightAt:(a,b)=>vesperHeight(a,b,at.y),obstacles:[],columns:[],boundsRadius:246,gravity,steepLimit:1.15};
  const r=newRover(x,z,yaw,world);
  return {r,step(throttle:number,steer:number){at.y=r.y;stepRover(r,1/90,{throttle,steer},world);const w=tunnelLimits(r.x,r.z,r.y,1.7);if(w)r.x=w.x;}};
}
/** Drives towards points the way a person would: slow down for the turn. */
function drive(c:ReturnType<typeof car>,points:readonly (readonly [number,number])[],limit=60){
  let i=0,frames=0;
  for(;frames<90*limit&&i<points.length;frames++){
    const [x,z]=points[i]!,dx=x-c.r.x,dz=z-c.r.z;
    if(Math.hypot(dx,dz)<6){i++;continue;}
    const a=Math.atan2(dx,dz)-c.r.yaw,turn=Math.atan2(Math.sin(a),Math.cos(a));
    c.step(Math.abs(turn)>.7&&c.r.speed>8?-1:1,Math.max(-1,Math.min(1,-turn*2)));
  }
  return i===points.length?frames/90:Infinity;
}

test('the old colony ground did not move, and the rover waits on open ground',()=>{
  for(let x=-34;x<=34;x+=2)for(let z=-34;z<=34;z+=2)assert.ok(Math.abs(vesperGround(x,z)-colonyDust(x,z))<.45,`${x},${z}`);
  assert.ok(Math.hypot(garage.x,garage.z-4)>5.5);
});
test('the rover drives through the mountain from side to side',()=>{
  const c=car(tunnelX(-60),-60,Math.PI);
  const path=[-84,-100,-120,-135,-150,-170,-186,-205].map(z=>[tunnelX(Math.max(-186,Math.min(-84,z))),z] as const);
  const time=drive(c,path);
  assert.ok(time<30,String(time));
  assert.ok(c.r.y<4,'never climbed the mesa');
});
test('cliffs stop boots and wheels',()=>{
  const mesa=mesas[0]!,w=walker(mesa.x+40,-88);
  for(let i=0;i<90*10;i++){aim(w,mesa.x+40,-135);w.step();}
  assert.ok(w.p.position.y<14,`boots ${w.p.position.y}`);
  const c=car(mesa.x+40,-70,Math.PI);
  for(let i=0;i<90*6;i++)c.step(1,0);
  assert.ok(c.r.y<14,`wheels ${c.r.y}`);
});
test('each step of the stair is within reach of the first jet',()=>{
  const s=vesperSites[1],w=walker(s.x+78,s.z);
  let rest=0,frames=0;
  for(;frames<90*120&&aim(w,s.x,s.z)>3;frames++){
    if(w.jet.fuel<=0)rest=90*3;
    rest=Math.max(0,rest-1);
    const wall=vesperGround(w.p.position.x+w.m.moveX*3,w.p.position.z+w.m.moveZ*3)-w.p.position.y>1.5;
    w.step(rest===0&&(wall||!w.p.grounded&&w.p.velocity.y>0));
  }
  assert.ok(frames<90*120&&w.p.position.y>33,`${frames/90}s at ${w.p.position.y}`);
});
test('bridges cross the embers and a fast rover can jump them',()=>{
  for(const z of bridges){
    assert.equal(overEmbers(embersX(z),z),false);
    assert.ok(vesperGround(embersX(z),z)>-1,String(z));
  }
  const z=60,c=car(embersX(z)-45,z,Math.PI/2);
  let low=9;
  for(let i=0;i<90*5&&c.r.x<embersX(z)+20;i++){c.step(1,0);if(Math.abs(c.r.x-embersX(c.r.z))<embers.half)low=Math.min(low,c.r.y);}
  assert.ok(c.r.x>=embersX(z)+20&&low>embers.level+.5,`x ${c.r.x-embersX(z)} low ${low}`);
});
test('the skeleton is a short drive over the bridge',()=>{
  const s=vesperSites[2],time=drive(car(garage.x,garage.z,garage.yaw),[[50,14],[embersX(14)-16,14],[embersX(14)+16,14],[s.x-12,s.z-20]]);
  assert.ok(time<40,String(time));
});
test('places, tunnel rules and words are consistent',()=>{
  assert.ok(inTunnel(tunnelX(-120),-120,1)&&!inTunnel(tunnelX(-120),-120,26));
  assert.equal(vesperHeight(tunnelX(-120),-120,1),tunnel.floor);
  assert.ok(vesperHeight(tunnelX(-120),-120,26)>20);
  assert.ok(Math.abs(vesperSites[0].x-tunnelX(-135))<tunnelHalf(-135)-2);
  assert.equal(vesperPlace(vesperSites[0].x,-135,1),'vesperForge');
  for(const s of vesperSites)assert.ok(boulders.every(b=>Math.hypot(b.x-s.x,b.z-s.z)>b.radius+4));
  assert.ok(isChapter('vespera'));
  for(const l of ['pt-BR','en'] as const){
    setLocale(l);
    for(const p of vesperSites)for(const k of [p.key,p.promptKey,p.log,p.gift])assert.ok(t(k)&&t(k)!==k,k);
  }
});
test('the wind gift halves the recharge in the air',()=>{
  const time=(breath:number)=>{const w=walker(0,20),j=new Jetpack(gravity);j.breath=breath;j.fuel=0;w.p.grounded=false;let n=0;while(j.fuel<1&&n<9999){j.step(w.p,1/90,false);n++;}return n;};
  assert.ok(Math.abs(time(1)/time(2)-2)<.05);
});
