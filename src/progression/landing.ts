import type { GameState } from '../core/GameState.ts';
import { orbitSites } from './orbit.ts';

export const lots={
  solar:{id:'collins-grid',x:-8,z:26,radius:3,promptKey:'makeSolar',scrap:2,soil:0},
  east:{id:'collins-east',x:-11,z:17,radius:3.3,promptKey:'makeEast',scrap:1,soil:2},
  west:{id:'collins-west',x:-20,z:17,radius:3.3,promptKey:'makeWest',scrap:1,soil:2},
  port:{id:'collins-port',x:-19,z:32,radius:7.6,promptKey:'makePort',scrap:3,soil:2},
} as const;
export const terminals={
  battery:{id:'collins-battery',x:-8,z:23.6,promptKey:'chargeBank'},
  tower:{id:'collins-landed',x:-19,z:23.6,promptKey:'authorizeLanding'},
  salvage:{id:'collins-stock',x:-4,z:11,promptKey:'getSupplies'},
} as const;
export type Lot=keyof typeof lots;
export const order:Lot[]=['solar','east','west','port'];
export function grid(s:GameState){
  const beds=6*(Number(s.hasFlag(lots.east.id))+Number(s.hasFlag(lots.west.id)));
  const capacity=s.hasFlag(terminals.battery.id)&&s.hasFlag(lots.solar.id)?6:0;
  const load=beds/3+(s.hasFlag(lots.port.id)?2:0);
  return {beds,capacity,load,ready:beds===12&&load===6&&capacity>=load};
}
export function nextBuild(s:GameState):Lot|undefined{
  if(!s.hasFlag(orbitSites.cargo.id))return;
  return order.find(key=>!s.hasFlag(lots[key].id));
}
export function needsStock(s:GameState,key:Lot){
  const p=lots[key];
  return !s.hasFlag('kit-'+p.id)&&(s.inventory.count('item-scrap')<p.scrap||s.inventory.count('item-regolith')<p.soil);
}
export function landingStep(s:GameState):Lot|keyof typeof terminals|undefined{
  if(!s.hasFlag(orbitSites.cargo.id)||s.hasFlag(terminals.tower.id))return;
  if(s.hasFlag(lots.solar.id)&&!s.hasFlag(terminals.battery.id))return 'battery';
  const key=nextBuild(s);
  if(key)return needsStock(s,key)?'salvage':key;
  if(grid(s).ready)return 'tower';
}
export function landingTarget(s:GameState){
  const step=landingStep(s);
  if(!step)return;
  if(step==='tower'||step==='battery'||step==='salvage')return terminals[step];
  const p=lots[step];
  return {...p,z:p.z+(step==='port'?-p.radius-.8:step==='solar'?-2.4:2.4)};
}
export function finishWork(s:GameState,id:string){
  const step=landingStep(s);
  if(!step||landingTarget(s)?.id!==id)return false;
  if(step==='salvage'){
    const cost=lots[nextBuild(s)!];
    const scrap=Math.min(cost.scrap,s.inventory.count('item-scrap'));
    const soil=Math.min(cost.soil,s.inventory.count('item-regolith'));
    if(scrap+s.stores.scrap<cost.scrap||soil+s.stores.soil<cost.soil)return false;
    if(scrap)s.inventory.remove('item-scrap',scrap);
    if(soil)s.inventory.remove('item-regolith',soil);
    s.stores.scrap-=cost.scrap-scrap;
    s.stores.soil-=cost.soil-soil;
    return s.setFlag('kit-'+cost.id);
  }
  if(step!=='tower'&&step!=='battery'&&!s.hasFlag('kit-'+id)){
    const cost=lots[step];
    s.inventory.remove('item-scrap',cost.scrap);
    if(cost.soil)s.inventory.remove('item-regolith',cost.soil);
  }
  return s.setFlag(id);
}
export function supplyRate(daylight:number){return Math.max(0,Math.min(1,daylight))*6;}



// The bank starts with a fast commissioning charge. At rated load it
// covers ten minutes of darkness, longer than the seven-minute night.
export function advancePower(s:GameState,seconds:number,daylight:number){
  if(!s.hasFlag(lots.solar.id)||seconds<=0)return false;
  const sun=supplyRate(daylight);
  if(!s.hasFlag(terminals.battery.id)){
    s.gridCharge=Math.min(6,s.gridCharge+seconds*sun/9);
    return s.gridCharge===6&&finishWork(s,terminals.battery.id);
  }
  const demand=grid(s).load;
  // Automatic backup keeps the oxygen pumps online during long rests.
  const change=sun>=demand?sun/60:(sun-demand)/600;
  s.gridCharge=Math.max(0,Math.min(6,s.gridCharge+change*seconds));
  return false;
}
