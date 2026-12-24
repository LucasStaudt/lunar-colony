import {CollinsMoments} from './CollinsMoments.ts';
import {dampFactor,lerpAngle} from '../utils/math.ts';
import {present} from '../colony/freight.ts';
import {Group,Vector3,type PerspectiveCamera} from 'three';
import type {GameServices} from './services.ts';
import type {Survivor} from '../npc/Survivor.ts';
import type {PlayerModel} from '../player/PlayerModel.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {route,station} from '../colony/shifts.ts';
import {flags} from '../progression/objectives.ts';
import {terminals,flightCrew} from '../progression/landing.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {bar,cyan,navy,rust,shell,steel,windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {dayCycleConfig} from '../world/dayCycle.ts';
import {CrewStations} from '../world/CrewStations.ts';
import {type StringKey,t} from '../ui/strings.ts';

type Member={survivor:Survivor;model:PlayerModel};
import {collectBonus} from '../progression/afterglow.ts';
const store={x:-4,z:14,id:'crew-stores'};
// Who has moved into the base (order: Cado, Guga, Lucia, Anne). Where each
// one works and what they hold lives in world/CrewStations.ts.
const homeFlags=[flags.pulsadorUpgraded,flags.luna3Heard,flags.crewHome,flags.firstPlanted] as const;
const topics=['crewTea','crewEarth','crewSeeds','crewBunks','crewLight','crewBoots'] as const;
const replies=['replyTea','replyEarth','replySeeds','replyBunks','replyLight','replyBoots'] as const;
export class Residents {
  private readonly host:GameServices;
  private readonly members:Member[];
  private readonly chest=new Group();
  private readonly trays=new Group();
  private time=0;
  private cheerTime=Infinity;
  cheer(){this.cheerTime=0;}
  private receiving=false;
  private table:readonly {x:number;z:number;facing:number}[]|null=null;
  /** Around the canteen table (same order as the members), or back to work. */
  gather(places:readonly {x:number;z:number;facing:number}[]|null){
    this.table=places;
    this.destinations.clear();
    this.visits.clear();
    if(places)this.cheerTime=Infinity;
  }
  get gathered(){
    return !!this.table&&this.members.every((m,i)=>!this.host.state.hasFlag(homeFlags[i]!)||m.survivor.mode==='following'||
      this.destinations.get(m)==='table'&&m.survivor.mode==='idle');
  }
  private pieces:Group[]=[];
  private readonly caption=document.createElement('div');
  private readonly projection=new Vector3();
  private readonly visits = new Map<Member,{near:boolean;age:number;yaw:number}>();
  private readonly destinations=new Map<Member,string>();
  private readonly moments:CollinsMoments;
  private readonly stations:CrewStations;
  private readonly at:number[]=[-1,-1,-1,-1];
  private readonly chat={id:'luna-chat',x:-15.5,z:21.4};
  private readonly load=bar(this.chest,cyan,0,.82,.4,1,.08,.04);
  constructor(host:GameServices,members:Member[]){
    this.host=host;this.members=members;
    this.moments=new CollinsMoments(host);
    this.stations=new CrewStations(host.scene);
    this.caption.className='crew-note';
    this.caption.hidden=true;
    host.hud.container.append(this.caption);
    host.scene.add(this.chest,this.trays);
    this.chest.position.set(store.x,terrainHeight(store.x,store.z),store.z);
    bar(this.chest,navy,0,.43,0,1.66,.86,.8);
    bar(this.chest,rust,0,.93,0,1.74,.14,.88);
    for(const i of [-1,1])bar(this.chest,steel,i*.62,.49,0,.13,.97,.83);
    for(let i=0;i<3;i++)bar(this.chest,shell,i*.24-.24,.5,.42,.17,.21,.04);
    this.load.userData.noMerge=true;
    mergeStaticMeshes(this.chest);
    for(const x of [-26.28,-4.72]){
      const y=terrainHeight(x,21);
      bar(this.trays,navy,x,y+.68,21,.75,.18,3.32);
      for(const z of [19.7,22.3])bar(this.trays,steel,x,y+.31,z,.61,.75,.22);
      for(const dz of [-1,1]){
        const z=21.1+dz;
        bar(this.trays,steel,x,y+.84,z-.42,.59,.21,.45);
        bar(this.trays,navy,x,y+.88,z+.4,.57,.28,.48);
        bar(this.trays,cyan,x,y+1.03,z+.4,.4,.028,.28);
        const part=new Group();
        bar(part,dz>0?rust:windowLight,0,0,0,.36,.17,.19);
        bar(part,navy,0,0,0,.075,.18,.2);
        this.pieces.push(part);
        this.host.scene.add(part);
      }
    }
    mergeStaticMeshes(this.trays);
  }
  /** Who went out for the player when the air ended: out of `fetcher`, back to work in a while. */
  private attending:{i:number;left:number;x:number;z:number}|null=null;
  private lastFetch=-1;
  /**
   * The next resident free to go and fetch somebody, taking turns; null while
   * the player is alone on the Moon. `bring` puts them face to face.
   */
  fetcher():{line:StringKey;bring(x:number,z:number,facing:number):void}|null{
    const lines=['fetchCado','fetchGuga','fetchLucia','fetchAnne'] as const;
    for(let k=1;k<=this.members.length;k++){
      const i=(this.lastFetch+k)%this.members.length,{survivor}=this.members[i]!;
      if(!this.host.state.hasFlag(i?homeFlags[i]!:flags.survivorHome)||survivor.mode!=='idle'&&survivor.mode!=='walking')continue;
      return {line:lines[i]!,bring:(x,z,facing)=>{
        this.lastFetch=i;
        const {x:bx,z:bz}=survivor.position;
        survivor.place(x,z,'idle',facing);
        this.attending={i,left:7,x:bx,z:bz};
      }};
    }
    return null;
  }
  interactables():Interactable[]{
    const regular:Interactable[]=[store,this.chat].map(p=>({...p,y:terrainHeight(p.x,p.z)+.6,range:2.55,promptKey:p===store?'crewCollect':'crewListen'}));
    return regular.concat(this.moments.points);
  }
  private pair(){
    if(this.receiving||flightCrew.some((_,i)=>route(i,this.time).chat&&!present(this.host.state.network,i,'moon')))return -1;
    for(let i=0;i<flightCrew.length;i++){
      const r=route(i,this.time);
      if(r.chat&&!r.rest&&!r.walking)return r.pair;
    }
    return -1;
  }
  isAvailable(id:string){
    const available=this.moments.available(id);
    if(available!==undefined)return available;
    if(id===store.id)return this.host.state.hasFlag(flags.survivorHome);
    if(id===this.chat.id)return this.host.state.hasFlag(terminals.tower.id)&&this.pair()>=0;
  }
  use(id:string){
    if(this.moments.use(id))return true;
    if(!this.isAvailable(id))return false;
    const {state,hud}=this.host;
    if(id===this.chat.id){
      const n=this.pair();
      hud.showTransmission('LUNA-1 · '+t('crewBreak'),t(topics[n]!)+'  '+t(replies[n]!));
      return true;
    }
    const b=state.stores;
    const take=(key:'scrap'|'soil'|'food'|'iron',item:Parameters<GameServices['giveItems']>[0])=>{
      const n=b[key]?this.host.giveItems(item,b[key]):0;
      b[key]-=n;return n;
    };
    const scrap=take('scrap','item-scrap'),soil=take('soil','item-regolith'),food=take('food','item-potato'),iron=take('iron','item-iron')+collectBonus(state,n=>this.host.giveItems('item-iron',n));
    const left=b.scrap+b.soil+b.food+b.iron;
    if(scrap+soil+food+iron){
      this.host.sound('pickup');
      hud.showToast(t('crewDelivery',{scrap,soil,food,iron,left}));
    }else hud.showToast(t(left?'crewFull':this.time>=dayCycleConfig.day?'crewOff':'crewPending',{n:Math.ceil(75-b.seconds)}));
    return true;
  }
  // One nearby label at a time. Do not queue chatter behind mission dialogue.
  showNearby(camera:PerspectiveCamera,x:number,z:number,quiet:boolean){
    const {state:s,hud}=this.host,b=s.stores;
    const hide=()=>{this.caption.hidden=true;};
    if(quiet||hud.cardBusy||hud.hasFieldLine||hud.radioBusy||hud.inventoryOpen||!this.chest.visible)return hide();
    let line='',px=store.x,pz=store.z,h=1.6;
    if(Math.hypot(x-store.x,z-store.z)<5.6){
      const count=b.scrap+b.soil+b.iron+b.food;
      if(count)line=t('stockLine',{a:b.scrap,b:b.soil,c:b.iron,d:b.food});
      else line=t(this.time>=dayCycleConfig.day?'crewOff':'crewPending',{n:Math.ceil(75-b.seconds)});
    }else if(!this.receiving&&flightCrew.some((_,i)=>!route(i,this.time).chat&&present(s.network,i,'moon'))&&this.trays.visible&&this.time<dayCycleConfig.day&&Math.abs(z-21)<3&&Math.abs(x-(station(this.time)<2?-26.28:-4.72))<3.3&&this.time%32>=5&&this.time%32<27){
      px=x< -15.5?-26.28:-4.72;pz=21;h=2.56;
      line=t('crewSort',{n:Math.ceil(75-b.seconds)});
    }else if(this.trays.visible&&Math.hypot(x-this.chat.x,z-this.chat.z)<8){
      const n=this.pair(),u=this.time%32;
      if(n>=0&&u>=5&&u<15){
        const side=u<10?-1:1;
        px=this.chat.x+.85*side;pz=this.chat.z;h=2.28;
        line=t((side<0?topics:replies)[n]!);
      }
    }
    if(!line)return hide();
    const v=this.projection.set(px,terrainHeight(px,pz)+h,pz).project(camera);
    if(v.z>1||v.z< -1||Math.abs(v.x)>.86||Math.abs(v.y)>.8)return hide();
    if(this.caption.textContent!==line)this.caption.textContent=line;
    this.caption.hidden=false;
    this.caption.style.left=Math.max(19,Math.min(81,50+50*v.x))+'%';
    this.caption.style.top=(50-50*v.y)+'%';
  }
  private chestSolid=false;
  private traysSolid=false;
  private readonly propsSolid=new Set<number>();
  update(time:number,x:number,z:number,receiving:boolean,dt:number){
    this.cheerTime+=dt;
    this.receiving=receiving;
    this.time=time;
    const s=this.host.state,b=s.stores;
    const near=Math.hypot(x+9,z-15)<72;
    const sorting=flightCrew.some((_,i)=>!route(i,time).chat&&present(s.network,i,'moon'));
    this.chest.visible=near&&s.hasFlag(flags.survivorHome);
    if(this.chest.visible&&!this.chestSolid){
      const {x,y,z}=this.chest.position;
      this.host.addSolid([capsuleCollider(store.id,{x:x-.48,y:y+.52,z},{x:x+.48,y:y+.52,z},.45)],
        [-.47,0,.47].map((dx,i)=>({id:'locker-'+i,x:x+dx,z,top:y+1,radius:.41})));
      this.chestSolid=true;
    }
    this.load.scale.x=.12+.88*Math.min(1,(b.scrap+b.food+b.soil+b.iron)/14);
    this.trays.visible=near&&s.hasFlag(terminals.tower.id);
    for(const [i,part] of this.pieces.entries()){
      part.visible=sorting&&i===station(time)&&this.trays.visible&&!receiving&&time<dayCycleConfig.day&&time%32>=5&&time%32<27;
      if(!part.visible)continue;
      const side=i<2?-1:1,tx=-15.5+side*10.78,tz=20.1+2*(i%2);
      const k=((time+Number(side>0))%2.5)/2.5;
      const lift=Math.sin(Math.PI*k);
      part.position.set(tx-side*.31*lift,terrainHeight(tx,tz)+1.024+.44*lift,tz-.42+.82*k);
      part.rotation.y=.8*lift;
      part.scale.setScalar(Math.min(1,k*9,(1-k)*9));
    }
    if(this.trays.visible&&!this.traysSolid){
      this.host.addSolid([-26.28,-4.72].map((x,i)=>{
        const y=terrainHeight(x,21)+.58;
        return capsuleCollider('crew-tray-'+i,{x,y,z:19.64},{x,y,z:22.36},.39);
      }));
      this.traysSolid=true;
    }
    // Playtest 19/12: each resident walks to a real work station (a bench,
    // the radio, the sieve, the planter) and works there with a tool in hand.
    const night=time>=dayCycleConfig.day;
    this.moments.update(dt,x,z,night,receiving);
    this.members.forEach((m,i)=>{
      this.at[i]=-1;
      const props=this.stations.memberProps[i]!;
      props.visible=near&&s.hasFlag(homeFlags[i]!);
      if(props.visible&&!this.propsSolid.has(i)){
        this.propsSolid.add(i);
        for(const c of this.stations.solids(i))this.host.addMoving(c);
      }
      if(!props.visible || m.survivor.mode!=='idle') this.visits.delete(m);
      if(this.attending?.i===i){
        this.attending.left-=dt;
        const p=m.survivor.position;
        m.model.taskPose(null,time);
        m.model.root.visible=true;
        m.model.root.rotation.y=Math.atan2(x-p.x,z-p.z);
        m.model.greetVisitor(7-this.attending.left,false);
        if(this.attending.left<=0){
          m.survivor.walkTo(this.attending.x,this.attending.z);
          this.destinations.delete(m);
          this.attending=null;
        }
        return;
      }
      const seat=this.table?.[i];
      if(seat&&s.hasFlag(homeFlags[i]!)&&(m.survivor.mode==='idle'||m.survivor.mode==='walking')){
        m.model.taskPose(null,time);
        if(this.destinations.get(m)!=='table'){
          this.destinations.set(m,'table');
          m.survivor.walkTo(seat.x,seat.z);
        }else if(m.survivor.mode==='idle'){
          m.model.root.rotation.y=seat.facing;
          if(this.cheerTime<3)m.model.greetVisitor(Math.max(0,this.cheerTime-i*.17),false);
        }
        return;
      }
      if(!s.hasFlag(homeFlags[i]!)||m.survivor.mode!=='idle'){m.model.taskPose(null,time);return;}
      // The fine EVA meshes are a few pixels tall across the far craters.
      const pos=m.survivor.position;
      m.model.root.visible=(x-pos.x)**2+(z-pos.z)**2<85*85;
      const participating=this.moments.owner===i;
      const step=participating?0:Math.floor((time+i*6)/16)%3;
      const job=this.stations.station(i,step,night);
      const key=`${night?'n':step}`;
      if(this.destinations.get(m)!==key){
        this.destinations.set(m,key);
        m.model.taskPose(null,time);
        m.survivor.walkTo(job.x,job.z);
        return;
      }
      if(!near)return;
      if(participating){
        this.moments.arrived();
        m.model.root.rotation.y=job.facing;
        m.model.taskPose(null,time);
        if(i===2)m.model.taskPose(this.moments.elapsed<2?'sieve':'notes',time);
        else m.model.momentPose(this.moments.elapsed);
        this.visits.delete(m);
        return;
      }
      // One greeting per visit. The wider exit radius prevents repeated waves at the edge.
      const visit = this.visits.get(m) ?? {near:false,age:0,yaw:job.facing};
      this.visits.set(m,visit);
      const distance = Math.hypot(x-pos.x,z-pos.z);
      const close = distance < (visit.near ? 3.6 : 2.6);
      if(close && !visit.near) visit.age=0;
      visit.near=close;
      visit.age+=dt;
      const seated=job.task==='rest';
      const target=close && !seated && distance>.1 ? Math.atan2(x-pos.x,z-pos.z) : job.facing;
      visit.yaw=lerpAngle(visit.yaw,target,dampFactor(8,dt));
      m.model.root.rotation.y=visit.yaw;
      m.model.taskPose(close && !seated ? null : job.task,time+i);
      if(this.cheerTime<3 && !seated)m.model.greetVisitor(Math.max(0,this.cheerTime-i*.17),false);
      else if(close) m.model.greetVisitor(visit.age,seated);
      else this.at[i]=night?-1:step;
    });
    this.stations.update(time,this.at);
  }
}

import {capsuleCollider} from '../world/collision.ts';
