import type {GameState} from '../core/GameState.ts';

// The ice in the north sings Iri's three notes to one scan; the pipes in the south answer by themselves.
export const records=[
  {id:'ice-small',x:-7,z:-234,key:'northTitle',detail:'northDetail',note:'bellOne'},
  {id:'ice-large',x:7,z:-234,key:'northTitle',detail:'northDetail',note:'bellThree'},
  {id:'ice-middle',x:0,z:-243,key:'northTitle',detail:'northDetail',note:'bellTwo'}
] as const;
export const organ=[
  {id:'pipe-left',x:-5,z:235},
  {id:'pipe-center',x:0,z:240},
  {id:'pipe-right',x:5,z:235},
] as const;
export const south={id:'polar-song',x:0,z:236,key:'southTitle',detail:'southDetail'} as const;
export const iri={id:'iri-air',x:-11.3,z:9.9,key:'iriVisit',detail:'iriGoal',promptKey:'iriTalk'} as const;
export const sequence=[0,2,1] as const;
export const recorded=(s:GameState)=>records.every(p=>s.hasFlag(p.id));
export const ice={x:0,z:-237,radius:11} as const;
/** Close enough for the scanner to wake the ice (once). */
export function nearIce(s:GameState,x:number,z:number){
  return s.hasFlag('archive-tree')&&!recorded(s)&&Math.hypot(x-ice.x,z-ice.z)<ice.radius;
}
