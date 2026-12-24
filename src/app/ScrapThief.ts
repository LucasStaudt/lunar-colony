import { DodecahedronGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';
import { lerpAngle, dampFactor, smoothstep } from '../utils/math.ts';
import { sphereCollider } from '../world/collision.ts';
import { SaltadorModel } from '../creatures/SaltadorModel.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import { bar, piece, windowLight } from '../rendering/OrbitModels.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { flags } from '../progression/objectives.ts';
import { t } from '../ui/strings.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import type { GameServices } from './services.ts';

// Follow the open side of the trench. The animal takes its own loose fitting,
// never a quest pickup or an item from the player's inventory.
const trail=[[-13,-23],[-11,-25],[-11.6,-28],[-9,-30],[-6.8,-32.3],[-6,-35]] as const;
const cup={id:'arca-cup',x:-5.48,z:-35};
const stolen='arca-thief-home';
/** Hit by the Pulsador: this animal is out of the story for good. */
const beaten='arca-thief-beaten';

function buildCache(){
  const cache=new Group(), mug=new Group(), bolt=new Group();
  const hull=toon(0xffe6bf), rim=toon(0xd4581c), dark=toon(0x193042);
  const metal=toon(0x728694), leaf=toon(0x75aa47);
  const floor=terrainHeight(cup.x,cup.z);
  cache.position.set(cup.x,floor,cup.z);
  // A scavenged heat shield, a nest of cable and a small collection of shiny things.
  for(const side of [-1,1]){
    const plate=bar(cache,side===1?rim:metal,-.64+side*.69,.51,-.96,.12,1.96,1.67);
    plate.rotation.z=side*.78;
    bar(cache,hull,-.64+side*.69,.51,-.11,.14,1.96,.065).rotation.z=plate.rotation.z;
    for(const z of [-.43,-1.44])
      bar(cache,dark,-.64+side*.75,.58,z,.05,2,.09).rotation.z=plate.rotation.z;
  }
  bar(cache,dark,-.64,.35,-1.69,1.25,1.1,.15);
  for(let i=0;i<3;i++){
    const loop=piece(cache,new TorusGeometry(.52-i*.047,.046,5,16),i===1?rim:dark,-.65,.14+i*.067,-.57);
    loop.rotation.x=Math.PI/2;
    loop.scale.y=.76;
  }
  for(let i=0;i<12;i++){
    const angle=1.08+i*.387,dx=1.91*Math.sin(angle)-.56,dz=1.52*Math.cos(angle)-.57;
    const r=.33+.32*Math.abs(Math.sin(i*4.65));
    const stone=piece(cache,new DodecahedronGeometry(r),toon(i%3===0?0x756666:0xb4a695),dx,
      terrainHeight(cup.x+dx,cup.z+dz)-floor-.08,dz);
    stone.rotation.set(i,.64*i,0);
    stone.scale.y=1.21;
  }
  for(let i=0;i<5;i++){
    const part=piece(cache,new CylinderGeometry(.12,.15,.12,6),i%2?windowLight:metal,-1.17-.12*i,.15,.12+.1*Math.cos(i));
    part.rotation.z=i*.49;
  }
  // The recovered part fits the other half of a makeshift night-light.
  bar(cache,dark,-.63,1.25,-.3,.63,.1,.38);
  piece(cache,new CylinderGeometry(.14,.19,.16,8),rim,-.63,1.37,-.3);
  for(let j=0;j<4;j++)
    bar(cache,j%2?dark:metal,.24*j-.25,.04,.18,.22,.14,.55).rotation.y=.24*j;
  piece(mug,new CylinderGeometry(.186,.155,.38,12),hull,0,.19,0);
  piece(mug,new CylinderGeometry(.169,.169,.012,12),dark,0,.381,0);
  piece(mug,new TorusGeometry(.185,.021,5,14),rim,0,.384,0).rotation.x=Math.PI/2;
  piece(mug,new TorusGeometry(.11,.032,6,12),rim,.21,.215,0);
  for(const side of [-1,1])
    bar(mug,leaf,.045*side,.185,.175,.068,.136,.028).rotation.z=-side*.62;
  mug.position.set(.1,.12,.17);
  mug.rotation.y=.52;
  piece(bolt,new CylinderGeometry(.144,.144,.18,6),rim,0,0,0).rotation.z=Math.PI/2;
  piece(bolt,new CylinderGeometry(.078,.078,.31,6),windowLight,.16,0,0).rotation.z=Math.PI/2;
  mergeStaticMeshes(cache);
  mergeStaticMeshes(mug);
  cache.add(mug);
  const light=piece(cache,new CylinderGeometry(.12,.12,.35,8),windowLight,-.63,1.59,-.3);
  return {cache,mug,bolt,light};
}

/** An optional, non-hostile encounter, independent of the combat director. */
export class ScrapThief {
  private readonly host:GameServices;
  private readonly props=buildCache();
  private animal?:SaltadorModel;
  private leg=-1;
  private phase=0;
  private wait=0;
  private settled=Infinity;
  private readonly hopTime=[.94,1.08,.86,1.12,.97];
  private turn(target:number,dt:number){
    const body=this.animal!.root;
    body.rotation.y=lerpAngle(body.rotation.y,target,dampFactor(10,dt));
  }
  constructor(host:GameServices){
    this.host=host;
    const {cache,bolt}=this.props;
    cache.visible=bolt.visible=false;
    host.addSolid([-1,1].map(side=>sphereCollider('den-'+side,
      {x:cup.x-.64+side*1.08,y:cache.position.y+.38,z:cup.z-.9},.55)));
    // The ring of stones round the den. The mouth, towards the player's approach, stays open.
    for(let i=1;i<11;i++){
      const angle=1.08+i*.387,dx=1.91*Math.sin(angle)-.56,dz=1.52*Math.cos(angle)-.57,r=.33+.32*Math.abs(Math.sin(i*4.65));
      if(r>.4)host.addSolid([sphereCollider('den-stone-'+i,{x:cup.x+dx,y:terrainHeight(cup.x+dx,cup.z+dz)+r*.2,z:cup.z+dz},r)]);
    }
    host.addSolid([sphereCollider('den-back',{x:cup.x-.64,y:cache.position.y+.58,z:cup.z-1.62},.68)]);
    host.scene.add(cache,bolt);
  }
  interactables():Interactable[]{
    return [{...cup,y:terrainHeight(cup.x,cup.z)+.35,range:2.4,promptKey:'cupPrompt'}];
  }
  isAvailable(id:string){
    if(id===cup.id)return !this.host.state.hasFlag(cup.id);
  }
  use(id:string){
    if(!this.isAvailable(id))return false;
    const {state,hud}=this.host;
    if(!state.setFlag(cup.id))return false;
    this.host.sound('luna-call');
    hud.showToast(t('cupMemory'));
    this.props.mug.visible=false;
    return true;
  }
  /** The push cone reached it: it lets go of the part and bursts into dust and gel, like any other. */
  onPush(origin:{x:number;y:number;z:number},aimX:number,aimZ:number,range:number,cos:number):boolean{
    const body=this.animal?.root;
    if(!body?.visible||this.host.state.hasFlag(beaten))return false;
    const dx=body.position.x-origin.x,dz=body.position.z-origin.z,d=Math.hypot(dx,dz);
    if(d>range+.5||d>.6&&(dx*aimX+dz*aimZ)/d<cos)return false;
    this.host.state.setFlag(beaten);
    const {x,y,z}=body.position;
    this.host.dust.burst(x,y+.3,z,34,2.4,.6);
    this.host.sound('push-hit',{at:body.position});
    const n=this.host.giveItems('item-alien-gel',2);
    if(n>0)this.host.hud.showToast(t('toastCollected',{amount:n,item:t('itemGelName')}));
    body.visible=this.props.bolt.visible=false;
    return true;
  }
  update(dt:number,time:number,x:number,z:number){
    const {state}=this.host;
    const {cache,mug,bolt}=this.props;
    const close=Math.hypot(x-cup.x,z-cup.z)<46;
    cache.visible=close;
    mug.visible=!state.hasFlag(cup.id);
    // Anne's mug is an early clue. Finding it never skips the later chase.
    if(!state.hasFlag(flags.saltadorSeen)||state.hasFlag(beaten)){
      this.props.light.visible=bolt.visible=false;
      if(this.animal)this.animal.root.visible=false;
      return;
    }
    const home=state.hasFlag(stolen);
    this.props.light.visible=home;
    if(home){
      const nearby=Math.hypot(x-cup.x,z-cup.z)<19;
      bolt.visible=close;
      this.settled+=dt;
      const place=smoothstep(0,.64,this.settled);
      bolt.position.set(cup.x-.52-.11*place,cache.position.y+.73+1.08*place,cup.z-.3*place);
      bolt.rotation.y=0;
      this.props.light.scale.y=.01+.99*place;
      if(this.animal)this.animal.root.visible=nearby;
      if(!nearby)return;
      const pet=this.animal??=new SaltadorModel();
      if(!pet.root.parent)this.host.scene.add(pet.root);
      pet.root.visible=true;
      const back=smoothstep(.4,1.21,this.settled);
      pet.root.position.set(-6-.13*back,terrainHeight(-6,-35)+.27*back,-35-.58*back);
      this.turn(Math.atan2(x+6,z+35),dt);
      pet.root.rotation.x=-.31*(1-back);
      pet.root.rotation.z=.075*Math.sin(time*1.5);
      pet.pose(0,time,dt);
      return;
    }
    const [sx,sz]=trail[0];
    const distance=Math.hypot(x-sx,z-sz);
    bolt.visible=distance<37;
    if(distance>=37){
      if(this.animal)this.animal.root.visible=false;
      return;
    }
    const animal=this.animal??=new SaltadorModel();
    if(!animal.root.parent)this.host.scene.add(animal.root);
    const body=animal.root;
    body.visible=true;
    if(this.leg<0){
      body.position.set(sx,terrainHeight(sx,sz),sz);
      this.turn(Math.atan2(x-sx,z-sz),dt);
      body.rotation.x=.14+.13*Math.sin(time*2.8);
      bolt.position.set(sx+.28,terrainHeight(sx+.28,sz+.35)+.16,sz+.35);
      animal.pose(0,time,dt);
      if(distance<8.4 && dt>0){
        this.leg=0;
        this.host.sound('creature-chirp',{at:body.position});
      }
      return;
    }
    const [ax,az]=trail[this.leg]!,[bx,bz]=trail[this.leg+1]!;
    const waiting=this.leg>0 && this.phase===0 && Math.hypot(x-ax,z-az)>7 && Math.hypot(x-cup.x,z-cup.z)>6 && this.wait<2.4;
    if(waiting)this.wait+=dt;
    else this.phase=Math.min(1,this.phase+dt/this.hopTime[this.leg]!);
    const u=Math.max(0,Math.min(1,(this.phase-.2)/.6));
    const px=ax+(bx-ax)*u,pz=az+(bz-az)*u;
    const lift=4*u*(1-u), distanceXZ=Math.hypot(bx-ax,bz-az);
    const floor=terrainHeight(ax,az)*(1-u)+terrainHeight(bx,bz)*u;
    body.position.set(px,Math.max(terrainHeight(px,pz),floor+lift*(.62+distanceXZ*.19)),pz);
    this.turn(waiting?Math.atan2(x-ax,z-az):Math.atan2(bx-ax,bz-az),dt);
    body.rotation.x=waiting?-.1:.36*lift*(2*u-1)+.24*Math.sin(Math.PI*Math.min(1,this.phase*5));
    body.rotation.z=waiting?.17*Math.sin(this.wait*3):.09*lift*(this.leg%2?1:-1);
    animal.pose(this.phase,time,dt);
    const grab=this.leg===0?smoothstep(0,.21,this.phase):1;
    const carry=.36*grab;
    bolt.position.set(px+.28*(1-grab)+carry*Math.sin(body.rotation.y),
      body.position.y+.16+(.48-.1*lift)*grab,pz+.35*(1-grab)+carry*Math.cos(body.rotation.y));
    bolt.rotation.set(body.rotation.x,body.rotation.y,.19*lift);
    if(this.phase===1){
      this.host.dust.burst(px,body.position.y,pz,5,.76,.18);
      this.leg++;
      this.phase=this.wait=0;
      if(this.leg===trail.length-1){
        this.settled=0;
        state.setFlag(stolen);
        this.host.sound('tool-lock',{at:body.position,intensity:.4});
      }
    }
  }
}

