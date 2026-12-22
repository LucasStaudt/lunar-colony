import { BoxGeometry, Color, CylinderGeometry, DirectionalLight, DodecahedronGeometry, FogExp2, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, Scene, SphereGeometry, TorusGeometry, type Material, type PerspectiveCamera } from 'three';
import { PlayerModel } from '../player/PlayerModel.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { createRandom } from '../utils/math.ts';
import { hollow, type Site } from '../progression/hollow.ts';
import type { GameState } from '../core/GameState.ts';

const glow=(color:number)=>new MeshBasicMaterial({color});
const stone=(color:number)=>new MeshStandardMaterial({color,flatShading:true,roughness:.83});
const rock=new DodecahedronGeometry(1), gem=new OctahedronGeometry(1);
const ball=new SphereGeometry(1,14,10), block=new BoxGeometry(1,1,1);
const pillar=new CylinderGeometry(.84,1,1,6), hoop=new TorusGeometry(1,.055,6,40);
function add(parent:Group,geometry:typeof rock | typeof gem | typeof ball | typeof block | typeof pillar | typeof hoop,material:Material,x:number,y:number,z:number,w:number,h=w,d=w){
  const m=new Mesh(geometry,material);
  m.position.set(x,y,z);
  m.scale.set(w,h,d);
  parent.add(m);
  return m;
}
function group(parent:Group|Scene,x=0,y=0,z=0){
  const g=new Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

export class HollowView {
  readonly scene=new Scene();
  readonly player=new PlayerModel();
  private readonly staticSet=group(this.scene);
  private readonly pulse=group(this.scene);
  private readonly shadow=group(this.scene);
  private scanAt=-5;
  private firstLight=-1;
  private readonly lens=group(this.scene);
  private foundAt=-10;
  private linked=false;

  collectLens(time:number){
    this.foundAt=time;
    this.player.scanPulse();
  }
  private readonly guardian=group(this.scene,0,0,-11);
  private readonly nodes:Mesh[]=[];
  private readonly sap=glow(0xffbc5e);
  private readonly drillMap;
  dispose(){this.drillMap.dispose();}
  private readonly legs:Mesh[]=[];
  private readonly guide=group(this.scene);
  private readonly floorRing=group(this.scene);
  private readonly veins=glow(0x41678e);
  private readonly eye=glow(0xffc175);
  private readonly samples=[group(this.scene,-11,0,-1),group(this.scene,10,0,4)];
  private readonly crew=[new PlayerModel({role:'geologist',accent:0x35d7cc}),new PlayerModel({role:'support',accent:0xf55686})];

  constructor(){
    const scene=this.scene, set=this.staticSet;
    scene.background=new Color(0x0c142e);
    scene.fog=new FogExp2(0x141937,.033);
    const sun=new DirectionalLight(0x97deff,2.3);
    sun.position.set(-6,11,-3);
    scene.add(sun,new HemisphereLight(0xe8f6ff,0x835993,1.85),this.player.root);
    const rng=createRandom(284);
    const teal=glow(0x57ffde), amber=glow(0xffb852), pink=glow(0xff739e);
    const basalt=stone(0x223457), lilac=stone(0x61488c), jade=stone(0x218b9d), ink=stone(0x10182f);
    const floor=stone(0x304467);
    add(set,new CylinderGeometry(18,18,.65,64),floor,0,-.33,0,1);
    const shade=glow(0x111f38);
    add(this.shadow,ball,shade,0,.008,0,.51,.018,.36);
    for(const site of [hollow.gabriel,hollow.henrique]){
      add(set,ball,shade,site.x,.008,site.z,.53,.018,.36);
      add(set,ball,shade,site.x+1.45,.01,site.z,.91,.02,.68);
    }
    add(this.pulse,hoop,teal,0,0,0,1).rotation.x=Math.PI/2;
    // A low relief of mineral paths across the floor.
    const blue=stone(0x354d74),navy=stone(0x2b3d60);
    for(let j=0;j<85;j++){
      const a=j*2.39996,r=3+11*(j%23)/22;
      add(set,rock,j%3?blue:navy,r*Math.sin(a),-.027,r*Math.cos(a),.8+j%5*.19,.055,.46+j%4*.21).rotation.y=a;
    }
    for(const p of [hollow.west,hollow.east,hollow.shoal]){
      for(let j=0;j<15;j++){
        const a=j*2.39996,r=1.6+.9*(j%5)/5;
        add(set,gem,p===hollow.shoal?teal:amber,p.x+r*Math.sin(a),.04,p.z+r*Math.cos(a),.04,.055,.105).rotation.y=a;
      }
    }
    // Hexagonal organ pipes surround the chamber. The south lip stays below the camera.
    for(let i=0;i<88;i++){
      const a=i*Math.PI/44,r=16.9+1.7*rng();
      const x=r*Math.sin(a),z=r*Math.cos(a),h=(z>8?1.6:6.6)*(.6+rng());
      add(set,pillar,i%4?basalt:lilac,x,h/2-.55,z,1.45,h,1.45);
      if(i%3===0) add(set,gem,i%2?pink:teal,x*.91,h*.57,z*.91,.25,h*.48,.27).rotation.z=Math.sin(a)*.28;
    }
    for(let i=0;i<135;i++){
      const a=rng()*6.283,r=Math.sqrt(rng())*15,s=.035+rng()*.13;
      add(set,rock,i%3?basalt:lilac,Math.sin(a)*r,.012,Math.cos(a)*r,s,s*.38,s*1.4);
    }
    // Mineral seams and bioluminescent mushrooms.
    for(let i=0;i<28;i++){
      const a=i*2.4,r=13.7+rng()*1.4,x=Math.sin(a)*r,z=Math.cos(a)*r;
      for(let j=0;j<4;j++){
        const h=.2+rng()*.68,dx=x+rng()-.5,dz=z+rng()-.5;
        add(set,pillar,lilac,dx,h/2,dz,.065,h,.065);
        add(set,ball,i%2?pink:teal,dx,h,dz,h*.37,h*.18,h*.37);
      }
    }
    for(const [i,p] of [hollow.henrique,hollow.gabriel].entries()){
      const model=this.crew[i]!;
      scene.add(model.root);
      add(set,block,basalt,p.x+1.45,.65,p.z,1,1.3,1);
      for(let n=0;n<3;n++)add(set,block,i?this.veins:teal,p.x+1.45,.45+n*.25,p.z+.51,.7,.105,.05);
    }
    for(const sample of this.samples){
      for(let i=-1;i<=1;i++){
        const x=i*.49;
        add(sample,gem,amber,x,.72,0,.38,i?1.05:1.65,.38).rotation.z=-i*.42;
        add(sample,rock,lilac,x,.17,0,.52,.42,.6);
      }
    }
    const lift=group(set,0,0,12);
    add(lift,pillar,ink,0,.035,0,2,.12,2);
    add(lift,hoop,amber,0,.12,0,1.6).rotation.x=Math.PI/2;
    for(const side of [-1,1]){
      add(lift,pillar,jade,side*1.5,1.15,0,.18,2.3,.18);
      add(lift,ball,teal,side*1.5,2.36,0,.16);
    }
    // A broken aqueduct links Gabriel's pump to the living archive.
    for(let i=0;i<19;i++){
      const t=i/18;
      add(set,rock,this.veins,8-8*t,.035,-7-4*t+Math.sin(t*6)*.45,.24,.045,.12);
    }
    for(let i=0;i<3;i++)add(set,hoop,this.veins,0,.05+i*.03,-11,1.4+i*.54).rotation.x=Math.PI/2;
    // The failed survey route is distinct from the living lift.
    const rig=group(set,-10,.14,9);
    rig.rotation.y=1.06;rig.rotation.z=-.2;
    this.drillMap=ruinedDrill(rig);
    const cable=stone(0xe26432);
    for(let j=0;j<14;j++){
      const x=-10+rng()*3,z=9+rng()*2;
      add(set,rock,basalt,x,.14,z,.57+rng(),.52+rng(),.76);
    }
    vine(set,cable,.065,[-10,1.2,9],[-8,.12,8],[-6,.09,6.3],[-3,.1,6.4],[-2.55,.6,7]);
    // The same teal roots seen in the flower connect the lift, the filter and the archive.
    const bark=stone(0x185360);
    for(let i=0;i<11;i++){
      const a=(i-5)*.34,dx=Math.sin(a),dz=-Math.cos(a);
      const bend=Math.sin(i*4.35)*1.14;
      const nodes=[[16*dx,8+rng()*3,16*dz],[14*dx+bend,3.1,14*dz],[13*dx,.18,13*dz],
        [10*dx-bend,.01,11*dz],[8*dx,-.1,8*dz],[6*dx+bend,-.78,6*dz]];
      const width=.23+rng()*.18;
      vine(set,bark,width,...nodes);
      vine(set,this.veins,.038,...nodes.map(([x,y,z])=>[x!*.98,y!+width,z!*.98]));
      vine(set,bark,.105,[10*dx-bend,.07,11*dz],[9*dx-bend+dz,.14,10*dz-dx],[8*dx+dz*2,-.26,9*dz-dx*2]);
    }
    for(const side of [-1,1]){
      vine(set,bark,.31,[side*1.6,0,12],[side*4,.02,11],[side*10,.1,8],[side*14,1,3],[side*15,6,0]);
      vine(set,teal,.052,[side*1.6,.29,12],[side*4,.3,11],[side*10,.39,8],[side*14,1.27,3],[side*15,6,0]);
    }
    const bed=hollow.shoal;
    for(let j=0;j<9;j++){
      const a=j*2.4,r=j===0?0:1.4;
      const x=bed.x+Math.sin(a)*r,z=bed.z+Math.cos(a)*r;
      const h=.67+rng()*.73;
      vine(set,jade,.11,[x,.03,z],[x+.26,.38,z],[x,h,z]);
      add(set,rock,bark,x,.08,z,.56,.26,.5);
      const node=add(set,ball,this.sap,x,h,z,.23,.37,.23);
      this.nodes.push(node);
      node.userData.noMerge=true;
      add(set,hoop,teal,x,h-.17,z,.32).rotation.x=Math.PI/2;
    }
    vine(set,bark,.18,[-6,.1,-9],[-2,.06,-7],[2,.08,-5],[5,.15,-6],[9.45,.53,-7]);
    vine(set,this.veins,.041,[-6,.28,-9],[-2,.24,-7],[2,.26,-5],[5,.33,-6],[9.45,.71,-7]);
    // Suspended in the roots above Gabriel’s filter until power returns.
    const brass=stone(0xba6e37),glass=glow(0x72ffe7);
    add(this.lens,hoop,brass,0,0,0,.48);
    add(this.lens,hoop,glass,0,0,0,.37);
    add(this.lens,gem,glass,0,0,0,.18,.3,.12);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      add(this.lens,gem,brass,.48*Math.sin(a),.48*Math.cos(a),0,.095);
    }
    mergeStaticMeshes(set);
    // The Keeper has a coral crown, six flexible roots and a luminous facial disc.
    const g=this.guardian;
    this.legs.push(...keeperBody(g,this.eye).roots);
    add(this.floorRing,hoop,teal,0,.13,0,1.16).rotation.x=Math.PI/2;
    for(const side of [-1,1])add(this.guide,block,amber,side*.19,0,0,.12,.08,.61).rotation.y=-side*.75;
  }

  scan(time:number,x:number,z:number){
    this.scanAt=time;
    this.player.scanPulse();
    this.pulse.position.set(x,.17,z);
  }

  update(camera:PerspectiveCamera,s:GameState,x:number,z:number,vx:number,vz:number,facing:number,time:number,dt:number,k:Site){
    this.player.seedSuit.setStage(s.hasFlag('archive-tree')?2:1);
    const pose=(model:PlayerModel,x:number,z:number,yaw:number,vx=0,vz=0)=>{
      const p={x,y:0,z};
      model.update({position:p,previousPosition:p,velocity:{x:vx,y:0,z:vz},grounded:true,landingSpeed:0,facing:yaw,previousFacing:yaw},1,dt);
    };
    pose(this.player,x,z,facing,vx,vz);
    [hollow.henrique,hollow.gabriel].forEach((p,i)=>pose(this.crew[i]!,p.x,p.z,Math.atan2(x-p.x,z-p.z)));
    this.samples[0]!.visible=!s.hasFlag(hollow.west.flag);
    this.samples[1]!.visible=!s.hasFlag(hollow.east.flag);
    this.sap.color.setHex(s.hasFlag(hollow.shoal.flag)?0x63ffcf:0xffbd67);
    this.nodes.forEach((m,i)=>m.scale.y=.37+.06*Math.sin(time*2+i));
    const filtered=s.hasFlag(hollow.gabriel.flag);
    const u=Math.max(0,Math.min(1,(time-this.foundAt)/1.24));
    this.lens.visible=!filtered||u<1;
    if(this.lens.visible){
      const f=filtered?u*u:0,filter=hollow.gabriel;
      this.lens.position.set((filter.x+1.45)*(1-f)+x*f,2.15+.15*Math.sin(time*3)+Math.sin(f*Math.PI)-f*.84,filter.z*(1-f)+z*f);
      this.lens.scale.setScalar(1-.88*f);
      this.lens.rotation.set(-.62,time*.65+f*5,0);
    }
    if(filtered&&u===1&&!this.linked){
      this.linked=true;
      if(time-this.foundAt<1.5)this.scan(time,x,z);
    }
    const awake=filtered&&(this.linked||s.hasFlag(hollow.keeper.flag));
    this.shadow.position.set(x,0,z);
    this.pulse.visible=time-this.scanAt<.8;
    if(this.pulse.visible)this.pulse.scale.setScalar(.25+5*(time-this.scanAt));
    if(awake && this.firstLight<0)this.firstLight=time;
    const age=time-this.firstLight;
    const wake=awake?Math.min(1,age*1.4):0;
    const flash=awake && age<2.8 && age%.7<.26;
    this.guardian.visible=awake;
    this.guardian.scale.setScalar(.6+.4*wake+(flash?.045:0));
    this.veins.color.setHex(awake?0x44ffbf:0x41678e);
    this.guardian.position.y=(-.86+2.96*wake)+Math.sin(time*1.8)*.14;
    this.guardian.rotation.y=Math.atan2(x,Math.max(.5,z+11));
    this.eye.color.setHex(s.hasFlag(hollow.keeper.flag)?0x63ffcf:flash?0xffffff:0xffc175);
    this.legs.forEach((m,i)=>m.rotation.z=Math.sin(time*2+i)*.46);
    const goal=hollow[k],dx=goal.x-x,dz=goal.z-z,d=Math.hypot(dx,dz);
    this.floorRing.position.set(goal.x,0,goal.z);
    this.floorRing.scale.setScalar(1+.1*Math.sin(time*4));
    this.guide.visible=d>2.65;
    this.guide.position.set(x+dx*1.75/(d||1),.22,z+dz*1.75/(d||1));
    this.guide.rotation.y=Math.atan2(dx,dz);
    camera.position.set(x*.87,9.6,z*.87+10);
    camera.lookAt(x*.87,.65,z*.87-1);
    camera.updateMatrixWorld();
  }
}


import {ruinedDrill,vine} from './ShepardRoots.ts';

import {keeperBody} from '../creatures/Fauna.ts';
