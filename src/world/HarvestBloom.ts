import {CatmullRomCurve3,Group,Mesh,OctahedronGeometry,SphereGeometry,TorusGeometry,TubeGeometry,Vector3,type Material,type Object3D} from 'three';
import {capacity} from '../colony/freight.ts';
import {enamel,piece} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {dampFactor} from '../utils/math.ts';
import {crystalSize} from './harvestStock.ts';

/** Three blooms share the depot: every crystal on show is one unit of real stock. */
export const bloomCount=3;
const seats=capacity/bloomCount;

/**
 * A flower on a side shoot of the Orla root. It draws amber (Véspera) or water
 * (Nívea) out of the ground and keeps the harvest until a freight run takes it.
 * Shut while nobody tends it; opens when the crew works or there is stock inside.
 */
export class HarvestBloom {
  readonly root=new Group();
  readonly index:number;
  private readonly petals:Group[]=[];
  private readonly crystals:Mesh[]=[];
  private readonly heart:Mesh;
  private open=0;

  constructor(parent:Object3D,index:number,ice:boolean,stem:Material,leaf:Material,glow:Material){
    this.index=index;
    parent.add(this.root);
    const fixed=new Group();
    // A little light of its own keeps the inside of the petals readable in shade.
    const petal=enamel(ice?0xd9f4ff:0xffd0a0);
    petal.emissive.setHex(ice?0x2b6076:0x7a3a1c);
    this.root.add(fixed);
    // Three buttress roots carry the cup, so it reads as grown and not as placed.
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+.5,s=Math.sin(a),c=Math.cos(a);
      const curve=new CatmullRomCurve3([new Vector3(s*.95,-.1,c*.95),new Vector3(s*.5,.1,c*.5),new Vector3(s*.17,.38,c*.17),new Vector3(s*.1,.66,c*.1)]);
      piece(fixed,new TubeGeometry(curve,10,.095,6),stem,0,0,0);
    }
    const cup=piece(fixed,new SphereGeometry(.52,12,6,0,Math.PI*2,Math.PI/2,Math.PI/2),leaf,0,1.02,0);
    cup.scale.y=.82;
    piece(fixed,new TorusGeometry(.51,.055,6,20),stem,0,1.02,0).rotation.x=Math.PI/2;
    mergeStaticMeshes(fixed);
    for(let i=0;i<6;i++){
      const hinge=new Group(),blade=new Group();
      hinge.rotation.y=i*Math.PI/3;
      blade.position.set(0,1.03,.47);
      hinge.add(blade);
      const skin=piece(blade,new SphereGeometry(.5,8,6),petal,0,.46,0);
      skin.scale.set(.62,1.05,.16);
      const vein=piece(blade,new SphereGeometry(.5,6,5),stem,0,.4,.055);
      vein.scale.set(.1,.86,.12);
      this.root.add(hinge);
      this.petals.push(blade);
    }
    this.heart=piece(this.root,new SphereGeometry(.34,10,6),glow,0,1,0);
    this.heart.scale.y=.4;
    for(let i=0;i<seats;i++){
      const a=i*Math.PI*2/seats+.4;
      const gem=piece(this.root,new OctahedronGeometry(.22),glow,.24*Math.sin(a),1.32,.24*Math.cos(a));
      gem.rotation.set(.22*Math.cos(a),a,-.22*Math.sin(a));
      gem.userData.height=ice?1.35:1.9;
      gem.scale.setScalar(0);
      this.crystals.push(gem);
    }
    this.fold();
  }

  grow(amount:number){
    this.root.visible=amount>0;
    this.root.scale.setScalar(Math.max(.001,amount));
  }

  /** `progress` (0–1) is the unit still forming, so production shows before it lands. */
  tend(dt:number,time:number,stock:number,progress:number,working:boolean){
    let held=0;
    for(let i=0;i<seats;i++){
      const size=crystalSize(this.index+i*bloomCount,stock,progress);
      const gem=this.crystals[i]!;
      const next=gem.scale.x+(size-gem.scale.x)*dampFactor(5,dt);
      gem.visible=next>.02;
      gem.scale.set(next,next*(gem.userData.height as number),next);
      held=Math.max(held,size);
    }
    const want=working?1:held>.05?.82:0;
    this.open+=(want-this.open)*dampFactor(2.2,dt);
    this.fold(working?Math.sin(time*1.7+this.index)*.05:0);
  }

  private fold(sway=0){
    const tilt=-.52+1.62*this.open+sway;
    for(const petal of this.petals)petal.rotation.x=tilt;
    this.heart.visible=this.open>.1;
  }
}
