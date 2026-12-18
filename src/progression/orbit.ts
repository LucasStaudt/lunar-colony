import type { GameState } from '../core/GameState.ts';
import { hollow } from './hollow.ts';

export const orbitSites={
  recorder:{id:'luna2-recorder',x:-147,z:94,promptKey:'recoverRecorder'},
  dish:{id:'luna2-dish',x:-120,z:124,promptKey:'useReceiver'},
  cargo:{id:'luna1-cargo',x:-95,z:111,promptKey:'openCargoPod'},
} as const;
export type OrbitStep=keyof typeof orbitSites;
export function orbitStep(s:GameState):OrbitStep|undefined {
  if(!s.hasFlag(hollow.lift.flag))return;
  if(!s.hasFlag(orbitSites.recorder.id))return 'recorder';
  if(!s.hasFlag(orbitSites.dish.id))return 'dish';
  if(!s.hasFlag(orbitSites.cargo.id))return 'cargo';
}
export function orbitTarget(s:GameState){
  const step=orbitStep(s);
  return step?orbitSites[step]:undefined;
}
export function completeStep(s:GameState,step:OrbitStep):boolean {
  return orbitStep(s)===step && s.setFlag(orbitSites[step].id);
}

// The tracking camera uses fractions of the viewport height, independent of DPI.
export function drift(t:number){
  return {x:.265*Math.cos(.32*t), y:.115*Math.cos(.4*t+.6)};
}
export function signalStrength(current:number,offset:number,dt:number){
  return Math.max(0,Math.min(1,current+dt*(offset<=.085?1/1.25:-.9)));
}

