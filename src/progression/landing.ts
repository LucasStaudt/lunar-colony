import type { GameState } from '../core/GameState.ts';
import { orbitSites } from './orbit.ts';

// Keep the port and battery flags so a completed landing survives the redesign.
// LUNA-1 crew (author, 19/12): Daiana is the pilot in orange, Ricardo the navigator, Luci life support.
export const flightCrew=['Daiana','Ricardo','Luci'] as const;
export const lots={
  home:{id:'collins-west',x:-15.5,z:17,radius:5.1},
  port:{id:'collins-port',x:-19,z:32,radius:7.6,promptKey:'makePort'},
} as const;
export const terminals={
  battery:{id:'collins-battery'},
  tower:{id:'collins-landed',x:-19,z:23.6,promptKey:'authorizeLanding'},
} as const;
export type Lot=keyof typeof lots;
export function grid(s:GameState){
  const ready=s.hasFlag(lots.port.id);
  return {beds:ready?12:0,capacity:ready?6:0,load:ready?6:0,ready};
}
export function landingStep(s:GameState){
  if(!s.hasFlag(orbitSites.cargo.id)||s.hasFlag(terminals.tower.id))return;
  return s.hasFlag(lots.port.id)?'tower':'port';
}
export const deployment={...lots.port,z:terminals.tower.z};
export function landingTarget(s:GameState){
  const step=landingStep(s);
  return step==='tower'?terminals.tower:step==='port'?deployment:undefined;
}
export function finishWork(s:GameState,id:string){
  if(landingTarget(s)?.id!==id)return false;
  if(id===lots.port.id){
    s.setFlag(lots.home.id);
    s.setFlag('collins-grid');
    s.setFlag(terminals.battery.id);
    s.gridCharge=6;
  }
  return s.setFlag(id);
}
export function supplyRate(daylight:number){return Math.max(0,Math.min(1,daylight))*6;}



// The bank starts with a fast commissioning charge. At rated load it
// covers ten minutes of darkness, longer than the seven-minute night.
export function advancePower(s:GameState,seconds:number,daylight:number){
  if(!s.hasFlag(lots.port.id)||seconds<=0)return false;
  const sun=supplyRate(daylight);
  const demand=grid(s).load;
  // Automatic backup keeps the oxygen pumps online during long rests.
  const change=sun>=demand?sun/60:(sun-demand)/600;
  s.gridCharge=Math.max(0,Math.min(6,s.gridCharge+change*seconds));
  return false;
}
