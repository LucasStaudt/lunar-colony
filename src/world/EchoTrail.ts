import { Group, Mesh, MeshBasicMaterial, TorusGeometry, OctahedronGeometry } from 'three';
import { drapeOnGround } from './groundDecal.ts';
import { terrainHeight } from './terrainHeight.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { glyphs, petals, nextGlyph } from '../progression/objectives.ts';
import type { GameState } from '../core/GameState.ts';
import type { SoundCue } from '../audio/sounds.ts';

type Walker={position:{x:number,y:number,z:number},grounded:boolean};

/** Nári marks at Ride (petals) and Tereshkova (halo). */
export class EchoTrail {
  readonly root=new Group();
  private discs=petals.map(p=>{
    const mat=new MeshBasicMaterial();
    const geo=new TorusGeometry(1.23,.09,5,40).rotateX(Math.PI/2);
    // Taper each petal towards the flower rather than marking it with a waypoint.
    const points=geo.getAttribute('position');
    const direction=Math.sign(p.x-glyphs[1].x);
    for(let i=0;i<points.count;i++){
      const u=points.getX(i),v=points.getZ(i);
      points.setXYZ(i,1.55*u,points.getY(i),v*(.8+.28*u*direction)+.32*u);
    }
    const ring=new Mesh(drapeOnGround(geo,p.x,p.z,0,.13),mat);
    const bud=new Mesh(new OctahedronGeometry(.24),mat);
    bud.scale.set(.66,1.6,.66);
    bud.position.set(p.x,terrainHeight(p.x,p.z)+.65,p.z);
    this.root.add(ring,bud);
    return {p,ring,bud,mat};
  });
  private halo=new Group();
  constructor(){
    this.root.userData.noMerge=true;
    const point=glyphs[2];
    this.halo.position.set(point.x,terrainHeight(point.x,point.z),point.z);
    const light=new MeshBasicMaterial({color:0xffcf66});
    for(let i=0;i<3;i++){
      const geo=new TorusGeometry(2.75,.053,5,24,1.55).rotateX(Math.PI/2);
      const arc=new Mesh(geo,light);
      arc.rotation.y=2*Math.PI*i/3;
      this.halo.add(arc);
    }
    mergeStaticMeshes(this.halo);
    this.root.add(this.halo);
  }
  update(state:GameState,player:Walker,driving:boolean,time:number,play:(cue:SoundCue)=>void){
    const {x,z}=player.position;
    const g=nextGlyph(state);
    const phase=g?glyphs.indexOf(g):-1;
    for(const {p,ring,bud,mat} of this.discs){
      const d=Math.hypot(x-p.x,z-p.z);
      ring.visible=(phase===1||state.hasFlag(glyphs[1].id))&&d<58;
      if(ring.visible&&phase===1&&d<=1.55&&player.grounded&&!driving&&state.setFlag(p.id))play(p.cue);
      const done=state.hasFlag(p.id)||state.hasFlag(glyphs[1].id);
      mat.color.setHex(done?0x56ffce:0xffc748);
      bud.visible=ring.visible&&!done;
      if(bud.visible)bud.position.y=terrainHeight(p.x,p.z)+.75+.17*Math.sin(time*3);
      bud.rotation.y=time;
    }
    this.halo.visible=phase===2&&Math.hypot(x-glyphs[2].x,z-glyphs[2].z)<46;
    if(this.halo.visible){
      this.halo.position.y=terrainHeight(glyphs[2].x,glyphs[2].z)+1.65+.16*Math.sin(time*2);
      this.halo.rotation.y=time*.56;
    }
  }
}
