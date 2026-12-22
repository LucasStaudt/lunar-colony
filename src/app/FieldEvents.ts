import {propCollider} from '../world/propColliders.ts';
import {DodecahedronGeometry, Group, OctahedronGeometry, SphereGeometry, TorusGeometry} from 'three';
import {flags} from '../progression/objectives.ts';
import {SaltadorModel} from '../creatures/SaltadorModel.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {bar, cyan, lit, navy, piece, rust, shell, windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {toon} from '../rendering/toon.ts';
import {t} from '../ui/strings.ts';
import {createGlow} from '../utils/glowTexture.ts';
import {smoothstep} from '../utils/math.ts';
import type {ColliderSet} from '../world/ColliderSet.ts';
import {capsuleCollider} from '../world/collision.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {worldData} from '../world/worldData.ts';
import type {GameServices} from './services.ts';

export const seam={x:34,z:-17.1,flag:'glass-pocket-open'};
function spot(id:string,x:number,z:number,promptKey:Interactable['promptKey']):Interactable{
  return {id,x,z,y:terrainHeight(x,z)+.5,range:2.2,promptKey};
}
const paw=spot('field-paw',25,-4,'freePaw');
const bud=spot('field-bud',worldData.moonflower.x,worldData.moonflower.z,'nightNectar');
const vein=spot('field-vein',seam.x,-26,'takeVein');
function ground(x:number,z:number){
  const g=new Group();
  g.position.set(x,terrainHeight(x,z),z);
  return g;
}

function rescueSite(){
  const group=ground(paw.x,paw.z);
  bar(group,navy,-.86,.26,0,.45,.58,.34).rotation.z=.2;
  bar(group,rust,-.86,.36,.17,.32,.14,.04);
  bar(group,shell,-.99,.8,0,.046,.83,.046).rotation.z=.17;
  bar(group,navy,-.45,.08,0,.83,.05,.05);
  mergeStaticMeshes(group);
  const lamp=piece(group,new SphereGeometry(.102,7,5),lit(0xff593b),-1.06,1.2,0);
  const halo=createGlow(0xff5629,1.8);
  lamp.add(halo);
  const snare=new Group();
  group.add(snare);
  for(let i=0;i<2;i++){
    const wire=piece(snare,new TorusGeometry(.36,.028,5,19),rust,0,.19+i*.074,0);
    wire.rotation.x=1.42+i*.3;
  }
  return {group,lamp,halo,snare};
}

function moonflower(){
  const group=ground(bud.x,bud.z);
  const green=toon(0x327273);
  bar(group,green,0,.54,0,.073,1.16,.073);
  for(let i=0;i<5;i++){
    const leaf=piece(group,new SphereGeometry(1,7,4),green,0,.14,0);
    leaf.scale.set(.18,.068,.72);
    leaf.rotation.set(-.34,i*1.27,0,'YXZ');
    leaf.translateZ(.46);
  }
  mergeStaticMeshes(group);
  const violet=lit(0xa08bff),pink=lit(0xffacdd);
  const petals=Array.from({length:12},(_,i)=>{
    const pivot=new Group();
    group.add(pivot);
    pivot.position.y=1.05;
    pivot.rotation.order='YXZ';
    pivot.rotation.y=i*Math.PI/6;
    const petal=piece(pivot,new OctahedronGeometry(1),i%2?violet:pink,0,0,.34);
    petal.scale.set(.18,.086,i%2?.43:.3);
    return pivot;
  });
  const pollen=piece(group,new SphereGeometry(.16,9,6),windowLight,0,1.2,0);
  const glow=createGlow(0xc47dff,3);
  glow.position.y=1.2;
  group.add(glow);
  return {group,petals,pollen,glow};
}

function pocket(host:GameServices){
  const group=ground(vein.x,-25);
  const {x,y,z}=group.position;
  const stone=toon(0x908780),dark=toon(0x645e60);
  const rock=new DodecahedronGeometry(1);
  function slab(dx:number,dy:number,dz:number,w:number,h:number,d:number,tilt:number){
    const mesh=piece(group,rock,tilt>0?stone:dark,dx,dy,dz);
    mesh.scale.set(w,h,d);
    mesh.rotation.set(.07,tilt*.65,tilt);
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)slab(side*(2.65+i*.12),1,2-i*2,1.74,3.95-i*.21,2.23,side*(.2-i*.15));
    for(let i=0;i<4;i++)slab(side*(3.5+i*.48),.1,1.8-i*1.35,1.8,2.7-i*.44,1.87,side*.37);
    const sx=x+side*2.85;
    for(const h of [.36,2.47])host.addSolid([capsuleCollider('pocket-wall',{x:sx,y:y+h,z:z-2},{x:sx,y:y+h,z:z+2},1.43)]);
  }
  slab(0,1,-3,3.4,3.8,1.56,-.12);
  slab(0,4.1,0,4.35,1.44,4.5,.08);
  // Fractured overhang and scattered breccia keep the opening uneven.
  slab(-1.6,3.52,2.22,1.69,1.12,1.34,-.35);
  slab(1.91,2.89,2.19,1.14,1.61,1.76,.39);
  slab(-2.7,3.68,-.82,2.48,1.72,2.62,-.47);
  for(let i=0;i<14;i++){
    const side=i%2?1:-1;
    const r=.14+.41*(.5+.5*Math.sin(i*2.45));
    slab(side*(1.62+i*.18),-.44,3.85+.74*Math.sin(i),r,r*1.36,r*1.42,.43*side);
  }
  // Outer shoulders of the outcrop, lower and wider than the passage walls.
  for(const side of [-1,1])host.addSolid([capsuleCollider('pocket-shoulder',{x:x+side*4,y:y+.3,z:z+1.5},{x:x+side*5,y,z:z-2},1.5),
    capsuleCollider('pocket-rubble',{x:x+side*2.5,y:y-.25,z:z+3.9},{x:x+side*4,y:y-.25,z:z+3.7},.85)]);
  for(const h of [.3,2.5])host.addSolid([capsuleCollider('pocket-back',{x:x-2,y:y+h,z:z-3},{x:x+2,y:y+h,z:z-3},1.25)]);
  for(const dz of [-2,0,2])host.addSolid([capsuleCollider('pocket-ceiling',{x:x-2,y:y+4.23,z:z+dz},{x:x+2,y:y+4.23,z:z+dz},1.2)]);
  mergeStaticMeshes(group);
  const plug=piece(group,rock,stone,0,1.31,2.18);
  plug.scale.set(2.91,3.12,1.65);
  plug.rotation.z=-.36;
  host.addSolid([capsuleCollider('pocket-plug',{x,y,z:z+2.18},{x,y:y+2.7,z:z+2.18},1.61)]);
  const gems=ground(vein.x,vein.z);
  for(let i=-2;i<=2;i++){
    const shard=piece(gems,new OctahedronGeometry(1),i%2?cyan:windowLight,i*.29,.41,.25*Math.abs(i));
    shard.scale.set(.23,.98-.19*Math.abs(i),.23);
    shard.rotation.z=-i*.32;
  }
  mergeStaticMeshes(gems);
  const glow=createGlow(0x7fffee,3);
  glow.position.y=.62;
  gems.add(glow);
  host.scene.add(group,gems);
  return {group,plug,gems};
}

export class FieldEvents {
  private readonly host:GameServices;
  private readonly solids:ColliderSet;
  private readonly site=rescueSite();
  private beaconSolid=false;
  private readonly flower=moonflower();
  private readonly cave:ReturnType<typeof pocket>;
  private pet?:SaltadorModel;
  private freed=Infinity;
  private bloom=0;
  private opening=0;
  private initialized=false;
  private night=false;
  constructor(host:GameServices,solids:ColliderSet){
    this.host=host;
    this.solids=solids;
    this.cave=pocket(host);
    this.site.group.visible=false;
    host.scene.add(this.site.group,this.flower.group);
  }
  interactables(){return [paw,bud,vein];}
  isAvailable(id:string){
    const s=this.host.state;
    if(id===paw.id)return s.hasFlag(flags.saltadorSeen) && !s.hasFlag(id);
    if(id===bud.id)return this.night && this.bloom>.6 && !s.hasFlag(id);
    if(id===vein.id)return this.opening===1 && !s.hasFlag(id);
  }
  use(id:string){
    if(!this.isAvailable(id))return false;
    const h=this.host;
    if(id===paw.id){
      this.freed=0;
      h.sound('creature-chirp',{at:paw});
    }else{
      const nectar=id===bud.id;
      if(!h.giveItems(nectar?'item-alien-gel':'item-iron',1)){
        h.hud.showFieldLine(t('toastInventoryFull'));
        return true;
      }
      h.sound(nectar?'gardenSong':'pickup');
    }
    h.state.setFlag(id);
    return true;
  }
  celebrate(p:{x:number;y:number;z:number}){
    this.host.hud.showFieldLine(t('harvestCheer'),true);
    this.host.sound('luna-mugs');
    this.host.sound('gardenSong');
    for(let i=0;i<3;i++)this.host.rings.spawn(p.x,p.y+.47+i*.31,p.z,0,1,0,1.7+i*.35,.84+i*.33,{color:i===1?0x81ffe3:0xffca61});
  }
  update(dt:number,time:number,x:number,z:number,night:boolean){
    const {state,hud}=this.host;
    const quiet=hud.updateFieldLine(dt);
    const d=Math.hypot(x-paw.x,z-paw.z);
    const introduced=state.hasFlag(flags.saltadorSeen);
    const free=state.hasFlag(paw.id);
    if(quiet){
      if(introduced && d<10.5 && !free && state.setFlag('paw-sos')){
        this.host.sound('mayday');
        this.host.hud.showFieldLine(t('rescuePing'));
      }else if(Math.hypot(x-24,z+20)<5 && state.setFlag('tic3-tape')){
        this.host.sound('radio');
        this.host.hud.showFieldLine(t('lostTape'));
      }
    }
    this.site.group.visible=introduced && d<31;
    if(this.site.group.visible){
      if(!this.beaconSolid){
        this.beaconSolid=true;
        this.host.addSolid([propCollider('paw-beacon',paw.x-.9,paw.z,0,{half:0,radius:.26,y:.1,top:1.05})]);
      }
      this.rescue(dt,time,free);
    }
    this.night=night;
    const dist=Math.hypot(x-bud.x,z-bud.z);
    // Nothing living shows before the first creature. Once open at night, its light carries down to Collins.
    const near=introduced && dist<(night?85:39);
    this.flower.group.visible=near;
    if(near){
      const {petals,pollen,glow}=this.flower;
      const target=night?1:0;
      const prev=this.bloom;
      this.bloom=Math.min(1,Math.max(0,prev+(target?dt:-dt)*.47));
      if(prev<.55 && this.bloom>=.55 && quiet)this.host.sound('glyph',{at:bud,intensity:.45});
      const k=smoothstep(0,1,this.bloom);
      petals.forEach((p,i)=>p.rotation.x=-1.39+k*(i%2?1.33:.91));
      glow.material.opacity=k*(.57+.16*Math.sin(time*2));
      pollen.visible=!state.hasFlag(bud.id) && k>.44;
    }else this.bloom=0;
    this.updateCave(dt,Math.hypot(x-vein.x,z-vein.z),state.hasFlag(seam.flag));
    this.initialized=true;
  }
  private rescue(dt:number,time:number,free:boolean){
    const {group,lamp,halo,snare}=this.site;
    const pet=this.pet??=new SaltadorModel();
    const body=pet.root;
    if(!body.parent)group.add(body);
    this.freed+=dt;
    const k=free?smoothstep(.26,1.27,this.freed):0;
    const hop=4*k*(1-k);
    body.position.set(1.26*k,hop*.96+terrainHeight(paw.x+1.26*k,paw.z)-group.position.y,0);
    body.rotation.set(.27*(1-k),.87-1.9*k,free?0:.19+.043*Math.sin(time*16));
    body.scale.setScalar(.84);
    pet.pose(k===1?0:k,time,dt);
    snare.visible=!free || this.freed<.42;
    snare.position.y=free?-.34*Math.min(1,this.freed/.42):0;
    if(free)lamp.material=cyan;
    halo.visible=!free && time%2<.96 && time%.32<.19;
  }
  private updateCave(dt:number,d:number,open:boolean){
    const {group,gems,plug}=this.cave;
    group.visible=d<98;
    if(open && this.opening<1){
      if(!this.initialized || d>48)this.opening=1;
      else if(dt>0){
        if(!this.opening){
          this.host.sound('rock-crack',{at:vein});
          this.host.dust.burst(vein.x,group.position.y+1,vein.z+3,25,2,.5);
        }
        this.opening=Math.min(1,this.opening+dt*.88);
      }
      plug.position.y=1.31-5*smoothstep(0,1,this.opening);
      if(this.opening===1){
        plug.visible=false;
        this.solids.replace('pocket-plug',[]);
      }
    }
    gems.visible=group.visible && open && !this.host.state.hasFlag(vein.id);
  }
}
