import type { GameState } from '../core/GameState.ts';

export const garden = { x:-104, z:30, traced:'garden-traced', tuned:'garden-tuned', open:'garden-open' };
export const chimes = [
  {id:'chime-one', x:-109, z:33, promptKey:'ringOne', cue:'bellOne'},
  {id:'chime-two', x:-104, z:24, promptKey:'ringTwo', cue:'bellTwo'},
  {id:'chime-three', x:-99, z:33, promptKey:'ringThree', cue:'bellThree'},
] as const;
export const song = [1,0,2] as const;
export function tunedNotes(state:GameState):number {
  return song.filter(i=>state.hasFlag(chimes[i].id)).length;
}

export function playNote(state:GameState,id:string) {
  if(!state.hasFlag(garden.traced) || state.hasFlag(garden.tuned)) return 'inactive';
  const next=song[tunedNotes(state)];
  if(next===undefined || id!==chimes[next].id) return 'miss';
  state.setFlag(id);
  if(tunedNotes(state)<song.length) return 'note';
  state.setFlag(garden.tuned);
  return 'complete';
}

export function bloom(state: GameState):boolean {
  return state.hasFlag(garden.tuned) && state.setFlag(garden.open);
}

