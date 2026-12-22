import type {GameState} from '../core/GameState.ts';
import {flightCrew} from '../progression/landing.ts';
import {blocked,present,type Site} from './freight.ts';

export function requestAt(s:GameState,id:Site){
  if(!s.hasFlag(id))return;
  const f=s.network[id];
  const caller=flightCrew.find((_,i)=>present(s.network,i,id));
  if(!caller)return;
  const upgrade=!f.reinforced&&(f.requested||f.stock>=2||f.heat>=2);
  if(!upgrade&&!blocked(f))return;
  const message=id==='vesper'?(upgrade?'needCooler':'hotValve'):(upgrade?'needHeat':'coldPump');
  return {caller,upgrade,message} as const;
}

export function nextCall(s:GameState){
  for(const site of ['vesper','nivea'] as const)if(requestAt(s,site))return site;
}

export function reinforce(s:GameState,id:Site){
  const f=s.network[id];
  f.reinforced=true;
  f.heat=0;
}
