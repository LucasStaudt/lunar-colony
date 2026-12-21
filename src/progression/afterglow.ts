import type {GameState} from '../core/GameState.ts';
import {tree} from './archive.ts';

export const portal={id:'nari-transit',x:-17,z:3,key:'starGate',detail:'portalGoal',promptKey:'enterPortal'} as const;
export const contracts=[
  {id:'collins-patrol',goal:5,key:'hopperHunt',detail:'huntBonus'},
  {id:'collins-harvest',goal:3,key:'harvestJob',detail:'farmBonus'},
] as const;
export type Contract=typeof contracts[number];

export function progressOf(state:GameState,job:Contract){
  if(state.hasFlag(job.id))return job.goal;
  let n=0;
  while(n<job.goal&&state.hasFlag(job.id+'-'+(n+1)))n++;
  return n;
}

export function recordJob(state:GameState,job:Contract){
  if(!state.hasFlag(tree.id)||state.hasFlag(job.id))return false;
  const n=progressOf(state,job)+1;
  if(n<job.goal){state.setFlag(job.id+'-'+n);return false;}
  return state.setFlag(job.id);
}

// Bonus iron is kept separately until pickup, even when the depot is full.
export function collectBonus(state:GameState,give:(n:number)=>number){
  const prefix='collins-bonus-';
  const earned=contracts.filter(job=>state.hasFlag(job.id)).length*3;
  let paid=0;
  while(paid<earned&&state.hasFlag(prefix+paid))paid++;
  const accepted=earned>paid?give(earned-paid):0;
  for(let i=0;i<accepted;i++)state.setFlag(prefix+(paid+i));
  return accepted;
}

export const planets=[
  {id:'vesper',name:'Véspera',material:'amberOre',sky:0x432353,rock:0xbd573b,soil:0xe3985b,glow:0xffd575,gravity:3.4},
  {id:'nivea',name:'Nívea',material:'iceCore',sky:0x073754,rock:0x457eaa,soil:0x9edbe6,glow:0x70ffde,gravity:2.3},
] as const;
export type Planet=typeof planets[number];

