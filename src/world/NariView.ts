import {Scene,Group,Color,HemisphereLight,DirectionalLight,MeshBasicMaterial,MeshLambertMaterial,
  SphereGeometry,OctahedronGeometry,TorusGeometry,DodecahedronGeometry,Mesh,Points,PointsMaterial,
  BufferGeometry,Float32BufferAttribute,type PerspectiveCamera} from 'three';
import {disposeObject3D} from '../utils/dispose.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

export class NariView{
  readonly scene=new Scene();
  private keeper=new Group();
  private family=new Group();
  private ruin=new Group();
  private signal=new Group();
  private heart=heartSeed();
  private waves:Mesh[]=[];
  private eyes:Mesh[]=[];
  constructor(){
    const scene=this.scene;
    scene.background=new Color(0x081933);
    const key=new DirectionalLight(0xffe1ba,2.2);
    key.position.set(-3,5,4);
    scene.add(key,new HemisphereLight(0xfffaff,0x8180cc,1.85),this.keeper,this.family,this.ruin,this.signal);
    scene.add(this.heart);this.heart.scale.setScalar(1.48);
    const stars=[];
    for(let i=0;i<540;i++)stars.push(20*Math.sin(i*47),12*Math.cos(i*23.9),-6-i%4);
    scene.add(new Points(new BufferGeometry().setAttribute('position',new Float32BufferAttribute(stars,3)),new PointsMaterial({color:0xb4def3,size:.037})));
    const glow=(color:number)=>new MeshBasicMaterial({color});
    const paint=(color:number)=>new MeshLambertMaterial({color,flatShading:true});
    const mint=glow(0x73ffe5),amber=glow(0xffb457),pink=glow(0xff8985);
    const sea=paint(0x249f98),ink=paint(0x102741),violet=paint(0x976ac2);
    const ball=new SphereGeometry(1,18,12),gem=new OctahedronGeometry(1);
    const part=(g:Group,mat:MeshBasicMaterial|MeshLambertMaterial,x:number,y:number,z:number,w:number,h=w,d=w,geo:BufferGeometry=ball)=>{
      const m=new Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;
    };
    // The living Nári have the same six roots and coral crown as the Shepard keeper.
    const person=(g:Group,body:MeshLambertMaterial)=>{
      part(g,body,0,0,0,1,.9,.78);
      part(g,ink,0,.05,.5,.87,.61,.43);
      for(const side of [-1,1]){
        for(let i=0;i<3;i++)part(g,mint,side*(.1+i*.113),.008+i*.105,.941-.026*i,.041,.101,.053,gem).rotation.z=-side*.57;
        part(g,amber,side*.43,-.22,.84,.119,.56,.12,gem).rotation.z=-side*.52;
      }
      for(let i=-3;i<=3;i++){
        const a=i*.44;
        part(g,i%2?violet:body,Math.sin(a),Math.cos(a),-.12,.22,.67,.25,gem).rotation.z=-a;
        part(g,i%2?mint:pink,1.6*Math.sin(a),1.6*Math.cos(a),-.12,.11);
      }
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.3;
        part(g,body,x,-.93,.32*Math.cos(i),.16,.76-.4*Math.abs(x),.15,gem).rotation.z=x*.55;
      }
    };
    const adult=keeperBody(this.keeper,mint);
    this.keeper.scale.setScalar(.76);
    this.eyes.push(adult.gaze);
    this.keeper.position.x=-2;
    for(let i=0;i<2;i++){
      const child=new Group();
      person(child,i?paint(0xe87b61):violet);
      child.position.set(i?.65:-.48,i?-.36:.1,i?.5:0);
      child.scale.setScalar(i?.42:.68);
      this.family.add(child);
    }
    const stone=new DodecahedronGeometry(1);
    part(this.ruin,paint(0xb34b49),0,0,0,1.06,1.06,1.06,stone);
    part(this.ruin,amber,-.48,.47,.71,.5,.39,.25,stone);
    for(let i=0;i<16;i++){
      const a=i*2.4;
      part(this.ruin,i%4?ink:amber,1.67*Math.sin(a),1.32*Math.cos(a),Math.cos(i),.09+i%3*.042,.12,.14,stone);
    }
    part(this.signal,paint(0x2076c8),.95,0,0,.85);
    for(let i=0;i<6;i++){
      const a=i*1.28;
      part(this.signal,sea,.95+.5*Math.sin(a),.54*Math.cos(a),.58,.23,.29,.16,stone).rotation.z=a;
    }
    part(this.signal,paint(0xe0c4ab),-1.03,0,0,.32,.32,.32,stone);
    for(let i=0;i<3;i++){
      const ring=new Mesh(new TorusGeometry(1,.035,6,48),mint);
      ring.rotation.y=1.22;
      this.signal.add(ring);this.waves.push(ring);
    }
    mergeStaticMeshes(this.ruin);
    for(const child of this.family.children)mergeStaticMeshes(child);
    for(const g of [this.family,this.ruin,this.signal])g.position.x=1.75;
  }
  draw(cam:PerspectiveCamera,topic:number,time:number){
    cam.position.set(0,-.65,Math.max(3.3,4.3/cam.aspect)/Math.tan(cam.fov*Math.PI/360));
    cam.lookAt(0,-.65,0);cam.updateMatrixWorld();
    this.keeper.position.y=.37+.1*Math.sin(2*time);
    this.keeper.rotation.y=.24+.1*Math.sin(time);
    for(const eye of this.eyes)eye.scale.y=1-.91*Math.pow(Math.max(0,Math.cos(time*1.8)),110);
    this.family.visible=topic===0;
    this.ruin.visible=topic===1;
    this.signal.visible=topic<0||topic===2;
    this.heart.visible=topic===3;
    this.heart.position.set(1.68,.21+.14*Math.sin(time*2),0);
    this.heart.rotation.y=time;
    this.ruin.rotation.y=.55*Math.sin(time*.65);
    this.family.position.y=.25+.15*Math.cos(time*2);
    this.waves.forEach((ring,i)=>{
      const k=(time*.48+i/3)%1;
      ring.position.x=.45-1.48*k;
      ring.scale.setScalar(.16+.49*k);
    });
  }
  dispose(){disposeObject3D(this.scene);}
}

import {keeperBody} from '../creatures/Fauna.ts';

import {heartSeed} from '../world/HeartSeed.ts';
