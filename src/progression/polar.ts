import type {GameState} from '../core/GameState.ts';

// North and south are a short walk apart along the new route.
export const records=[
  {id:'ice-small',x:-7,z:-234,key:'northTitle',detail:'northDetail',note:'bellOne'},
  {id:'ice-large',x:7,z:-234,key:'northTitle',detail:'northDetail',note:'bellThree'},
  {id:'ice-middle',x:0,z:-243,key:'northTitle',detail:'northDetail',note:'bellTwo'}
] as const;
export const organ=[
  {id:'pipe-left',x:-5,z:235,promptKey:'playSingle'},
  {id:'pipe-center',x:0,z:240,promptKey:'playDouble'},
  {id:'pipe-right',x:5,z:235,promptKey:'playTriple'},
] as const;
export const south={id:'polar-song',x:0,z:236,key:'southTitle',detail:'southDetail'} as const;
export const iri={id:'iri-air',x:-11.3,z:9.9,key:'iriVisit',detail:'iriGoal',promptKey:'iriTalk'} as const;
export const sequence=[0,2,1] as const;
export const recorded=(s:GameState)=>records.every(p=>s.hasFlag(p.id));
export function polarTarget(s:GameState){
  if(s.hasFlag(iri.id))return;
  if(s.hasFlag(south.id))return iri;
  return records.find(p=>!s.hasFlag(p.id))??south;
}
export function nearPolar(s:GameState,x:number,z:number){
  return s.hasFlag('archive-tree')&&(records.some(p=>Math.hypot(p.x-x,p.z-z)<3)||Math.hypot(x,z-south.z)<12);
}
