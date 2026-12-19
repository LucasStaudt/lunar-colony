import {Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,OctahedronGeometry,
  DodecahedronGeometry,CylinderGeometry,TorusGeometry,BoxGeometry,InstancedMesh,
  Object3D,Vector3,type Scene} from 'three';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

const light=(color:number)=>new MeshBasicMaterial({color});
const rock=(color:number)=>new MeshLambertMaterial({color,flatShading:true});
const shard=new OctahedronGeometry(1);
const column=new CylinderGeometry(.74,1,1,6);
const ring=new TorusGeometry(1,.032,5,60);
const axis=new Vector3(0,1,0);

export class EchoVault{
  private heat=light(0xff6245);
  private circuit=light(0x49b9d2);
  private halo=new Group();
  private blast=new Mesh(column,this.heat);
  private shock=new Mesh(ring,this.heat);
  private zone=new Mesh(new BoxGeometry(1.5,.03,20),new MeshBasicMaterial({color:0xff5444,transparent:true,opacity:.48}));
  private chips=new InstancedMesh(shard,this.heat,48);
  private dummy=new Object3D();
  private teeth:Group[]=[];
  constructor(scene:Scene,beast:Group){
    const cave=new Group(),basalt=rock(0x191931),rim=rock(0x3a325a),bone=rock(0xf7bc73);
    const stone=new DodecahedronGeometry(1);
    const cyan=light(0x68ffdf);
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,x=Math.sin(a),z=Math.cos(a);
      const h=(2.6+4.5*Math.sin(i*39)**2)*(z>.22?.23:1);
      const spire=new Mesh(column,i%2?basalt:rim);
      spire.position.set(x*13,h/2-1,z*13);
      spire.scale.set(1.4,h,1.35);
      spire.rotation.z=x*.22;cave.add(spire);
      const ember=new Mesh(shard,i%3?this.circuit:this.heat);
      ember.position.set(x*11.4,h*.46-.7,z*11.4);
      ember.scale.set(.27,h*.5,.24);
      ember.rotation.z=x*.25;cave.add(ember);
      const slab=new Mesh(stone,basalt);
      slab.scale.set(.86,.64,.83);slab.position.set(x*10.37,-.24,z*10.37);cave.add(slab);
      const rune=new Mesh(new BoxGeometry(.1,.04,i%4?.52:1.12),i%4?this.circuit:cyan);
      rune.position.set(x*8.95,.018,z*8.95);rune.rotation.y=a;cave.add(rune);
    }
    // Broken radial seams in the basalt, converging on the creature's nest.
    for(let i=0;i<15;i++){
      const a=i*2.4;
      let x=0,z=-5;
      for(let j=0;j<7;j++){
        const b=a+.43*Math.sin(i*4+j*2),dx=Math.sin(b)*1.3,dz=Math.cos(b)*1.3;
        if(Math.hypot(x+dx,z+dz)>9)break;
        const crack=new Mesh(new BoxGeometry(.095-j*.011,.014,1.39),i%3?rim:this.heat);
        crack.rotation.y=b;crack.position.set(x+dx/2,.012,z+dz/2);cave.add(crack);
        x+=dx;z+=dz;
      }
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const fang=new Mesh(shard,i%2?this.heat:bone);
      fang.position.set(Math.cos(a)*2.77,Math.sin(a)*2.77,-.4);
      fang.rotation.z=a;fang.scale.set(.33,.16,.34);this.halo.add(fang);
    }
    for(const r of [2.44,2.76]){
      const band=new Mesh(ring,r>2.5?this.heat:basalt);band.scale.setScalar(r);band.position.z=-.48;
      this.halo.add(band);
    }
    for(const side of [-1,1]){
      const jaw=new Group();jaw.position.set(1.23*side,-.5,1.13);
      const claw=new Mesh(shard,bone);claw.position.set(.28*side,-.38,.58);
      claw.scale.set(.33,.43,1.51);claw.rotation.y=-side*.32;jaw.add(claw);
      const shell=new Mesh(stone,rim);shell.scale.set(.53,.71,.72);jaw.add(shell);
      beast.add(jaw);this.teeth.push(jaw);
    }
    this.shock.rotation.x=-Math.PI/2;
    mergeStaticMeshes(cave);mergeStaticMeshes(this.halo);
    beast.add(this.halo);
    scene.add(cave,this.blast,this.shock,this.zone,this.chips);
  }
  draw(beast:Group,time:number,stage:number,x:number,z:number,age:number,hit:number,end:number){
    this.heat.color.setHex(end>0?0x6fffdc:stage===1?0xff8243:stage===2?0xff4072:0xff3240);
    this.circuit.color.setHex(end>0?0x89ffbd:stage===3?0xb864fa:0x39b5cb);
    this.halo.rotation.z=time*(.22+stage*.25);
    this.teeth.forEach((jaw,i)=>jaw.rotation.y=(i?1:-1)*(.22+.38*Math.sin(time*4)));
    const attack=Math.max(0,1-Math.abs(age)*3);
    this.zone.visible=stage===3&&age> -1.24&&age<.1&&!end;
    this.zone.position.set(x,.05,0);
    this.blast.visible=age>-.32&&age<.27&&!end;
    if(this.blast.visible){
      const d=new Vector3(x,.1,z).sub(beast.position);
      this.blast.position.copy(beast.position).addScaledVector(d,.5);
      this.blast.scale.set(.05+attack*.54,d.length(),.05+attack*.54);
      this.blast.quaternion.setFromUnitVectors(axis,d.normalize());
    }
    this.shock.visible=age>0&&age<.46&&!end;
    this.shock.position.set(x,.13,z);
    this.shock.scale.setScalar(Math.max(.01,age*7));
    const burst=end||Math.min(hit,age>=0?age:2);
    this.chips.visible=burst<1.15;
    if(this.chips.visible){
      for(let i=0;i<48;i++){
        const a=i*2.4,r=burst*(2+i%9);
        const o=this.dummy;
        const strike=end>0||hit<=age||age<0;
        o.position.set((strike?beast.position.x:x)+Math.cos(a)*r,(strike?2:.2)+burst*(4+i%7)-8*burst*burst,(strike?-5:z)+Math.sin(a)*r);
        o.rotation.set(i,burst*6,a);
        o.scale.setScalar(.17*(1-burst/1.15));o.updateMatrix();this.chips.setMatrixAt(i,o.matrix);
      }
      this.chips.instanceMatrix.needsUpdate=true;
      this.chips.frustumCulled=false;
    }
  }
  dispose(){this.chips.dispose();}
}
