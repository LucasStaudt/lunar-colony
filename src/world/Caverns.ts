import {LavaTube} from './LavaTube.ts';
import {Vector3,Group,CylinderGeometry,OctahedronGeometry,SphereGeometry,DoubleSide} from 'three';
import type {GameServices} from '../app/services.ts';
import type {GameState} from '../core/GameState.ts';
import {probes,tubes} from '../progression/archive.ts';
import {bar,piece,enamel,lit} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {terrainHeight} from './terrainHeight.ts';
import {capsuleCollider} from './collision.ts';

const hull=enamel(0xf6dbae),rust=enamel(0xc85823),panel=enamel(0x294478),rim=enamel(0x263042);
const amber=lit(0xffac45);
const dish=enamel(0xffecd4);
dish.side=DoubleSide;

function wreck(host:GameServices,p:typeof probes[number],i:number){
  const root=new Group(),body=new Group(),y=terrainHeight(p.x,p.z);
  root.position.set(p.x,y,p.z);
  body.rotation.set(.24,i?-.62:.37,i?.32:-.23);
  root.add(body);
  piece(body,new CylinderGeometry(.84,1.16,1.6,8),hull,0,.82,0);
  piece(body,new CylinderGeometry(1,1.07,.28,8),rust,0,.88,0);
  bar(body,rim,0,1.9,0,.16,1.1,.16);
  if(!i){
    const bowl=piece(body,new SphereGeometry(1.15,12,5,0,Math.PI*2,Math.PI*.67,Math.PI*.33),dish,0,3.25,0);
    bowl.rotation.x=-.66;
    bar(body,rust,0,2.48,.21,.07,.87,.07);
  }else{
    bar(body,rim,0,2.36,0,1.45,.5,.55);
    for(const x of [-.39,.39])piece(body,new CylinderGeometry(.19,.19,.62,8),panel,x,2.38,0).rotation.x=Math.PI/2;
  }
  for(const d of [-1,1]){
    const wing=new Group();
    wing.position.set(d*1.03,.88,0);
    wing.rotation.z=d===1?-.33:.07;
    body.add(wing);
    bar(wing,rim,d*1.45,0,0,3,.14,1.55);
    for(let j=0;j<(d===1?3:5);j++)bar(wing,panel,d*(.32+j*.57),.085,0,.52,.05,1.4);
    for(const z of [-.6,.6])bar(body,rust,d*.96,.32,z,.15,1.48,.15).rotation.z=d*.63;
    root.updateMatrixWorld(true);
    const at=(u:number)=>wing.localToWorld(new Vector3(d*u,0,0));
    host.addSolid([capsuleCollider(p.id+d,at(.3),at(2.45),.55)]);
  }
  const core=(h:number)=>body.localToWorld(new Vector3(0,h,0));
  host.addSolid([capsuleCollider(p.id+'-body',core(.6),core(1.15),.98),capsuleCollider(p.id+'-mast',core(1.6),core(2.6),.3)]);
  for(let j=0;j<8;j++){
    const x=Math.sin(j*4.6)*(3+j*.42),z=2+j*.83;
    bar(root,j%2?rust:hull,x,terrainHeight(p.x+x,p.z+z)-y+.05,z,.23,.22,.8).rotation.y=j;
  }
  mergeStaticMeshes(root);
  const light=piece(root,new OctahedronGeometry(.22),amber,0,1.8,i?-.9:.9);
  host.scene.add(root);
  return {root,light,p};
}

export class Caverns {
  private wrecks:ReturnType<typeof wreck>[];
  private caves:LavaTube[];
  constructor(host:GameServices){
    this.wrecks=probes.map((p,i)=>wreck(host,p,i));
    this.caves=tubes.map(p=>new LavaTube(host,p));
  }
  reveal(id:string){
    const c=this.caves.find(a=>a.site.id===id);
    c?.reveal();
  }
  update(s:GameState,x:number,z:number,time:number){
    for(const {root,light,p} of this.wrecks){
      root.visible=(p.x-x)**2+(p.z-z)**2<140**2;
      light.visible=!s.hasFlag(p.id);
      light.scale.setScalar(1+.32*Math.sin(time*5));
    }
    for(const cave of this.caves)cave.update(s,x,z,time);
  }
}
