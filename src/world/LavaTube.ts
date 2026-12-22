import {CatmullRomCurve3,TubeGeometry,Vector3,Group,Mesh,BufferGeometry,Float32BufferAttribute,DoubleSide,CylinderGeometry,ConeGeometry,DodecahedronGeometry,TorusGeometry,OctahedronGeometry} from 'three';
import type {GameServices} from '../app/services.ts';
import type {GameState} from '../core/GameState.ts';
import {forks,watcher,tubes,relicCenter} from '../progression/archive.ts';
import {enamel,lit,piece} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {terrainHeight} from './terrainHeight.ts';
import {capsuleCollider} from './collision.ts';

const rock=enamel(0x282238),ridge=enamel(0x483c52),bone=enamel(0x956349);
const amber=lit(0xffbc54),sea=lit(0x53eae8),ember=lit(0xff4a25),quiet=lit(0x80ffd1);
const stone=new DodecahedronGeometry(1),rim=new TorusGeometry(.64,.07,6,26);
const shell=enamel(0x42374e);
shell.side=DoubleSide;
type Site=typeof watcher|typeof tubes[number];

// A continuous vaulted passage. Both routes wind around a full-height central pillar.
export class LavaTube{
  readonly root=new Group();
  readonly site:Site;
  private nodes:{id:string;light:Mesh;beats:number}[]=[];
  private marker=new Group();
  private beacon:Mesh;
  private until=0;
  private readonly color;
  constructor(host:GameServices,p:Site){
    this.site=p;
    const nest=p.id===watcher.id;
    const x=p.x,d=Math.sign(p.z),start=nest?134:234;
    const at=(u:number,v:number,h=0)=>{
      const z=(start+v)*d;
      return {x:x+u,y:terrainHeight(x+u,z)+h,z};
    };
    const solid=(id:string,a:ReturnType<typeof at>,b:ReturnType<typeof at>,r:number)=>
      host.addSolid([capsuleCollider(p.id+'-'+id,a,b,r)]);
    const glow=nest?ember:d>0?amber:sea;
    this.color=glow;
    const g=this.root;
    const stoneAt=(u:number,v:number,h:number,w:number,l:number,t:number)=>{
      const a=at(u,v,h);
      const m=piece(g,stone,v%3?rock:ridge,a.x,a.y,a.z);
      m.scale.set(w,l,t);m.rotation.y=v*.74;
    };
    const positions:number[]=[],indices:number[]=[];
    const N=12;
    for(let j=0;j<=20;j++){
      const v=j*2.5;
      const middle=Math.exp(-(((v-22)/9)**2));
      const width=4.7+4.45*middle+.6*Math.sin(v*.22);
      const a=at(0,v);
      for(let k=0;k<=N;k++){
        const angle=k*Math.PI/N;
        const r=width+.33*Math.sin(j*2.73+k*1.51);
        positions.push(x+Math.cos(angle)*r,a.y-1+Math.sin(angle)*(7.8+middle*2+.46*Math.cos(j*3.1+k)),a.z);
        if(j&&k){
          const b=j*(N+1)+k;
          indices.push(b,b-1,b-N-2,b,b-N-2,b-N-1);
        }
      }
      if(j%2===0)solid('roof'+j,at(-width*.76,v,7+middle*2),at(width*.76,v,7+middle*2),2.55);
      for(const side of [-1,1]){
        const u=side*width;
        solid('wall'+j+'-'+side,at(u,v),at(u,v,4.5),1.52);
        stoneAt(u,v,1.5,1.57,4.2,2.3);
        if(j%3===0)stoneAt(u*.85,v,4.5,2.1,2.6,2.8);
        const lip=at((width-1.59)*side,v,.31);
        if(j%2===0||nest){
          const m=piece(g,new ConeGeometry(.22,nest?1.9:1.16,5),nest?bone:glow,lip.x,lip.y,lip.z);
          m.rotation.z=side*.44;
        }
        if(nest||j%4===1){
          const m=piece(g,new ConeGeometry(.32,1.25+(j%4)*.45,5),nest?bone:rock,x+side*width*.61,a.y+5.3+middle,a.z);
          m.rotation.z=Math.PI-side*.39;
        }
        if(j%3===1){
          const m=piece(g,new CylinderGeometry(.05,.095,2.85,5),glow,lip.x,lip.y+.24,lip.z);
          m.rotation.x=Math.PI*.48;
        }
      }
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    g.add(new Mesh(geo,shell));
    if(!nest){
      stoneAt(0,22,3.5,3.25,7,5.1);
      solid('divide',at(0,21),at(0,21,7),3.15);
      solid('divide2',at(0,24),at(0,24,7),3.15);
    }else{
      // Leave a straight, readable route to the nest, even in full darkness.
      const warm=lit(0xffb05c);
      for(let j=0;j<18;j++){
        const v=-8+j*2.78;
        for(const side of [-1,1]){
          const a=at(side*(1.95+.29*Math.sin(v*.21)),v,.17);
          const b=at(side*(1.95+.29*Math.sin(v*.21)),v+1.4,.17);
          const line=piece(g,new CylinderGeometry(.047,.085,Math.hypot(b.y-a.y,1.4),5),j%3?ember:warm,a.x,(a.y+b.y)*.5,a.z+.7);
          line.rotation.x=Math.atan2(1.4,b.y-a.y);
        }
      }
    }
    stoneAt(0,53,2,7.6,8,5.6);
    solid('back',at(-4.3,51.2,2),at(4.3,51.2,2),3.5);
    solid('end',at(-4.6,55,1.5),at(4.6,55,1.5),3.3);
    for(let i=0;i<5;i++){
      const u=(i%2?1:-1)*(2+i*.55),v=-2-i*2.7;
      stoneAt(u,v,.22,.72,.62,.68);
      const a=at(u,v,.79);
      piece(g,new CylinderGeometry(.16,.3,.21,6),glow,a.x,a.y,a.z);
      solid('mark'+i,at(u,v,.22),at(u,v,.22),.62);
    }
    const y=terrainHeight(p.x,p.z);
    piece(g,new CylinderGeometry(.85,1.22,.91,8),ridge,p.x,y+.26,p.z);
    solid('seat',at(0,Math.abs(p.z)-start),at(0,Math.abs(p.z)-start,.57),.82);
    if(!nest){
      for(const n of forks(p)){
        const base=terrainHeight(n.x,n.z);
        for(let i=0;i<n.beats;i++){
          const dx=(i-(n.beats-1)/2)*.78;
          const pipe=piece(g,new CylinderGeometry(.21,.39,2.6-i*.52,6),ridge,n.x+dx,base+1,n.z);
          piece(g,new CylinderGeometry(.25,.26,.22,6),glow,pipe.position.x,base+2-i*.26,n.z);
        }
        solid(n.id,{...n,y:base},{...n,y:base+1.9},.64);
      }
    }
    if(nest){
      // Broken mandibles frame the throat. Follow the red vein to the fork.
      const y=terrainHeight(x,start);
      for(const side of [-1,1]){
        for(let i=0;i<3;i++){
          const u=side*(3.65-i*.94),h=4.4+i*.9;
          const tooth=piece(g,new ConeGeometry(.56-i*.08,3.05-i*.6,7),bone,x+u,y+h,start-.18);
          tooth.rotation.z=Math.PI-side*(.41-i*.1);
          tooth.rotation.x=.16;
          piece(g,stone,ridge,x+u,y+h+.92,start).scale.set(1.43,1.02,1.69);
        }
        const points=[new Vector3(x+side*4.05,y+.34,start-2.19),
          new Vector3(x+side*4.82,y+2.9,start-1.91),
          new Vector3(x+side*3.82,y+5.53,start-1.61),
          new Vector3(x+side*1.95,y+6.85,start-1.42),
          new Vector3(x,y+7.17,start-1.37)];
        host.addSolid([capsuleCollider(p.id+'-jaw'+side,{x:x+side*4.1,y:y+.4,z:start-2},{x:x+side*5.3,y:y+1,z:start-1.3},.55)]);
        const path=new CatmullRomCurve3(points);
        piece(g,new TubeGeometry(path,18,.33,7,false),rock,0,0,0);
        for(const v of points)v.z-=.31;
        piece(g,new TubeGeometry(new CatmullRomCurve3(points),18,.057,6,false),ember,0,0,0);
        for(let i=0;i<3;i++){
          const m=piece(g,new ConeGeometry(.43,2.2+i*.8,6),bone,x+side*(4.05+i*.65),y+1.05+i*.44,start-2.08+i*.43);
          m.rotation.z=side*.28;
        }
      }
    }
    mergeStaticMeshes(g);
    if(!nest)for(const n of forks(p)){
      const light=piece(g,rim,glow,n.x,terrainHeight(n.x,n.z)+.15,n.z);
      light.rotation.x=-Math.PI/2;
      this.nodes.push({id:n.id,light,beats:n.beats});
    }
    this.marker.position.set(p.x,y+relicCenter,p.z);
    if(nest){
      for(let i=-2;i<=2;i++){
        const claw=piece(this.marker,new ConeGeometry(.18,1.52-.29*Math.abs(i),5),ember,i*.38,0,0);
        claw.rotation.z=-i*.23;
      }
    }else{
      const lens=piece(this.marker,new OctahedronGeometry(.67),glow,0,0,0);
      lens.scale.y=1.54;
      piece(this.marker,rim,glow,0,0,0).rotation.x=1.13;
    }
    g.add(this.marker);
    const b=at(0,-2,6);
    this.beacon=piece(g,new CylinderGeometry(.09,.24,12,6),glow,b.x,b.y,b.z);
    host.scene.add(g);
  }
  reveal(){this.until=performance.now()+8000;}
  update(s:GameState,x:number,z:number,time:number){
    const p=this.site;
    this.root.visible=(x-p.x)**2+(z-p.z)**2<175**2;
    if(!this.root.visible)return;
    const done=s.hasFlag(p.id);
    this.beacon.visible=!done&&performance.now()<this.until;
    this.marker.visible=!done;
    this.marker.rotation.y=p===watcher?.28*Math.sin(time):time;
    this.marker.scale.setScalar(1+.075*Math.cos(time*4));
    for(const n of this.nodes){
      const tuned=done||s.hasFlag(n.id);
      const phase=time%2;
      const wave=phase<n.beats*.53?Math.sin(phase/.53*Math.PI)**2:0;
      n.light.material=tuned?quiet:this.color;
      n.light.scale.setScalar(tuned?1.25:1+wave*.8);
    }
  }
}
