import type { GameState } from '../core/GameState.ts';

// Each deposit is a distinct, persistent sample. The lab owns the samples
// so that a full backpack cannot block the rescue.
export const hollow = {
  henrique: { x:-4, z:7, flag:'shepard-henrique' },
  west: { x:-11, z:-1, flag:'shepard-west' },
  east: { x:10, z:4, flag:'shepard-east' },
  shoal: { x:-6, z:-9, flag:'shepard-spore' },
  gabriel: { x:8, z:-7, flag:'shepard-filter' },
  keeper: { x:0, z:-11, flag:'shepard-contact' },
  lift: { x:0, z:12, flag:'shepard-return' },
} as const;
export type Site = keyof typeof hollow;
export const contactFlag=hollow.keeper.flag;

export function destination(s:GameState,x:number,z:number):Site {
  const missing=(k:Site)=>!s.hasFlag(hollow[k].flag);
  if(missing('henrique'))return 'henrique';
  if(missing('west') && missing('east'))return Math.hypot(x+11,z+1)<Math.hypot(x-10,z-4)?'west':'east';
  if(missing('west'))return 'west';
  if(missing('east'))return 'east';
  if(missing('shoal'))return 'shoal';
  if(missing('gabriel'))return 'gabriel';
  return missing('keeper')?'keeper':'lift';
}

export function withinSite(k:Site,x:number,z:number):boolean {
  const p=hollow[k];
  return Math.hypot(x-p.x,z-p.z)<=(k==='shoal'?4:2.65);
}

export function interactBelow(s:GameState,x:number,z:number,scan:boolean):Site | undefined {
  if(!scan && withinSite('lift',x,z)){
    if(s.hasFlag(contactFlag))s.setFlag(hollow.lift.flag);
    return 'lift';
  }
  const k=destination(s,x,z);
  if(k==='lift'||!withinSite(k,x,z)||scan!==(k==='shoal'||k==='keeper'))return;
  return s.setFlag(hollow[k].flag)?k:undefined;
}

