import {Group,Mesh,OctahedronGeometry,CylinderGeometry,TorusGeometry,SphereGeometry,DodecahedronGeometry} from 'three';
import {piece,enamel,lit,navy,cyan,steel,windowLight,rust} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {terrainHeight} from './terrainHeight.ts';
import {records,organ,iri,south,sequence} from '../progression/polar.ts';
import {bearingPoint} from '../progression/archive.ts';
import type {GameState} from '../core/GameState.ts';

const blue=enamel(0x498ac9),ice=enamel(0x92e1f1),coral=enamel(0xee7541),lilac=enamel(0xa886ed),rose=lit(0xffa286);
function stone(i:number,north:boolean){
  const g=new Group(),count=north?([1,3,2][i]!):i+1;
  piece(g,new CylinderGeometry(1.23,1.54,.48,7),navy,0,.04,0);
  for(let j=0;j<7;j++){
    const a=j*2.4,r=1.1;
    const rock=piece(g,new DodecahedronGeometry(.44),north?blue:lilac,r*Math.sin(a),.2,r*Math.cos(a));
    rock.scale.set(.8,1.1+.54*Math.cos(4*j),.8);
  }
  if(north){
    for(let j=-1;j<=1;j++){
      const spike=piece(g,new OctahedronGeometry(1),j===0?ice:blue,.47*j,1.23,0);
      spike.rotation.z=-j*.32;spike.scale.set(.52,j===0?2.3:1.46,.52);
    }
  }else{
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*.62,h=2.1+count*.5-.37*j;
      piece(g,new CylinderGeometry(.26,.32,h,9),rust,x,h*.5,0);
      piece(g,new CylinderGeometry(.315,.315,.24,9),steel,x,h,0);
      piece(g,new CylinderGeometry(.21,.21,.26,9),windowLight,x,h+.03,0);
    }
  }
  mergeStaticMeshes(g);
  const ring=piece(g,new TorusGeometry(1.84,.059,6,40),windowLight,0,.18,0);
  ring.rotation.x=Math.PI/2;
  const mark=piece(g,new OctahedronGeometry(.32),windowLight,0,4,0);
  return {g,ring,mark};
}
export function iriModel(){
  const g=new Group();
  piece(g,new SphereGeometry(.64,16,10),coral,0,0,0);
  piece(g,new SphereGeometry(.56,16,10),navy,0,.03,.3).scale.set(1,.74,.61);
  for(const sign of [-1,1]){
    piece(g,new SphereGeometry(.09,8,6),cyan,.21*sign,.075,.609).scale.y=1.55;
    piece(g,new SphereGeometry(.065,8,6),rose,.33*sign,-.085,.55).scale.y=.56;
  }
  for(let i=-2;i<=2;i++){
    const a=i*.57;
    piece(g,new OctahedronGeometry(.22),i%2?lilac:coral,.63*Math.sin(a),.63*Math.cos(a),-.09).scale.y=1.92;
    piece(g,new SphereGeometry(.077,8,6),windowLight,.91*Math.sin(a),.91*Math.cos(a),-.1);
  }
  for(let i=0;i<6;i++){
    piece(g,new OctahedronGeometry(.134),coral,(i-2.5)*.18,-.59,.16*Math.cos(i)).scale.y=2.3;
  }
  mergeStaticMeshes(g);
  return g;
}
export class PolarView{
  readonly root=new Group();
  private stones=[...records,...organ].map((p,i)=>({p,...stone(i%3,i<3)}));
  private friend=iriModel();
  constructor(){
    this.root.add(...this.stones.map(p=>p.g),this.friend);
    this.friend.position.set(iri.x,terrainHeight(iri.x,iri.z)+1.12,iri.z);
  }
  draw(s:GameState,x:number,z:number,time:number,flash:number){
    this.friend.visible=s.hasFlag(south.id)&&Math.hypot(x-iri.x,z-iri.z)<50;
    if(this.friend.visible){
      this.friend.rotation.y=Math.atan2(x-iri.x,z-iri.z);
      this.friend.position.y=terrainHeight(iri.x,iri.z)+1.13+.13*Math.sin(time*2.7);
    }
    for(const [i,{p,g,ring,mark}] of this.stones.entries()){
      const q=bearingPoint(s,p,x,z);
      g.visible=Math.hypot(q.x-x,q.z-z)<74;
      if(!g.visible)continue;
      g.position.set(q.x,terrainHeight(q.x,q.z),q.z);
      const done=i<3?s.hasFlag(p.id):s.hasFlag(south.id),litNow=flash>=0&&(i<3?i===flash&&!s.hasFlag(south.id):i-3===sequence[flash]);
      mark.material=ring.material=litNow?rose:done?cyan:windowLight;
      mark.visible=litNow||(!done&&i<3);
      mark.scale.setScalar(litNow?1.9:1);
      mark.rotation.y=time*2;
      mark.position.y=4.48+.27*Math.sin(time*2+i);
      ring.scale.setScalar(litNow?1.3:1+.045*Math.cos(time*3));
    }
  }
  dispose(){
    this.root.removeFromParent();
    this.root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
  }
}
