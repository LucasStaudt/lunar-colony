import {nextCall} from '../colony/requests.ts';
import type { GameState } from '../core/GameState.ts';
import type { ObjectiveView } from './objectives.ts';
import { terminals } from './landing.ts';

import {scope} from './scope.ts';
import {gateOf} from './afterglow.ts';
import {unstaffedSite} from './colonySurvey.ts';
import {polarTarget} from './polar.ts';
export const receiver={x:-18,z:24.9,id:'archive-receiver',promptKey:'readFlight'} as const;
export const core={x:70,z:96,id:'archive-core',promptKey:'readEcho'} as const;
export const memories=[
  {id:'nari-people',question:'askPeople',first:'peopleOne',second:'peopleTwo'},
  {id:'nari-loss',question:'askLoss',first:'lossOne',second:'lossTwo'},
  {id:'nari-sign',question:'askSign',first:'signOne',second:'signTwo'},
] as const;
export const contact={...core,id:'nari-contact',promptKey:'talkNari'} as const;
export const watcher={x:110,z:175,id:'nari-boss',promptKey:'faceWatcher',key:'bossName',detail:'bossGoal'} as const;
export const trials=[
  {id:'rim-wings',x:244,z:0,promptKey:'faceWings',key:'wingName',detail:'wingGoal'},
  {id:'rim-spines',x:-244,z:0,promptKey:'faceSpines',key:'spineName',detail:'spineGoal'}
] as const;
export const tree={x:-9,z:9,id:'archive-tree',promptKey:'rootMemory'} as const;
export const mirrors=[3,1,2].map((turns,i)=>{
  const angle=i*Math.PI*2/3;
  return {x:core.x+6.4*Math.sin(angle),z:core.z+6.4*Math.cos(angle),
    id:'archive-mirror-'+i,promptKey:'turnMirror' as const,turns};
});
export const gardens=[
  {x:96,z:-40,id:'grove-glenn',key:'echoGlenn',promptKey:'plantCutting'},
  {x:40,z:-112,id:'grove-lovell',key:'echoLovell',promptKey:'plantCutting'},
  {x:-62,z:-104,id:'grove-mukai',key:'echoMukai',promptKey:'plantCutting'}
] as const;
export function turnsLeft(s:GameState,m:typeof mirrors[number]){
  let n=m.turns;
  while(n>0&&s.hasFlag(m.id+'-'+n))n--;
  return n;
}
// One stop per region since 22/12 (there were three of each). The first ids stay in old saves.
export const glassSites=[211].map((x,i)=>({
  x,z:-184-i*35,id:'glass-'+(i+1),key:'glassValley',detail:'glassGuide'
} as const));
export const basaltSites=[184].map((z,i)=>({
  x:-215,z,id:'basalt-'+(i+1),key:'basaltRoad',detail:'basaltGuide'
} as const));
// Wrecks are charted. Cavern mouths only show up on a nearby scan.
export const probes=[
  {id:'probe-swallow',x:140,z:196,key:'swallowTitle',detail:'probeHint',promptKey:'probeRead',log:'swallowLog'},
  {id:'probe-diver',x:-145,z:-196,key:'diverTitle',detail:'probeHint',promptKey:'probeRead',log:'diverLog'}
] as const;
export const tubes=[
  {id:'rover-hop',x:140,z:280,key:'bellCave',promptKey:'extractLens',log:'bellLog'},
  {id:'rover-drive',x:-145,z:-280,key:'tideCave',promptKey:'extractLens',log:'tideLog'}
] as const;
export const nestMouth={x:110,z:134};
export function forks(p:typeof tubes[number]){
  const d=Math.sign(p.z);
  return [-1,1].map((side,i)=>({
    x:p.x+side*5.8,z:d*256,id:p.id+'-tone-'+i,beats:i===0?(d>0?1:2):(d>0?2:1)
  }));
}
// Interior targets sit under solid roofs. Use the prop centre, never the roof collider.
export const relicCenter=1.68;
const caveAnchors=[
  ...[watcher,...tubes].map(({x,z})=>({x,z,height:relicCenter})),
  ...tubes.flatMap(t=>forks(t).map(({x,z})=>({x,z,height:1.8}))),
  {...nestMouth,height:1.6},
  ...tubes.map(t=>({x:t.x,z:Math.sign(t.z)*224,height:1.6}))
];
export function caveAnchor(x:number,z:number){
  return caveAnchors.find(p=>p.x===x&&p.z===z)?.height;
}
export const relics=[...probes,...tubes];
export function archiveTarget(s:GameState){
  if(!s.hasFlag(terminals.tower.id))return;
  if(!s.hasFlag(receiver.id))return receiver;
  const mirror=mirrors.find(m=>turnsLeft(s,m));
  if(!s.hasFlag(core.id)&&mirror)return mirror;
  if(!s.hasFlag(contact.id))return contact;
  if(!s.hasFlag(watcher.id))return s.hasFlag('nest-entered')?{...watcher,detail:'nestInside' as const}:{...watcher,...nestMouth};
  if(!s.hasFlag(core.id))return core;
  if(!s.hasFlag(tree.id))return tree;
  const site=unstaffedSite(s);
  if(site)return {...gateOf(site),key:site==='vesper'?'staffVesper' as const:'staffNivea' as const,detail:'staffGoal' as const};
  const call=nextCall(s);
  if(call)return {...gateOf(call),key:call==='vesper'?'sosVesper' as const:'sosNivea' as const,detail:'helpAtGate' as const};
  return trials.find(g=>!s.hasFlag(g.id))??polarTarget(s)??(scope.cuttings?gardens.find(g=>!s.hasFlag(g.id)):undefined)
    ??glassSites.find(p=>!s.hasFlag(p.id))??basaltSites.find(p=>!s.hasFlag(p.id))
    ??nextSurvey(s);
}
function nextSurvey(s:GameState){
  for(const i of [0,1] as const){
    const probe=probes[i],tube=tubes[i];
    if(!s.hasFlag(probe.id))return probe;
    // Aim at the trail, never at the buried sample itself.
    if(!s.hasFlag(tube.id)){
      const next=forks(tube).find(n=>!s.hasFlag(n.id));
      if(!next)return {...tube,detail:'lensGuide' as const};
      if(s.hasFlag(tube.id+'-entered'))return {...tube,x:next.x,z:next.z,detail:i?'tideOrder' as const:'bellOrder' as const};
      return {...tube,z:Math.sign(tube.z)*224,detail:'trailGuide' as const};
    }
  }
}
export function archiveObjective(s:GameState):ObjectiveView{
  const p=archiveTarget(s);
  const target='archive' as const;
  if(!p)return {id:'free',titleKey:'afterTitle',detailKey:'afterDetail'};
  if(p===receiver)return {id:'settled',titleKey:'flightTitle',detailKey:'flightDetail',target};
  if(p===contact)return {id:p.id,titleKey:'nariTitle',detailKey:'nariGoal',target};
  if('detail' in p)return {id:p.id,titleKey:p.key,detailKey:p.detail,target};
  if(p===core)return {id:p.id,titleKey:'echoTitle',detailKey:'echoDetail',target};
  if(p===tree)return {id:p.id,titleKey:'rootTitle',detailKey:'rootDetail',target};
  if('key' in p)return {id:p.id,titleKey:'groveTitle',detailKey:p.key,target};
  return {id:p.id,titleKey:'prismTitle',detailKey:'prismDetail',target};
}


// Direct routes until the terrain can be joined continuously.
export function bearingPoint(_s:GameState,p:{x:number;z:number},_x:number,_z:number){
  return p;
}
