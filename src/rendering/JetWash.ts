import {Color,Group,InstancedMesh,Mesh,MeshBasicMaterial,Object3D,OctahedronGeometry,RingGeometry,Vector3} from 'three';
import type {ColumnCollider} from '../world/collision.ts';

const low=new Color(0xff492b),mid=new Color(0xffbb3c),full=new Color(0x45ffea);
export function plumeColor(out:Color,charge:number){
  return charge<.35?out.copy(low).lerp(mid,charge/.35):out.copy(mid).lerp(full,Math.min(1,(charge-.35)/.45));
}

const count=32;
const life=.59;
export class JetWash {
  readonly root=new Group();
  private readonly grains=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial(),count);
  private readonly ring=new Mesh(new RingGeometry(.82,1,36),new MeshBasicMaterial({transparent:true,depthWrite:false}));
  private readonly transform=new Object3D();
  private readonly origin=new Vector3();
  private readonly direction=new Vector3();
  private readonly particles=Array.from({length:count},()=>({start:new Vector3(),age:life,vx:0,vz:0,size:0}));
  private touching=false;
  private age=life;
  private cursor=0;
  private next=0;

  constructor(soil:'moon'|'nivea'|'vesper'){
    this.root.visible=false;
    this.grains.frustumCulled=false;
    const rock=new Color(soil==='nivea'?0x74cee9:soil==='vesper'?0xda7437:0x998f80);
    const fleck=new Color(soil==='nivea'?0xedffff:0xffe3b9);
    for(let i=0;i<count;i++)this.grains.setColorAt(i,rock.clone().lerp(fleck,Math.random()));
    this.root.add(this.grains,this.ring);
  }

  update(dt:number,nozzle:Object3D|undefined,charge:number,height:(x:number,z:number)=>number,columns:readonly ColumnCollider[]){
    if(!nozzle&&!this.root.visible)return;
    let contact=false;
    if(nozzle){
      const p=this.origin;
      nozzle.getWorldPosition(p);
      this.direction.set(0,-1,0).transformDirection(nozzle.matrixWorld);
      const floor=(x:number,z:number)=>{
        let y=height(x,z);
        for(const c of columns)if(c.top<=p.y+.02&&c.top>y&&(x-c.x)**2+(z-c.z)**2<c.radius*c.radius)y=c.top;
        return y;
      };
      const x=p.x+this.direction.x,y=p.y,z=p.z+this.direction.z;
      const ground=floor(x,z);
      contact=y-ground<1.48&&y>=ground;
      if(contact){
        p.set(x,ground+.055,z);
        if(!this.touching){
          this.ring.position.copy(p);
          this.ring.rotation.set(-Math.PI/2,0,0);
          this.age=0;this.next=0;
          plumeColor(this.ring.material.color,charge);
        }
        this.next-=dt;
        if(this.next<=0){
          this.next=.083;
          const amount=this.touching?4:19;
          for(let j=0;j<amount;j++){
            const part=this.particles[this.cursor++%count]!;
            const a=(j+Math.random())*Math.PI*2/amount,s=1.55+Math.random()*2.25;
            part.start.copy(p);
            part.age=0;part.vx=Math.sin(a)*s;part.vz=Math.cos(a)*s;
            part.size=.035+Math.random()*.064;
          }
        }
      }
    }
    this.touching=contact;
    this.age+=dt;
    const k=Math.min(1,this.age/.36);
    this.ring.visible=k<1;
    this.ring.scale.setScalar(.23+1.5*(1-(1-k)**2));
    this.ring.material.opacity=.64*(1-k);
    let n=0;
    for(const part of this.particles){
      if(part.age>=life)continue;
      const t=part.age+=dt,u=Math.min(1,t/life),m=this.transform;
      m.position.copy(part.start);
      m.position.x+=part.vx*t;m.position.z+=part.vz*t;
      m.position.y+=u*(1-u)*(1.1+part.size*9);
      m.scale.setScalar(part.size*(1-u*u));
      m.rotation.set(t*6,part.vx,t*9);m.updateMatrix();
      this.grains.setMatrixAt(n++,m.matrix);
    }
    this.grains.count=n;
    this.grains.instanceMatrix.needsUpdate=true;
    this.root.visible=n>0||this.ring.visible;
  }
}
