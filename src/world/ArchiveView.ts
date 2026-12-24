import {Group, CylinderGeometry, OctahedronGeometry, DodecahedronGeometry, TorusGeometry, Vector3,Mesh} from 'three';
import {bar,rust,cyan,navy,windowLight,piece,enamel,steel} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {keeperBody} from '../creatures/Fauna.ts';
import {iriModel} from './PolarView.ts';
import {vine} from './ShepardRoots.ts';
import {terrainHeight} from './terrainHeight.ts';
import {buildSmallGate} from './Portals.ts';
import {scope} from '../progression/scope.ts';
import {bearingPoint,trials,core,tree,mirrors,gardens,turnsLeft,receiver,watcher} from '../progression/archive.ts';
import type {GameState} from '../core/GameState.ts';

type Site={x:number;z:number};
const height=(p:Site)=>terrainHeight(p.x,p.z);
const bark=enamel(0x9b483c),leaf=enamel(0x138681),tip=enamel(0x62db9e),petal=enamel(0xff7456);
function pedestal(p:Site){
  const g=new Group();
  g.position.set(p.x,height(p),p.z);
  piece(g,new CylinderGeometry(.57,.81,.64,8),navy,0,.07,0);
  piece(g,new CylinderGeometry(.55,.59,.08,8),steel,0,.43,0);
  piece(g,new TorusGeometry(.45,.035,5,24),cyan,0,.48,0).rotation.x=Math.PI/2;
  mergeStaticMeshes(g);
  return g;
}
function sapling(){
  const g=new Group();
  vine(g,bark,.29,[0,0,0],[-.25,1.7,0],[.2,3.2,.12],[0,4.5,0]);
  for(let i=0;i<12;i++){
    const a=i*2.4,r=2.45-i*.16,x=Math.cos(a)*r,z=Math.sin(a)*r,y=3.1+i*.17;
    vine(g,bark,.13,[0,1.6+i*.2,0],[x*.68,y-.85,z*.68],[x,y,z]);
    piece(g,new DodecahedronGeometry(1),i%3?leaf:tip,x,y,z).scale.set(1.26,.74,1.1);
    for(let j=0;j<4;j++){
      const u=x+Math.cos(j*1.57+a)*.83,v=z+Math.sin(j*1.57+a)*.83;
      piece(g,new OctahedronGeometry(.38),j%2?tip:petal,u,y+.3,v).scale.set(1,.84,1.2);
      piece(g,new OctahedronGeometry(.135),windowLight,u,y-.48,v).scale.y=1.55;
    }
  }
  mergeStaticMeshes(g);
  return g;
}
export class ArchiveView{
  readonly root=new Group();
  private hub=pedestal(core);
  private seed=piece(this.hub,new OctahedronGeometry(.56),windowLight,0,1.6,0);
  private recovered=heartSeed();
  private planted=heartSeed();
  private nursery=pedestal(tree);
  private canopy=sapling();
  private bench=new Group();
  private family?:Group;
  private gates=trials.map((p,i)=>{
    // Wings of glass to the east, a ribcage of thorns to the west: the animal behind each.
    const gate=buildSmallGate(i?'spine':'wing'),g=gate.root;
    g.rotation.y=Math.PI/2;
    return {p,g,gate};
  });
  private sites=gardens.map(p=>{
    const g=pedestal(p),plant=this.canopy.clone();
    plant.scale.setScalar(.55);
    g.add(plant);
    return {p,g,plant};
  });
  private nodes=mirrors.map(p=>{
    const g=pedestal(p);
    piece(g,new CylinderGeometry(.19,.33,1.2,6),steel,0,.95,0);
    const crystal=piece(g,new OctahedronGeometry(.49),windowLight,0,1.6,0);
    crystal.scale.y=1.55;
    const d=this.hub.position.clone().sub(g.position);
    const ray=piece(g,new CylinderGeometry(.026,.026,d.length(),6),cyan,0,0,0);
    ray.position.copy(d).multiplyScalar(.5).y+=1.6;
    ray.quaternion.setFromUnitVectors(new Vector3(0,1,0),d.normalize());
    ray.visible=false;
    return {p,g,crystal,ray,last:-1,turnedAt:-1};
  });
  constructor(){
    this.canopy.traverse(o=>{if(o instanceof Mesh)o.castShadow=true;});
    for(const z of [-.15,0,.15])bar(this.bench,rust,0,.5,z,1.6,.08,.13);
    for(const x of [-.6,.6]){
      bar(this.bench,navy,x,.21,0,.12,.57,.34);
      bar(this.bench,navy,x,.74,-.18,.08,.52,.08);
    }
    bar(this.bench,rust,0,.88,-.14,1.6,.2,.1);
    mergeStaticMeshes(this.bench);
    this.bench.position.set(1.75,terrainHeight(tree.x+1.75,tree.z-1)-height(tree),-1);
    this.bench.rotation.y=-.65;
    this.hub.add(this.recovered);
    this.recovered.position.y=1.6;
    this.planted.position.set(0,1.64,.38);
    this.planted.scale.setScalar(.72);
    this.canopy.add(this.planted);
    this.nursery.add(this.canopy,this.bench);
    this.root.add(...this.gates.map(n=>n.g),this.nursery,this.hub,...this.nodes.map(n=>n.g),...this.sites.map(n=>n.g));
  }
  update(s:GameState,time:number,x:number,z:number,age:number){
    const near=(p:Site)=>Math.hypot(p.x-x,p.z-z)<78;
    this.hub.visible=s.hasFlag(receiver.id)&&near(core);
    this.seed.visible=!s.hasFlag(watcher.id)&&!s.hasFlag(core.id);
    this.recovered.visible=s.hasFlag(watcher.id)&&!s.hasFlag(core.id);
    this.recovered.rotation.y=time;
    this.recovered.position.y=1.6+.1*Math.sin(time*2);
    this.planted.rotation.y=time*.72;
    this.seed.rotation.y=time;
    for(const n of this.nodes){
      n.g.visible=this.hub.visible;
      if(!n.g.visible)continue;
      const left=turnsLeft(s,n.p);
      if(left!==n.last){
        if(n.last>=0)n.turnedAt=time;
        n.last=left;
      }
      const k=Math.min(1,Math.max(0,(time-n.turnedAt)/.28));
      const angle=Math.atan2(core.x-n.p.x,core.z-n.p.z);
      n.crystal.rotation.y=angle+(left+1-k*k*(3-2*k))*Math.PI/2;
      n.crystal.position.y=1.6+.11*Math.sin(Math.PI*k);
      const aligned=left===0&&k===1;
      n.crystal.material=aligned?cyan:windowLight;
      n.ray.visible=aligned&&this.seed.visible;
    }
    this.nursery.visible=s.hasFlag(core.id)&&near(tree);
    this.canopy.visible=s.hasFlag(tree.id);
    this.bench.visible=this.canopy.visible&&age<0;
    if(age>=0&&!this.family){
      const family=this.family=new Group();
      const keeper=new Group(),iri=iriModel();
      keeperBody(keeper,cyan);
      keeper.scale.setScalar(.55);
      keeper.position.set(-2.12,1.62,.06);
      iri.scale.setScalar(.69);
      iri.position.set(-1.18,.93,1.23);
      family.add(keeper,iri);
      this.nursery.add(family);
    }
    if(this.family){
      this.family.visible=age>=0;
      const u=Math.min(1,Math.max(0,(age-1.8)/3.6));
      this.family.position.y=-3.5*(1-u*u*(3-2*u));
      this.family.children[1]!.position.y=.93+.09*Math.sin(time*3);
      this.family.children[0]!.rotation.y=.46+.3*Math.min(1,Math.max(0,age-9));
    }
    const k=age<0?1:Math.min(1,age/4);
    this.canopy.scale.setScalar(.02+.98*k*k*(3-2*k));
    for(const {p,g,gate} of this.gates){
      const aim=bearingPoint(s,p,x,z);
      g.visible=this.canopy.visible&&near(aim);
      if(g.visible)g.position.set(aim.x,height(aim),aim.z);
      // Beaten, it only breathes out air.
      if(g.visible)gate.draw(time,s.hasFlag(p.id)?0:1,s.hasFlag(p.id));
      if(s.hasFlag(p.id))gate.light.color.setHex(0x63d8b8);
    }
    for(const {p,g,plant} of this.sites){
      g.visible=this.canopy.visible&&near(p)&&(scope.cuttings||s.hasFlag(p.id));
      plant.visible=s.hasFlag(p.id);
    }
  }
  dispose(){
    this.root.removeFromParent();
    this.root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  }
}

import {heartSeed} from '../world/HeartSeed.ts';
