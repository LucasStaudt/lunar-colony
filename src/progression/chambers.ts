import {axisLayout} from './axis.ts';

/** Stable IDs also serve as the one-time equipment unlocks in the save. */
export const chambers = [
  {id:'vault-inertia', x:-42, z:-82, key:'vaultInertia', detail:'vaultFins', promptKey:'enterInertia'},
  {id:'vault-tides', x:-96, z:12, key:'vaultTides', detail:'vaultTank', promptKey:'enterTides'},
  {id:'vault-axis', x:58, z:-78, key:'vaultAxis', detail:'vaultBoots', promptKey:'enterAxis'},
] as const;
export type Chamber = typeof chambers[number];

export interface Pad {
  id:string; x:number; z:number; top:number; radius:number;
  face?:number;
  role:'pivot'|'shuttle'|'start'|'seal'|'left'|'right'|'span'|'exit';
}

export function layout(site:Chamber):Pad[] {
  if(site.id===chambers[2].id)return axisLayout();
  const pad=(x:number,z:number,top:number,radius:number,role:Pad['role']):Pad=>({id:site.id+'-'+x+'-'+z,x,z,top,radius,role});
  if(site.id===chambers[0].id) return [
    pad(0,10,0,3.4,'start'),pad(-2,3,2.4,2.65,'seal'),
    pad(2,-4,4.8,2.65,'seal'),pad(0,-11,7.2,3.2,'exit'),
  ];
  return [
    pad(0,9,0,3.5,'start'),pad(-6.4,6,0,2.7,'left'),pad(6.4,6,0,2.7,'right'),
    pad(0,2,0,2.45,'span'),pad(0,-4,0,2.45,'span'),pad(0,-10,0,2.45,'span'),
    pad(0,-17,2.1,3.2,'exit'),
  ];
}

/** Three indexed counterweights. A turn transfers one notch to the adjacent weight. */
export class Balance {
  private steps = [-2,1,1];
  get aligned() { return this.steps.every(n=>n===0); }
  level(i:number) { return this.steps[i]!; }
  turn(side:'left'|'right') {
    if(this.aligned)return;
    const i=side==='left'?0:1;
    const wrap=(v:number)=>v>2?-2:v< -2?2:v;
    this.steps[i]=wrap(this.steps[i]!+1);
    this.steps[i+1]=wrap(this.steps[i+1]!-1);
  }
}
