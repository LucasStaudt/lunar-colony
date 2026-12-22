import {
  BoxGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, Scene, TorusGeometry,
  type Material, type BufferGeometry,
} from 'three';
import {axisFrames,orient} from './AxisFrame.ts';
import type {AxisTravel} from '../progression/axis.ts';
import {buildVaultSky} from './VaultSky.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {PlayerModel} from '../player/PlayerModel.ts';
import {disposeObject3D} from '../utils/dispose.ts';
import type {Chamber, Pad} from '../progression/chambers.ts';
import {terrainHeight} from './terrainHeight.ts';

const mint=0x77ffdd, gold=0xffb442, ivory=0xffebc3;
const lit=(color:number)=>new MeshBasicMaterial({color});
const matte=(color:number)=>new MeshLambertMaterial({color,flatShading:true});

function part(g:Group,shape:BufferGeometry,mat:Material,x:number,y:number,z:number) {
  const mesh=new Mesh(shape,mat);
  mesh.position.set(x,y,z);
  g.add(mesh);
  return mesh;
}

function hoop(g:Group,r:number,y:number,mat:Material,thickness=.045) {
  const ring=part(g,new TorusGeometry(r,thickness,6,48),mat,0,y,0);
  ring.rotation.x=Math.PI/2;
  return ring;
}

/** Twin fractured arches. The open centre is the interaction spot. */
export function vaultGate(site:Chamber,first:boolean) {
  const g=new Group(),stone=matte(0x273049),light=lit(site.id==='vault-axis'?0xd2a0ff:first?mint:gold);
  g.position.set(site.x,terrainHeight(site.x,site.z),site.z);
  for(const side of [-1,1]){
    const x=1.93*side;
    const trunk=part(g,new CylinderGeometry(.31,.6,4.85,6),stone,x,1.7,0);
    trunk.rotation.z=side*.1;
    part(g,new BoxGeometry(.12,2.65,.12),light,x,2,.48).rotation.z=side*.1;
    const arc=part(g,new TorusGeometry(1.78,.125,6,22,2.38),light,0,2.2,0);
    arc.rotation.z=(side===1?0:Math.PI)+.38;
  }
  const base=hoop(g,1.6,.1,light);
  const verts=base.geometry.getAttribute('position');
  for(let i=0;i<verts.count;i++){
    verts.setZ(i,verts.getZ(i)+terrainHeight(site.x+verts.getX(i),site.z-verts.getY(i))-g.position.y);
  }
  const key=part(g,new OctahedronGeometry(.4),light,0,2.24,0);
  key.scale.y=1.9;
  key.userData.noMerge=true;
  mergeStaticMeshes(g);
  return {root:g,light,key,activeColor:light.color.getHex()};
}

function makePad(p:Pad,index:number) {
  const root=new Group(), g=new Group();
  root.add(g);
  root.position.set(p.x,p.top,p.z);
  const rock=matte(0x252341),tile=matte(0x587090),rim=lit(0x846e68);
  const r=p.radius;
  part(g,new CylinderGeometry(r,r*.73,.74,12),rock,0,-.41,0);
  part(g,new CylinderGeometry(r,r,.1,12),tile,0,-.05,0);
  part(g,new CylinderGeometry(r*.66,.28,1.8,6),rock,0,-1.59,0);
  hoop(g,r*.93,.04,rim,.065);
  hoop(g,r*.75,-.66,rim);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const tick=part(g,new BoxGeometry(.09,.04,i%3===0?.56:.21),rim,
      Math.sin(a)*r*.79,.026,Math.cos(a)*r*.79);
    tick.rotation.y=a;
  }
  if(p.role==='span'||p.role==='left'||p.role==='right'){
    const count=p.role==='span'?index-2:p.role==='left'?1:2;
    for(let j=0;j<count;j++)part(g,new BoxGeometry(.21,.08,1.4),rim,(j-(count-1)/2)*.52,.055,0);
  } else {
    hoop(g,1.15,.055,rim,.08);
    if(p.role==='pivot'||p.role==='shuttle'){
      for(const sign of [-1,1]){
        const stripe=part(g,new BoxGeometry(.21,.07,1.28),rim,sign*.43,.06,0);
        stripe.rotation.y=sign*.72;
      }
    }
    if(p.role==='seal'){
      for(const sign of [-1,1])part(g,new BoxGeometry(.94,.06,.17),rim,sign*.35,.06,0).rotation.y=sign*.58;
    }
  }
  mergeStaticMeshes(g);
  const jewel=part(root,new OctahedronGeometry(.52),rim,0,1.45,0);
  jewel.visible=p.role==='exit';
  jewel.scale.y=1.65;
  return {root,rim,jewel,materials:[tile,rock,rim]};
}

export class GravityVault {
  readonly scene=new Scene();
  readonly suit=new PlayerModel();
  private readonly tiles:ReturnType<typeof makePad>[];
  readonly frame=new Group();
  private readonly field=new Group();
  private readonly aura=lit(mint);
  private readonly shade=new Group();

  constructor(pads:Pad[],first:boolean) {
    const axis=pads[0]?.face!==undefined;
    buildVaultSky(this.scene,first?'wing':axis?'eater':'spine');
    const frames=axis?axisFrames(this.scene):undefined;
    const sun=new DirectionalLight(0xffdfa7,2.35);
    sun.position.set(-6,12,5);
    this.scene.add(sun,new HemisphereLight(0xddeeff,0xc396ef,1.8),this.frame);
    this.frame.add(this.suit.root,this.field,this.shade);
    this.tiles=pads.map(makePad);
    this.tiles.forEach((tile,i)=>{
      const parent=frames?.[pads[i]!.face??0]??this.scene;
      parent.add(tile.root);
    });
    const line=lit(ivory);
    for(const p of pads){
      if(p.role==='span'){
        const level=new Group();
        level.position.set(p.x,0,p.z);
        hoop(level,p.radius+.16,.05,line,.026);
        this.scene.add(level);
      }
    }
    hoop(this.field,.59,.09,this.aura,.034);
    const shadow=new MeshBasicMaterial({color:0x110e28,transparent:true,opacity:.53,depthWrite:false});
    part(this.shade,new CylinderGeometry(.49,.49,.012,18),shadow,0,.025,0);
  }

  draw(pads:Pad[],time:number,heavy:boolean,seals:Set<number>,ready:boolean,won:boolean,axis?:AxisTravel){
    if(axis)orient(this.frame,axis.angle);
    const pos=this.suit.root.position;
    this.field.position.copy(pos);
    this.aura.color.setHex(heavy?gold:mint);
    this.shade.visible=false;
    pads.forEach((p,i)=>{
      const tile=this.tiles[i]!;
      tile.root.position.set(p.x,p.top,p.z);
      const ghost=p.role==='span'&&!ready;
      for(const material of tile.materials){
        if(material.transparent===ghost)continue;
        material.transparent=ghost;
        material.depthWrite=!ghost;
        material.opacity=ghost?.34:1;
        material.needsUpdate=true;
      }
      const on=p.role==='exit'?ready:p.role==='seal'?seals.has(i):p.role==='span'?Math.abs(p.top)<.04:true;
      tile.rim.color.setHex(on?mint:p.role==='exit'?0xb88cab:gold);
      if(axis){
        const done=p.face!<axis.face;
        const active=p.face===axis.face;
        const color=p.role==='shuttle'?gold:0xd2a0ff;
        tile.rim.color.setHex(done||(active&&axis.charged)?mint:active?color:0x8674ad);
      }
      tile.jewel.visible=p.role==='exit'&&!won;
      tile.jewel.rotation.y=time*1.7;
      tile.jewel.position.y=1.6+Math.sin(time*2.6)*.18;
      if(!ghost&&p.face===axis?.face&&!axis?.turning&&Math.hypot(pos.x-p.x,pos.z-p.z)<p.radius && pos.y>=p.top-.03){
        this.shade.visible=true;
        this.shade.position.set(pos.x,p.top,pos.z);
        this.shade.scale.setScalar(1/(1+.15*(pos.y-p.top)));
      }
    });
  }

  dispose(){disposeObject3D(this.scene);}
}
