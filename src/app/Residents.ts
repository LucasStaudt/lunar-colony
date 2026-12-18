import {Group} from 'three';
import type {GameServices} from './services.ts';
import type {Survivor} from '../npc/Survivor.ts';
import type {PlayerModel} from '../player/PlayerModel.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {route} from '../colony/shifts.ts';
import {flags} from '../progression/objectives.ts';
import {terminals} from '../progression/landing.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {bar,cyan,navy,rust,shell,steel,windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {dayCycleConfig} from '../world/dayCycle.ts';
import {t} from '../ui/strings.ts';

type Member={survivor:Survivor;model:PlayerModel};
const store={x:-4,z:14,id:'crew-stores'};
const jobs=[
  {flag:flags.pulsadorUpgraded,spots:[[.7,20.8],[.4,23.1],[2,21.5]]},
  {flag:flags.luna3Heard,spots:[[12,16.7],[15,20],[19,18.5]]},
  {flag:flags.crewHome,spots:[[4.8,7.5],[7,7.7],[6.2,9]]},
  {flag:flags.firstPlanted,spots:[[1.7,3.5],[1.6,5.6],[2,7]]},
] as const;
const topics=['crewTea','crewEarth','crewSeeds','crewBunks','crewLight','crewBoots'] as const;
const replies=['replyTea','replyEarth','replySeeds','replyBunks','replyLight','replyBoots'] as const;
export class Residents {
  private readonly host:GameServices;
  private readonly members:Member[];
  private readonly chest=new Group();
  private readonly trays=new Group();
  private time=0;
  private readonly destinations=new Map<Member,number>();
  private readonly chat={id:'luna-chat',x:-15.5,z:21.4};
  private readonly load=bar(this.chest,cyan,0,.82,.4,1,.08,.04);
  constructor(host:GameServices,members:Member[]){
    this.host=host;this.members=members;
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
      for(let i=0;i<9;i++)bar(this.trays,i%3?rust:windowLight,x,y+.84,19.7+.32*i,.46,.15,.23);
    }
    mergeStaticMeshes(this.trays);
  }
  interactables():Interactable[]{
    return [store,this.chat].map(p=>({...p,y:terrainHeight(p.x,p.z)+.6,range:2.55,promptKey:p===store?'crewCollect':'crewListen'}));
  }
  private pair(){
    for(let i=0;i<6;i++){
      const r=route(i*2,this.time);
      if(r.chat&&!r.rest&&!r.walking)return i;
    }
    return -1;
  }
  isAvailable(id:string){
    if(id===store.id)return this.host.state.hasFlag(flags.survivorHome);
    if(id===this.chat.id)return this.host.state.hasFlag(terminals.tower.id)&&this.pair()>=0;
  }
  use(id:string){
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
    const scrap=take('scrap','item-scrap'),soil=take('soil','item-regolith'),food=take('food','item-potato'),iron=take('iron','item-iron');
    const left=b.scrap+b.soil+b.food+b.iron;
    if(scrap+soil+food+iron){
      this.host.sound('pickup');
      hud.showToast(t('crewDelivery',{scrap,soil,food,iron,left}));
    }else hud.showToast(t(left?'crewFull':this.time>=dayCycleConfig.day?'crewOff':'crewPending',{n:Math.ceil(75-b.seconds)}));
    return true;
  }
  update(time:number,x:number,z:number){
    this.time=time;
    const s=this.host.state,b=s.stores;
    const near=Math.hypot(x+9,z-15)<72;
    this.chest.visible=near&&s.hasFlag(flags.survivorHome);
    this.load.scale.x=.12+.88*Math.min(1,(b.scrap+b.food+b.soil+b.iron)/14);
    this.trays.visible=near&&s.hasFlag(terminals.tower.id);
    this.members.forEach((m,i)=>{
      const job=jobs[i]!;
      if(!s.hasFlag(job.flag)||m.survivor.mode!=='idle')return;
      const night=time>=dayCycleConfig.day;
      const step=night?0:Math.floor((time+i*6)/16)%3;
      const [tx,tz]=job.spots[step]!;
      if(this.destinations.get(m)!==step){
        this.destinations.set(m,step);
        m.survivor.walkTo(tx,tz);
        return;
      }
      if(!near)return;
      const p=m.survivor.position;
      if(Math.hypot(x-p.x,z-p.z)>2.6)m.model.root.rotation.y=[-1.6,1.3,0,-1.6][i]!;
      m.model.dutyPose(time+i,night,i===1);
    });
  }
}
