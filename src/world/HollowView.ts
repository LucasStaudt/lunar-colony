import { BoxGeometry, Color, CylinderGeometry, DirectionalLight, DodecahedronGeometry, FogExp2, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, Scene, SphereGeometry, TorusGeometry, type Material, type PerspectiveCamera } from 'three';
import { PlayerModel } from '../player/PlayerModel.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { createRandom } from '../utils/math.ts';
import { hollow, type Site } from '../progression/hollow.ts';
import type { GameState } from '../core/GameState.ts';

const glow=(color:number)=>new MeshBasicMaterial({color});
/** Unlit, with the shading painted on the model: glowing things keep their shape. */
const paint=(color:number)=>new MeshBasicMaterial({color,vertexColors:true});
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
  private readonly sap=paint(0xffbc5e);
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
    const teal=glow(0x57ffde), amber=glow(0xffb852);
    // Rock, roots and everything that glows were sculpted in Blender (tools/blender, `chamber`).
    const hide=mapMaterial(), lit=paint(0xffffff), tints=[paint(0x57ffde),paint(0xff7ba6)] as const;
    const piece=(parent:Group,id:MapModelId,material:Material,x=0,y=0,z=0,yaw=0,size=1)=>{
      const m=new Mesh(mapGeometry(id),material);
      m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(size);
      parent.add(m);
      return m;
    };
    piece(set,'root-chamber',hide);piece(set,'root-bark',hide);
    piece(set,'root-lights',lit);piece(set,'root-veins',this.veins);
    const shade=glow(0x111f38);
    add(this.shadow,ball,shade,0,.008,0,.51,.018,.36);
    for(const site of [hollow.gabriel,hollow.henrique]){
      add(set,ball,shade,site.x,.008,site.z,.53,.018,.36);
      add(set,ball,shade,site.x+1.45,.01,site.z,.91,.02,.68);
    }
    add(this.pulse,hoop,teal,0,0,0,1).rotation.x=Math.PI/2;
    // Mushrooms in the damp at the foot of the wall.
    for(let i=0;i<30;i++){
      const a=i*2.4,r=13.6+rng()*1.3,x=Math.sin(a)*r,z=Math.cos(a)*r;
      if(Math.hypot(x-hollow.west.x,z-hollow.west.z)<2.2||Math.hypot(x,z-12)<3.4)continue;
      piece(set,'root-shroom',tints[i%2]!,x,-.03,z,a*3,.75+rng()*.75);
    }
    for(const [i,p] of [hollow.henrique,hollow.gabriel].entries()){
      const model=this.crew[i]!;
      scene.add(model.root);
      piece(set,'root-pump',hide,p.x+1.45,0,p.z);
      for(let n=0;n<3;n++)add(set,block,i?this.veins:teal,p.x+1.45,.52+n*.2,p.z+.47,.62,.085,.03);
    }
    this.samples.forEach((sample,i)=>{
      piece(sample,'root-amber',hide,0,0,0,i*2);piece(sample,'root-amber-light',lit,0,0,0,i*2);
    });
    // A broken aqueduct links Gabriel's pump to the living archive.
    for(let i=0;i<19;i++){
      const t=i/18;
      add(set,rock,this.veins,8-8*t,.035,-7-4*t+Math.sin(t*6)*.45,.24,.045,.12);
    }
    for(const r of [1.24,1.8,2.33])add(set,hoop,this.veins,0,.02,-11,r).rotation.x=Math.PI/2;
    // The failed survey route is distinct from the living lift.
    const rig=group(set,-10,.14,9);
    rig.rotation.y=1.06;rig.rotation.z=-.2;
    this.drillMap=ruinedDrill(rig);
    const cable=stone(0xe26432);
    vine(set,cable,.065,[-10,1.2,9],[-8,.12,8],[-6,.09,6.3],[-3,.1,6.4],[-2.55,.6,7]);
    const bed=hollow.shoal;
    for(let j=0;j<9;j++){
      const a=j*2.4,r=j===0?0:1.4;
      const x=bed.x+Math.sin(a)*r,z=bed.z+Math.cos(a)*r;
      const h=.67+rng()*.73;
      piece(set,'root-pod',hide,x,h,z,a,1.25);
      const node=piece(set,'root-pod-light',this.sap,x,h,z);
      this.nodes.push(node);
      node.userData.noMerge=true;
    }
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
    this.nodes.forEach((m,i)=>m.scale.setScalar(1.25+.08*Math.sin(time*2+i)));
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


import { mapGeometry, mapMaterial } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';
import {ruinedDrill,vine} from './ShepardRoots.ts';

import {keeperBody} from '../creatures/Fauna.ts';
