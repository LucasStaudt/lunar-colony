import {Color,Group,InstancedMesh,ShaderMaterial,MeshBasicMaterial,Object3D,OctahedronGeometry,PlaneGeometry,Vector3} from 'three';
import type {ColumnCollider} from '../world/collision.ts';

const low=new Color(0xff492b),mid=new Color(0xffbb3c),full=new Color(0x45ffea);
export function plumeColor(out:Color,charge:number){
  return charge<.35?out.copy(low).lerp(mid,charge/.35):out.copy(mid).lerp(full,Math.min(1,(charge-.35)/.45));
}

// Both nozzles share a shader. The hot core fades before the turbulent skirt.
export function exhaust(color:Color){
  return new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tint:{value:color},clock:{value:0}},
    vertexShader:`
      uniform float clock;
      varying vec3 jet;
      void main(){
        float d=1.-uv.y;
        float phase=clock*36.-d*15.+modelMatrix[3].x*2.;
        vec3 p=position;
        p.xz*=1.+.14*sin(phase)*d;
        p.x+=.036*d*d*sin(phase*.8);
        p.y*=1.+.08*sin(phase*.5)*d;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        jet=vec3(d,abs(dot(normalize(normalMatrix*normal),normalize(-eye.xyz))),phase);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying vec3 jet;
      void main(){
        float d=jet.x;
        float edge=smoothstep(.03,.84,jet.y);
        float heat=(1.-smoothstep(.03,.64,d))*edge;
        float bands=.78+.22*cos(2.*jet.z);
        float alpha=(1.-smoothstep(.06,1.,d))*(.18+.82*edge);
        gl_FragColor=vec4(mix(tint*1.42,vec3(1.,.98,.88),heat),alpha*mix(bands,1.,heat));
        #include <colorspace_fragment>
      }`
  });
}

// Camera-facing dust billows in a single draw. Instance scale.z stores normalized age.
function dustMaterial(soil:Color){
  return new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{soil:{value:soil}},
    vertexShader:`
      varying vec3 puff;
      void main(){
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        puff=vec3(uv*2.-1.,instanceMatrix[2].z);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec3 puff;
      uniform vec3 soil;
      void main(){
        vec2 p=puff.xy;
        float age=puff.z;
        float w=sin(8.*p.x+age*5.)*sin(7.*p.y-age*4.);
        float r=length(p)+.1*w+.04*sin(14.*(p.x+p.y)+age*9.);
        float density=(1.-smoothstep(.08,1.,r))*(1.-age)*(1.-age);
        gl_FragColor=vec4(soil*(.93+.3*p.y+.09*w),.52*density);
        #include <colorspace_fragment>
      }`
  });
}

const count=40,life=.68,cloudLife=1.32;
export class JetWash {
  readonly root=new Group();
  private readonly grains=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial(),count);
  private readonly clouds:InstancedMesh;
  private readonly puffs=Array.from({length:56},()=>({x:0,y:0,z:0,vx:0,vz:0,age:cloudLife,size:0}));
  private puffIndex=0;
  private readonly transform=new Object3D();
  private readonly origin=new Vector3();
  private readonly direction=new Vector3();
  private readonly particles=Array.from({length:count},()=>({start:new Vector3(),age:life,vx:0,vz:0,size:0}));
  private touching=false;

  private cursor=0;
  private next=0;

  constructor(soil:'moon'|'nivea'|'vesper'){
    this.root.visible=false;
    this.grains.frustumCulled=false;
    const rock=new Color(soil==='nivea'?0x74cee9:soil==='vesper'?0xda7437:0x998f80);
    const fleck=new Color(soil==='nivea'?0xedffff:0xffe3b9);
    for(let i=0;i<count;i++)this.grains.setColorAt(i,rock.clone().lerp(fleck,Math.random()));
    this.clouds=new InstancedMesh(new PlaneGeometry(1,1),dustMaterial(rock.clone().lerp(fleck,.38)),this.puffs.length);
    this.clouds.frustumCulled=false;
    this.root.add(this.grains,this.clouds);
  }

  update(dt:number,nozzle:Object3D|undefined,_charge:number,height:(x:number,z:number)=>number,columns:readonly ColumnCollider[]){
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
      contact=y-ground<2.25*Math.max(0,-this.direction.y)&&y>=ground;
      if(contact){
        p.set(x,ground+.055,z);
        if(!this.touching)this.next=0;
        this.next-=dt;
        if(this.next<=0){
          this.next=.085;
          const burst=this.touching?3:14;
          const power=Math.min(1,(2.25-y+ground)*1.3);
          for(let i=0;i<burst;i++){
            const a=(i+Math.random())*Math.PI*2/burst;
            const speed=(2.1+Math.random()*2.4)*power;
            const cloud=this.puffs[this.puffIndex++%this.puffs.length]!;
            cloud.x=x;cloud.y=ground;cloud.z=z;
            cloud.vx=Math.cos(a)*speed;cloud.vz=Math.sin(a)*speed;
            cloud.age=0;cloud.size=(1.1+Math.random()*.85)*power;
          }
          const amount=this.touching?4:19;
          for(let j=0;j<amount;j++){
            const part=this.particles[this.cursor++%count]!;
            const a=(j+Math.random())*Math.PI*2/amount,s=1.55+Math.random()*2.25;
            part.start.copy(p);
            part.age=0;part.vx=Math.sin(a)*s;part.vz=Math.cos(a)*s;
            part.size=(.013+Math.random()*.039)*power;
          }
        }
      }
    }
    this.touching=contact;
    let visible=0;
    for(const cloud of this.puffs){
      if(cloud.age>=cloudLife)continue;
      const u=Math.min(1,(cloud.age+=dt)/cloudLife);
      const travel=1-(1-u)**3;
      const size=cloud.size*(.27+1.36*travel);
      const x=cloud.x+cloud.vx*travel,z=cloud.z+cloud.vz*travel;
      const y=Math.max(height(x,z),cloud.y-.55*travel)+size*(.11+.22*u);
      const m=this.transform;
      m.position.set(x,y,z);
      m.rotation.set(0,0,0);
      m.scale.set(size,size*(.48+.42*u),u);
      m.updateMatrix();
      this.clouds.setMatrixAt(visible++,m.matrix);
    }
    this.clouds.count=visible;
    this.clouds.instanceMatrix.needsUpdate=true;
    let n=0;
    for(const part of this.particles){
      if(part.age>=life)continue;
      const t=part.age+=dt,u=Math.min(1,t/life),m=this.transform;
      m.position.copy(part.start);
      m.position.x+=part.vx*t;m.position.z+=part.vz*t;
      m.position.y+=u*(1-u)*(1.1+part.size*9);
      const size=part.size*(1-u*u);
      m.scale.set(size,size*.6,size*1.55);
      m.rotation.set(t*6,part.vx,t*9);m.updateMatrix();
      this.grains.setMatrixAt(n++,m.matrix);
    }
    this.grains.count=n;
    this.grains.instanceMatrix.needsUpdate=true;
    this.root.visible=n>0||visible>0;
  }
}
