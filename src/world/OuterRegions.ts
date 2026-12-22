import {Caverns} from './Caverns.ts';
import {Group,CylinderGeometry,ConeGeometry} from 'three';
import type {GameServices} from '../app/services.ts';
import type {GameState} from '../core/GameState.ts';
import {enamel,lit,piece,bar} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {glassSites,basaltSites} from '../progression/archive.ts';
import {terrainHeight} from './terrainHeight.ts';
import {capsuleCollider} from './collision.ts';

const ice=enamel(0x46adc8),snow=enamel(0xecffff),rock=enamel(0x372e43),slate=enamel(0x614251);
const frost=lit(0x9ffffb),amber=lit(0xffac44),ready=lit(0x60ffc7);
function landmark(host:GameServices,p:typeof glassSites[number]|typeof basaltSites[number],index:number){
  const g=new Group(),glass=p.key==='glassValley';
  const base=terrainHeight(p.x,p.z);
  g.position.set(p.x,base,p.z);
  function column(x:number,z:number,h:number,r:number,i:number){
    const a=p.x+x,b=p.z+z,y=terrainHeight(a,b),foot=y-base;
    const tip=foot+h;
    const mat=glass?ice:i%2?slate:rock;
    piece(g,new CylinderGeometry(r*.81,r,h+1,6),mat,x,foot+(h-1)/2,z);
    piece(g,new CylinderGeometry(r*.85,r*.86,.14,6),glass?frost:amber,x,tip-.43,z);
    if(glass)piece(g,new ConeGeometry(r*.81,r*1.9,6),snow,x,tip+.95*r,z);
    host.addSolid([capsuleCollider(p.id+'-'+i,{x:a,y,z:b},{x:a,y:y+h,z:b},r*.92)]);
  }
  if(glass){
    column(0,0,3+index*.65,1,0);
    for(let i=1;i<=6;i++){
      const angle=i*2.4;
      column(Math.sin(angle)*1.15,Math.cos(angle)*1.15,1+i*.22,.46,i);
    }
    for(let i=0;i<10;i++)column((i%2?1:-1)*(14+3*Math.sin(i)),(i%5-2)*5,3+6*Math.abs(Math.cos(i*4+index)),1.45,7+i);
  }else{
    for(const side of [-1,1]){
      for(let i=0;i<6;i++)column(side*(5.6+i*1.66),Math.sin(i*2)*1.5,8-i*.85,1.38,side*(i+1));
      for(let i=0;i<3;i++){
        const x=side*(3.9-i*1.45),y=6.9+i*.87;
        bar(g,i===1?slate:rock,x,y,0,2.35,2.2,2.5);
        bar(g,amber,x,y-1.11,0,2.3,.09,2.3);
      }
    }
    for(let i=0;i<=index;i++)bar(g,amber,(i-index*.5)*.55,8.7,-1.27,.23,.91,.08);
    host.addSolid([capsuleCollider(p.id+'-roof',{x:p.x-5,y:base+7.7,z:p.z},{x:p.x+5,y:base+7.7,z:p.z},1.22)]);
  }
  mergeStaticMeshes(g);
  const signal=piece(g,new CylinderGeometry(.43,.43,1.1,6),glass?frost:amber,0,glass?6.7:10.5,0);
  host.scene.add(g);
  return {g,p,signal,glass};
}
export class OuterRegions {
  /** The caves only wake with the tree. */
  caves?:Caverns;
  private readonly host:GameServices;
  private sites:ReturnType<typeof landmark>[];
  constructor(host:GameServices){
    this.host=host;
    this.sites=[glassSites,basaltSites].flatMap(list=>list.map((p,i)=>landmark(host,p,i)));
  }
  update(state:GameState,x:number,z:number,time:number,deep:boolean){
    if(deep)(this.caves??=new Caverns(this.host)).update(state,x,z,time);
    for(const {g,p,signal,glass} of this.sites){
      g.visible=(p.x-x)**2+(p.z-z)**2<160**2;
      if(!g.visible)continue;
      const done=state.hasFlag(p.id);
      signal.material=done?ready:glass?frost:amber;
      signal.scale.setScalar(done?.64:1+.23*Math.sin(time*3));
    }
  }
}
