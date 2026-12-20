import {Scene,Group,Color,HemisphereLight,DirectionalLight,MeshBasicMaterial,
  CylinderGeometry,TorusGeometry,DodecahedronGeometry,CatmullRomCurve3,TubeGeometry,
  Vector3,FogExp2,type PerspectiveCamera} from 'three';
import {disposeObject3D} from '../utils/dispose.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {keeperBody} from '../creatures/Fauna.ts';
import {PlayerModel} from '../player/PlayerModel.ts';
import {enamel,lit,piece} from '../rendering/OrbitModels.ts';

export class NariView{
  readonly scene=new Scene();
  private keeper=new Group();
  private visitor=new PlayerModel();
  private iris=lit(0x85ffe3);
  private adult=keeperBody(this.keeper,this.iris);
  private memories=[new Group(),new Group(),new Group()];
  private shift=0;
  private last=0;
  constructor(){
    const s=this.scene;
    s.background=new Color(0x0a1928);
    s.fog=new FogExp2(0x102033,.041);
    const sun=new DirectionalLight(0xffd4a0,2.1);
    sun.position.set(-4,6,5);
    const rim=new DirectionalLight(0x6dffe8,3.6);
    rim.position.set(4,3,-4);
    s.add(sun,rim,new HemisphereLight(0xc6eaff,0x634660,1.3));
    const cave=new Group(),bark=enamel(0x234149),rock=enamel(0x233146);
    const slate=enamel(0x102632),copper=enamel(0xb56b43),teal=lit(0x59dbc5);
    const gold=lit(0xffb263),stone=new DodecahedronGeometry(1);
    const root=(pts:number[][],r:number,mat:ReturnType<typeof enamel>|MeshBasicMaterial)=>{
      const path=new CatmullRomCurve3(pts.map(a=>new Vector3(a[0],a[1],a[2])));
      piece(cave,new TubeGeometry(path,16,r,7,false),mat,0,0,0);
    };
    // Roots grow up from the same ledge that holds the two speakers.
    piece(cave,new CylinderGeometry(7,8,1,32),slate,0,-2.65,0);
    for(let i=-8;i<=8;i++){
      const x=i*1.39;
      const m=piece(cave,stone,i%2?rock:slate,x,-.6+Math.cos(4*i),-6+.029*x*x);
      m.scale.set(1.83,7,1.52);
      m.rotation.z=.14*Math.cos(i*2);
    }
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const pts=[[.6,-2,-.5],[side*(2+j*.6),-1.83,-.7-j*.32],
          [side*(4+j*.6),-.64,-1-j*.58],[side*(4.85-j*.42),2.1,-1.9-j*.48],
          [side*(2+j),4.5,-2.4-j*.51],[side*.4,6,-3]];
        root(pts,.33+j*.13,bark);
        root(pts.map(([x,y,z])=>[x!,y!,z!+.33+j*.13]),.021,j===1?gold:teal);
      }
      for(let i=0;i<8;i++){
        const m=piece(cave,stone,i%2?bark:rock,side*(2.5+.54*i),-2.1,.6*Math.sin(i));
        m.scale.set(.85,.48+.71*Math.abs(Math.sin(i)),.81);
      }
    }
    // The three memories are carved into the same circular relief.
    const disk=new Group();
    disk.position.set(2.38,.43,-1.7);
    piece(disk,new CylinderGeometry(1.29,1.36,.18,36),slate,0,0,0).rotation.x=Math.PI/2;
    for(const r of [1.18,1.32])piece(disk,new TorusGeometry(r,.033,6,48),copper,0,0,.1);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      piece(disk,new CylinderGeometry(.021,.021,i%3?.07:.16,5),gold,1.08*Math.sin(a),1.08*Math.cos(a),.11).rotation.z=-a;
    }
    const [family,scar,map]=this.memories as [Group,Group,Group];
    for(const side of [-1,1]){
      const child=new Group();
      const size=side<0?.29:.21;
      keeperBody(child,side<0?teal:gold);
      child.scale.setScalar(size);
      child.position.set(side*.43,side<0?.01:-.18,.31);
      child.rotation.y=-side*.28;
      family.add(child);
      if(side>0){
        for(let i=-2;i<=2;i++){
          const a=i*.49;
          piece(family,stone,gold,.43+.41*Math.sin(a),-.18+.41*Math.cos(a),.46).scale.set(.044,.073,.04);
        }
      }
    }
    const carving=(g:Group,r:number,x:number,y:number,mat:MeshBasicMaterial)=>{
      piece(g,new TorusGeometry(r,.023,5,42),mat,x,y,.15);
    };
    carving(scar,.74,0,0,gold);
    for(const r of [.09,.17,.26])carving(scar,r,-.29,.24,gold);
    for(let i=0;i<6;i++){
      const a=i*1.047;
      const m=piece(scar,new CylinderGeometry(.009,.023,.34,5),gold,-.29+.41*Math.sin(a),.24+.41*Math.cos(a),.15);
      m.rotation.z=-a;
    }
    for(const r of [.22,.32,.88])carving(map,r,0,0,teal);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      carving(map,.205,.56*Math.sin(a),.56*Math.cos(a),gold);
    }
    mergeStaticMeshes(cave);
    mergeStaticMeshes(disk);
    disk.add(...this.memories);
    this.visitor.root.position.set(-1.85,-1.97,2.31);
    this.visitor.root.scale.setScalar(1.27);
    this.visitor.root.rotation.y=2.58;
    this.visitor.seedSuit.setStage(1);
    this.keeper.position.set(.34,.26,0);
    s.add(cave,disk,this.keeper,this.visitor.root);
    this.disk=disk;
  }
  private disk:Group;
  draw(cam:PerspectiveCamera,topic:number,time:number){
    const dt=Math.min(.09,time-this.last);this.last=time;
    const story=topic>=0&&topic<3;
    this.shift+=((story?1:0)-this.shift)*(1-Math.exp(-5*dt));
    this.disk.visible=story;
    this.memories.forEach((g,i)=>g.visible=topic===i);
    this.keeper.position.x=.34-this.shift*1.15;
    this.keeper.position.y=.26+.045*Math.sin(time*2.1);
    this.keeper.rotation.y=-.42+.17*this.shift+.047*Math.sin(time*1.6);
    this.keeper.rotation.x=.058+.044*Math.sin(time*2.8);
    this.adult.gaze.scale.y=1-.94*Math.pow(Math.max(0,Math.cos(time*1.68)),104);
    this.adult.roots.forEach((m,i)=>m.rotation.z=.078*Math.sin(time*1.9+i));
    this.iris.color.setHex(topic===1?0xffb461:0x8effdd);
    this.visitor.root.rotation.y=2.58+.32*this.shift+.04*Math.sin(time);
    const distance=Math.max(2.95,4.1/cam.aspect)/Math.tan(cam.fov*Math.PI/360);
    cam.position.set(-.44,-.08,distance+.42*this.shift);
    cam.lookAt(.04,-.49,0);cam.updateMatrixWorld();
  }
  dispose(){disposeObject3D(this.scene);}
}

