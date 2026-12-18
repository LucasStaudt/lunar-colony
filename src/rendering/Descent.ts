import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CircleGeometry, CanvasTexture, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, FogExp2, Group, HemisphereLight,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry,
  Points, PointsMaterial, Scene, ShaderMaterial, SRGBColorSpace, Vector3,
  type Material, type PerspectiveCamera,
} from 'three';
import { disposeObject3D } from '../utils/dispose.ts';
import { createRandom } from '../utils/math.ts';
import { palette } from './palette.ts';
import { lunarSet } from './LunarSet.ts';

const ease=(a:number,b:number,t:number)=>{
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*(3-2*x);
};
const lambert=(color:number)=>new MeshLambertMaterial({color,flatShading:true});
const lamp=(color:number)=>new MeshBasicMaterial({color});
function part(parent:Object3D,shape:BufferGeometry,material:Material,x:number,y:number,z:number) {
  const mesh=new Mesh(shape,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function insignia(){
  const plate=document.createElement('canvas');
  plate.width=512;
  plate.height=128;
  const c=plate.getContext('2d')!;
  c.fillStyle='#1e3b40';
  c.fillRect(0,0,512,128);
  c.fillStyle='#efe6d2';
  c.font='bold 102px sans-serif';
  c.textAlign='center';
  c.fillText('LUNA-3',256,101);
  const label=new CanvasTexture(plate);
  label.colorSpace=SRGBColorSpace;
  return label;
}

// The cream octagon and the striped habitat match the two wrecks on the ground.
function spacecraft(cabin:Group,hab:Group,label:CanvasTexture){
  const hull=lambert(palette.cream), orange=lambert(palette.orange), steel=lambert(palette.metal);
  const black=lambert(palette.inkSoft), blue=lambert(palette.petrolDark);
  const glass=lamp(palette.amber), led=lamp(palette.moonGlass);
  const cyl=(a:number,b:number,h:number,n=12)=>new CylinderGeometry(a,b,h,n);
  part(cabin,cyl(1.2,1.35,1.6,8),hull,0,0,0);
  part(cabin,cyl(1.36,1.36,.22,8),orange,0,-.55,0);
  part(cabin,cyl(.7,1.19,.7,8),hull,0,1.14,0);
  part(cabin,cyl(.66,.72,.24),blue,0,1.54,0);
  part(cabin,cyl(.52,.8,.6),black,0,-1.05,0);
  part(cabin,cyl(.82,.82,.09),steel,0,-1.35,0);
  for(let i=0;i<8;i++) {
    const frame = new Group();
    cabin.add(frame);
    frame.rotation.y=(i+.5)*Math.PI/4;
    part(frame,new BoxGeometry(.84,.55,.09),blue,0,.3,1.16);
    part(frame,new BoxGeometry(.68,.37,.1),glass,0,.3,1.2);
    part(frame,new BoxGeometry(.45,.055,.105),led,0,.695,1.168);
    if(i%2===0){
      part(frame,cyl(.075,.084,1.94,6),steel,0,-1.22,1.53).rotation.x=-.58;
      part(frame,cyl(.12,.13,.55,6),orange,0,-1.35,1.62).rotation.x=-.58;
      part(frame,cyl(.22,.31,.16,8),black,0,-2.03,2.05);
    }
  }
  for(const sign of [-1,1]){
    part(cabin,cyl(.264,.26,1.15),steel,sign*1.32,.03,0);
    part(cabin,cyl(.28,.28,.25),blue,sign*1.32,.05,0);
    part(cabin,cyl(.04,.05,1.05),steel,sign*1.28,.96,0);
    part(cabin,cyl(.087,.087,.13),led,sign*1.28,1.49,0);
  }
  const barrel=(x:number,r:number,w:number,m:Material)=>{
    part(hab,cyl(r,r,w,20),m,x,0,0).rotation.z=Math.PI/2;
  };
  barrel(0,1.8,7.5,hull);
  for(const sign of [-1,1]){
    barrel(sign*2.6,1.84,.4,orange);
    barrel(sign*3.72,1.83,.21,blue);
    barrel(sign*3.99,1.54,.38,steel);
    barrel(sign*4.21,1.13,.09,black);
    barrel(sign*4.29,.64,.13,glass);
    barrel(sign*1.9,1.814,.074,steel);
    for(let i=0;i<3;i++){
      const x=sign*(.44+i*.54);
      part(hab,new BoxGeometry(.45,.32,.12),blue,x,.57,1.7);
      part(hab,new BoxGeometry(.32,.2,.13),led,x,.57,1.73);
    }
  }
  part(hab,new BoxGeometry(2.2,.28,.9),blue,0,1.84,0);
  part(hab,cyl(.045,.06,1.22),steel,-.8,2.39,0);
  part(hab,cyl(.13,.13,.14),glass,-.8,3.03,0);
  part(hab,new PlaneGeometry(2.54,.635),new MeshLambertMaterial({map:label}),0,-.22,1.81);
  const engine=new Group();
  cabin.add(engine);
  engine.position.y=-1.38;
  part(engine,cyl(.51,.015,2.5),new MeshBasicMaterial({color:0x60d6f8,transparent:true,opacity:.55,blending:AdditiveBlending,depthWrite:false}),0,-1.25,0);
  part(engine,cyl(.34,.01,1.53),lamp(0xecffff),0,-.765,0);
  return engine;
}

// Advancing fronts of charged dust, with finer streaks near the lens.
function front(scene:Scene,near:boolean) {
  const clock={value:0}, density={value:0};
  const sheet=part(scene,new PlaneGeometry(280,85),new ShaderMaterial({
    uniforms:{clock,density},transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform float clock,density;
      float hash(vec2 p){
        vec3 j=fract(p.xyx*vec3(.103,.113,.097));
        j+=dot(j,j.yzx+31.3);
        return fract((j.x+j.y)*j.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main(){
        vec2 v=st*vec2(18.,10.);
        v.x+=clock*.9;
        v.y+=sin(v.x*.82+clock)*.6+noise(v*.8);
        float n=noise(v)*.54+noise(v*vec2(2.,4.)+clock)*.3+noise(v*vec2(6.,17.))*.16;
        float edge=1.-smoothstep(.39,.71,st.y+.12*sin(st.x*19.+clock*.5)-.16*n);
        vec3 dust=mix(vec3(.026,.045,.088),vec3(.56,.33,.126),smoothstep(.25,.83,n));
        dust+=vec3(.14,.32,.39)*smoothstep(.6,.83,n)*edge;
        gl_FragColor=vec4(dust,density*edge*smoothstep(.13,.62,n));
      }`
  }),-30,32,near?4:-19);
  sheet.rotation.y=near?0:-.18;
  return (t:number)=>{
    clock.value=t*(near?2.4:1);
    density.value=near ? .52*ease(3.4,5.9,t)*(1-ease(8,11,t)) : .9;
  };
}

function lightning(scene:Scene,seed:number){
  const rand=createRandom(seed);
  const vertices:number[]=[];
  function branch(x:number,y:number,z:number,n:number,dx:number,thick:number){
    for(let i=0;i<n;i++){
      const nx=x+dx+rand()*1.55-.775, ny=y-1.15;
      vertices.push(x-thick,y,z,x+thick,y,z,nx-thick,ny,z,nx-thick,ny,z,x+thick,y,z,nx+thick,ny,z);
      if(thick>.05 && rand()<.17)branch(nx,ny,z,6,(rand()-.5)*3,.023);
      x=nx;y=ny;
    }
  }
  branch(0,28,0,44,.05,.096);
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  return part(scene,geo,new MeshBasicMaterial({color:0xb7ffff,side:DoubleSide,fog:false}),0,0,0);
}

export const separation = 7.7;
export const touchdown = 12.5;
// Constant approach speed while braking, then free fall under lunar gravity.
// Derive release altitude from the collision time to avoid a jump at separation.
const gravity = 1.62;
const height = (t:number) => 1.35 + (touchdown-t)*1.55
  + .5*gravity*((touchdown-separation)**2 - Math.max(0,t-separation)**2);
function attitude(t:number){
  const unstable=ease(4.4,6.4,t);
  const tilt=.12+.15*Math.sin(.76*t)+unstable*.48*Math.sin(t*3.6);
  return new Euler(.06*Math.cos(t)+unstable*.26*Math.sin(4.1*t)*(1-ease(9,12,t)),
    -.42+.2*Math.sin(t*.8)+ease(separation,touchdown,t)*.57,
    tilt*(1-ease(8,12,t))-ease(separation,touchdown,t)*(2*Math.PI-1.15));
}
const releaseAngles=attitude(separation);
const releaseOffset=new Vector3(0,3.44,0).applyEuler(releaseAngles);

export class Descent {
  readonly scene=new Scene();
  private readonly rocks=lunarSet(this.scene,false);
  private readonly cabin=new Group();
  private readonly habitat=new Group();
  private readonly engine;
  private readonly label=insignia();
  private readonly flash=new DirectionalLight(0x79eeff,0);
  private readonly bolts=[lightning(this.scene,805),lightning(this.scene,912)];
  private readonly back=front(this.scene,false);
  private readonly fore=front(this.scene,true);
  private readonly dust=new InstancedMesh(new CylinderGeometry(.9,1,.35,7),lambert(palette.creamShade),55);
  private readonly sparks=new InstancedMesh(new BoxGeometry(.2,.048,.045),lamp(0xffaf43),24);
  private readonly cursor=new Object3D();
  private readonly shadow=part(this.scene,new CircleGeometry(1.36,24),new MeshBasicMaterial({color:palette.ink,transparent:true,opacity:.35}),0,.045,0);

  constructor(){
    this.scene.background=new Color(palette.sky);
    this.scene.fog=new FogExp2(palette.basalt,.012);
    const sun=new DirectionalLight(0xffebc8,2.7);
    sun.position.set(-2,4,3);
    this.flash.position.set(4,5,-3);
    this.scene.add(this.cabin,this.habitat,this.flash,sun,new HemisphereLight(0xe0ebff,0x997952,1.36),this.dust,this.sparks);
    this.engine=spacecraft(this.cabin,this.habitat,this.label);
    const rand=createRandom(2087);
    const stars=[];
    for(let i=0;i<1100;i++) stars.push(rand()*340-170,rand()*140,-100-rand()*40);
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(stars,3));
    this.scene.add(new Points(geo,new PointsMaterial({size:.24,color:0xfff5cc,fog:false})));
    this.shadow.rotation.x=-Math.PI/2;
  }

  update(time:number,camera:PerspectiveCamera){
    const t=Math.min(time,touchdown);
    const drop=Math.max(0,time-separation);
    const skid=Math.max(0,time-touchdown);
    const x=(t-touchdown)*8+skid*5;
    const y=height(t);
    const unstable=ease(4.4,6.4,t);
    this.cabin.position.set(x,y,0);
    this.cabin.rotation.copy(attitude(t));
    // At release, preserve the joint's world transform and continue on a separate arc.
    const offset=new Vector3(0,3.44,0).applyEuler(this.cabin.rotation);
    this.habitat.position.copy(this.cabin.position).add(offset);
    this.habitat.rotation.copy(this.cabin.rotation);
    if(drop>0){
      this.habitat.position.set((separation-touchdown)*8+drop*4.3,height(separation)+drop*.8-.5*gravity*drop*drop,0).add(releaseOffset);
      this.habitat.rotation.set(releaseAngles.x+.45*drop,releaseAngles.y-.68*drop,releaseAngles.z+.43*drop);
    }
    const thrust=(1-ease(4.65,5.7,t))+.87*ease(5.7,6,t)*(1-ease(6.75,7.6,t));
    this.engine.scale.y=thrust*(.95+.12*Math.sin(39*t));
    this.engine.visible=thrust>.025;
    const breakTime=Math.min(drop,1.25);
    this.sparks.visible=breakTime>0 && breakTime<1.25;
    if(this.sparks.visible){
      const rand=createRandom(201);
      for(let i=0;i<24;i++){
        const angle=rand()*Math.PI*2;
        const speed=2+rand()*5;
        this.cursor.position.set(x+releaseOffset.x*.5+Math.cos(angle)*speed*breakTime,
          y+releaseOffset.y*.5+breakTime*rand()*3,Math.sin(angle)*speed*breakTime);
        this.cursor.rotation.set(0,0,angle);
        this.cursor.scale.setScalar((.5+rand())*(1-breakTime/1.25));
        this.cursor.updateMatrix();
        this.sparks.setMatrixAt(i,this.cursor.matrix);
      }
      this.sparks.instanceMatrix.needsUpdate=true;
    }
    this.back(t);
    this.fore(t);
    let intensity=0;
    for (const [i,bolt] of this.bolts.entries()){
      const dt=t-(i===0?4.65:6.95);
      bolt.visible=dt>=0 && dt<.24;
      bolt.position.set(x+(i===0?2:-3),y,-1.6);
      if(bolt.visible)intensity=Math.max(intensity,Math.exp(-dt*11));
    }
    this.flash.intensity=intensity*9;
    this.shadow.visible=t>11.6;
    this.shadow.position.x=x;
    this.shadow.scale.set(1.17+.11*y,.78+.09*y,1);
    this.dust.visible=skid>0;
    if(skid>0){
      const r=createRandom(425);
      for(let i=0;i<55;i++){
        const a=r()*6.28,d=(3+r()*11)*skid;
        this.cursor.position.set(d*Math.cos(a),.1+skid*r()*6-skid*skid*.81,d*Math.sin(a));
        this.cursor.rotation.set(a,r(),r());
        this.cursor.scale.setScalar((.08+r()*.44)*ease(0,.1,skid));
        this.cursor.updateMatrix();
        this.dust.setMatrixAt(i,this.cursor.matrix);
      }
      this.dust.instanceMatrix.needsUpdate=true;
    }
    const shake=.075*unstable+.27*intensity+.16*ease(0,.1,skid);
    const pull=ease(0,4,t), chase=ease(7.9,10.4,t), ground=ease(10.8,12.5,t);
    const distance=(16-3.4*pull+2.9*ease(6.4,8.2,t)-6.5*chase+2*ground)*Math.max(1,1.44/camera.aspect);
    camera.position.set(x-7+9*pull+3*chase+shake*Math.sin(47*time),
      y+5.8-6*pull+3.6*chase+shake*Math.sin(38*time),distance);
    camera.lookAt(x+2-2*pull+1.1*chase,y+1.8-1.8*chase,0);
    camera.rotateZ(.08*Math.sin(t*.8)+unstable*.21*Math.sin(2.4*t)*(1-ground));
  }

  dispose(){
    this.rocks.dispose();
    this.sparks.dispose();
    this.dust.dispose();
    this.label.dispose();
    disposeObject3D(this.scene);
  }
}
