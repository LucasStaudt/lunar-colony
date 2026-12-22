import type {GameState} from '../core/GameState.ts';
import {flightCrew,terminals} from '../progression/landing.ts';
import {planets,type Planet} from '../progression/afterglow.ts';

export type Site=Planet['id'];
export type Port=Site|'moon';
export const other=(site:Site):Site=>site==='vesper'?'nivea':'vesper';
export const duration=12;
export const capacity=12;
export const cycle=18;
const factory=()=>({stock:0,spares:0,work:0,heat:0,requested:false,reinforced:false});
type Factory=ReturnType<typeof factory>;
type Flight={from:Port;to:Port;left:number;passenger:number|null;units:number};
export function network(){
  return {vesper:factory(),nivea:factory(),crew:flightCrew.map(():Port=>'moon'),flight:null as Flight|null};
}
type Network=ReturnType<typeof network>;
export const limit=(f:Factory)=>f.reinforced?6:3;
export const blocked=(f:Factory)=>f.heat>=limit(f);
export const staff=(net:Network,port:Port)=>net.crew.filter((p,i)=>p===port&&net.flight?.passenger!==i).length;
export const present=(net:Network,i:number,port:Port)=>net.crew[i]===port&&net.flight?.passenger!==i;

/** The mirror on Nívea sends sunlight to the colony. */
export const pace=(s:GameState,site:Site)=>site==='nivea'&&s.hasFlag('nivea-mirror')?1.5:1;

function service(f:Factory){
  if(blocked(f)&&f.spares){f.spares--;f.heat=0;}
}
function produce(net:Network,site:Site,seconds:number,rate:number){
  const f=net[site];
  service(f);
  if(blocked(f)||f.stock>=capacity)return;
  f.work+=seconds*staff(net,site)*rate;
  while(f.work>=cycle){
    f.work-=cycle;
    f.stock++;
    f.heat++;
    if(f.heat>=2)f.requested=true;
    service(f);
    if(blocked(f)||f.stock>=capacity){f.work=0;break;}
  }
}

export function assign(s:GameState,site:Site,i:number){
  const n=s.network,from=n.crew[i];
  if(!from||n.flight||!s.hasFlag(site)||!s.hasFlag(terminals.tower.id))return false;
  n.flight={from,to:from===site?'moon':site,passenger:i,units:0,left:duration};
  return true;
}

/** Through the arch, at once: whoever is picked on site starts working there. */
export function settle(s:GameState,site:Site,i:number){
  const n=s.network;
  if(!n.crew[i]||n.crew[i]===site||n.flight?.passenger===i||!s.hasFlag(site)||!s.hasFlag(terminals.tower.id))return false;
  n.crew[i]=site;
  return true;
}

export function send(s:GameState,from:Site,lunar:boolean){
  const n=s.network,to=lunar?'moon':other(from);
  if(n.flight||!s.hasFlag(from)||!s.hasFlag(terminals.tower.id)||to!=='moon'&&!s.hasFlag(to))return false;
  const free=to==='moon'?(from==='vesper'?12-s.stores.iron:32-s.stores.food):capacity-n[to].spares;
  const units=Math.min(free,n[from].stock,3);
  if(units<=0)return false;
  n[from].stock-=units;
  n.flight={from,to,passenger:null,units,left:duration};
  return true;
}

// Split at touchdown so a passenger never works on two worlds in one shift.
export function advanceNetwork(s:GameState,seconds:number){
  const n=s.network;
  if(!s.hasFlag('vesper')&&!s.hasFlag('nivea'))return;
  while(seconds>0){
    const trip=n.flight,span=trip?Math.min(seconds,trip.left):seconds;
    for(const p of planets)if(s.hasFlag(p.id))produce(n,p.id,span,pace(s,p.id));
    if(!trip)return;
    seconds-=span;
    trip.left-=span;
    if(trip.left>0)return;
    if(trip.passenger!==null)n.crew[trip.passenger]=trip.to;
    else if(trip.to==='moon'){
      const key=trip.from==='vesper'?'iron':'food';
      // Lunar workers may have filled the depot during transit. Hold excess aboard.
      const take=Math.min(trip.units,(key==='iron'?12:32)-s.stores[key]);
      s.stores[key]+=take;
      trip.units-=take;
      if(trip.units){
        for(const p of planets)if(s.hasFlag(p.id))produce(n,p.id,seconds,pace(s,p.id));
        return;
      }
    }else{
      const dest=n[trip.to];
      dest.spares+=trip.units;
      service(dest);
    }
    n.flight=null;
  }
}

export function readNetwork(s:GameState,raw:unknown){
  const n=network();
  if(!raw||typeof raw!=='object'||!s.hasFlag(terminals.tower.id))return n;
  const saved=raw as Network;
  const valid=(p:Port)=>p==='moon'||((p==='vesper'||p==='nivea')&&s.hasFlag(p));
  const safe=(x:number,max:number)=>Number.isFinite(x)?Math.max(0,Math.min(max,x)):0;
  for(const {id} of planets){
    const f=saved[id];
    if(f&&valid(id))n[id]={stock:Math.floor(safe(f.stock,capacity)),spares:Math.floor(safe(f.spares,capacity)),
      work:safe(f.work,cycle-.000001),heat:Math.floor(safe(f.heat,f.reinforced===true?6:3)),
      requested:f.requested===true||safe(f.stock,capacity)>=2||safe(f.heat,6)>=2,reinforced:f.reinforced===true};
  }
  n.crew=n.crew.map((_,i)=>valid(saved.crew?.[i]!)?saved.crew[i]!:'moon');
  const t=saved.flight;
  if(t&&valid(t.from)&&valid(t.to)&&t.from!==t.to){
    const i=t.passenger;
    const cargo=i===null&&t.from!=='moon'&&Number.isInteger(t.units)&&t.units>0&&t.units<=3
      &&(t.to==='moon'||n[t.to].spares+t.units<=capacity);
    if(cargo||(i!==null&&Number.isInteger(i)&&n.crew[i]===t.from&&t.units===0))
      n.flight={from:t.from,to:t.to,left:safe(t.left,duration),passenger:i,units:t.units};
  }
  return n;
}

