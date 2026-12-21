import {staff} from './freight.ts';
import type {GameState} from '../core/GameState.ts';
import {flags} from '../progression/objectives.ts';
import {flightCrew,terminals} from '../progression/landing.ts';
import {dayCycleConfig} from '../world/dayCycle.ts';
import type {Bed} from './farm.ts';
import {harvest,plant,tickFarm} from './farm.ts';

export function newStores(){
  return {scrap:0,soil:0,food:0,iron:0,seconds:0,bed:-1,crewFed:flightCrew.length as number};
}
export type Stores=ReturnType<typeof newStores>;
export function readStores(raw:unknown){
  const box=newStores();
  if(!raw||typeof raw!=='object')return box;
  const limits={scrap:24,soil:24,food:32,iron:12,seconds:74.99999,bed:3,crewFed:flightCrew.length as number};
  for(const key of Object.keys(box) as (keyof Stores)[]){
    const v=(raw as Partial<Stores>)[key];
    if(typeof v==='number'&&Number.isFinite(v))box[key]=Math.max(key==='bed'?-1:0,Math.min(limits[key],key==='seconds'?v:Math.floor(v)));
  }
  return box;
}

// Only an unoccupied bed can be claimed. The gene bank keeps its own seed stock.
export function tend(s:GameState,beds:Bed[],seconds:number){
  if(!s.hasFlag(flags.firstPlanted)||!s.hasFlag(flags.AnneHome))return;
  const box=s.stores;
  if(box.bed<0){
    for(let i=beds.length-1;i>=0;i--)if(beds[i]?.state==='empty'){box.bed=i;break;}
  }
  const bed=beds[box.bed];
  if(!bed)return;
  if(bed.state==='empty')plant(bed,false);
  tickFarm([bed],seconds);
  if(bed.state==='ready'&&box.food<=29){
    box.food+=harvest(bed);
    plant(bed,false);
  }
}
export function work(s:GameState,seconds:number,beds:Bed[]){
  if(seconds<=0||!s.hasFlag(flags.survivorHome))return;
  const b=s.stores;
  const arrived=s.hasFlag(terminals.tower.id);
  while(seconds>0){
    const remaining=beds[b.bed]?.remaining??0;
    const span=Math.min(seconds,75-b.seconds,remaining>0?remaining:25);
    tend(s,beds,span);
    b.seconds+=span;seconds-=span;
    if(b.seconds<75)continue;
    b.seconds=0;
    const local=staff(s.network,'moon');
    const extra=arrived&&local?(local===3&&b.crewFed>=2?2:1):0;
    const team=s.hasFlag(flags.crewHome);
    b.scrap=Math.min(24,b.scrap+1+Number(team)+extra);
    b.soil=Math.min(24,b.soil+(team?2:0)+extra);
    b.iron=Math.min(12,b.iron+extra);
    b.food=Math.min(32,b.food+extra);
  }
}

// Speaker order matches the six exchanges in Residents. The third person sorts parts.
const breaks=[[2,1],[0,2],[0,2],[1,0],[1,0],[2,1]] as const;
export function station(time:number){return Math.floor(time/32)%4;}
export function route(i:number,time:number){
  const phase=Math.floor(time/32)%breaks.length;
  const [first,second]=breaks[phase]!;
  const chat=i===first||i===second;
  const slot=station(time);
  const side=chat?(i===first?-1:1):slot<2?-1:1;
  const u=time%32;
  const pair=phase;
  const start=-15.5+side*(chat?.3:.63);
  const rest=time>=dayCycleConfig.day;
  const end=chat?-15.5+side*.85:-15.5+side*9.95;
  const row=chat?21.4:20.1+(slot%2)*2;
  const fraction=Math.max(0,Math.min(1,u/5,(32-u)/5,(dayCycleConfig.day-time)/5));
  const walking=fraction<1;
  const dx=end-start,dz=row-19;
  // The visor faces local -Z.
  const yaw=Math.PI+(walking?Math.atan2(dx,dz)+(u>27||time>dayCycleConfig.day-5?Math.PI:0):chat?-side*Math.PI/2:side*Math.PI/2);
  return {rest,chat,walking,side,yaw,x:start+dx*fraction,z:19+dz*fraction,slot,pair};
}
