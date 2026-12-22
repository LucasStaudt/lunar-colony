import { Vector3, Group, Mesh, MeshBasicMaterial, TorusGeometry, OctahedronGeometry, CylinderGeometry } from 'three';
import type { GameState } from '../core/GameState.ts';
import { chimes, garden, song } from '../progression/garden.ts';
import { terrainHeight } from './terrainHeight.ts';
import { toon } from '../rendering/toon.ts';
import { capsuleCollider } from './collision.ts';
import { propCollider } from './propColliders.ts';

export class GardenView {
  readonly root=new Group();
  private readonly flower=new Group();
  private readonly seed=new Mesh(new OctahedronGeometry(.52),new MeshBasicMaterial({color:0xffbb51}));
  private readonly lights=chimes.map(()=>new MeshBasicMaterial());
  private readonly rig=new Group();
  private replay=-10;
  private growth=0;
  constructor(){
    this.root.userData.noMerge=true;
    const basalt=toon(0x244359);
    const ring=new TorusGeometry(.68,.082,6,24).rotateX(Math.PI/2);
    const column=new CylinderGeometry(.28,.56,1.65,6);
    for(const [i,p] of chimes.entries()){
      const group=new Group();
      group.position.set(p.x,terrainHeight(p.x,p.z),p.z);
      const body=new Mesh(column,basalt);
      body.position.y=.73;
      group.add(body);
      for(let j=0;j<=i;j++){
        const band=new Mesh(ring,this.lights[i]);
        band.position.y=1.05+j*.29;
        group.add(band);
      }
      const gem=new Mesh(new OctahedronGeometry(.38),this.lights[i]);
      gem.position.y=1.68+i*.29;
      gem.scale.y=1.6;
      group.add(gem);
      this.root.add(group);
    }
    const center=new Group();
    center.position.set(garden.x,terrainHeight(garden.x,garden.z),garden.z);
    this.root.add(center);
    center.add(this.seed,this.flower);
    bloomModel(this.flower);
    const rig=this.rig;
    rig.position.set(garden.x-4.2,terrainHeight(garden.x-4.2,garden.z-2.2)-.23,garden.z-2.2);
    rig.rotation.z=-.28;rig.rotation.y=.55;
    this.root.add(rig);
    this.rigMap=ruinedDrill(rig);
  }
  private readonly rigMap;
  dispose(){this.rigMap.dispose();}

  /** The chime stones and the wrecked drill. Added once the garden has been traced and drawn. */
  solids(){
    const drill=(x:number,h:number,z:number)=>this.rig.localToWorld(new Vector3(x,h,z));
    this.root.updateMatrixWorld(true);
    return [
      ...chimes.map(c=>propCollider(c.id+'-stone',c.x,c.z,0,{half:0,radius:.44,y:0,top:1.5})),
      capsuleCollider('garden-drill-front',drill(-.75,.75,.45),drill(.75,.75,.45),.72),
      capsuleCollider('garden-drill-back',drill(-.75,.75,-.45),drill(.75,.75,-.45),.72),
      capsuleCollider('garden-drill-mast',drill(0,1.2,0),drill(.25,2.7,0),.6),
    ];
  }

  play(time:number):void { this.replay=time; }

  update(state:GameState,time:number,dt:number,x:number,z:number):void {
    this.root.visible=state.hasFlag(garden.traced) && Math.hypot(x-garden.x,z-garden.z)<96;
    if(!this.root.visible)return;
    const step=Math.floor((time-this.replay)/.68);
    const flashing=time-this.replay-step*.68<.45;
    chimes.forEach((c,i)=>{
      this.lights[i]!.color.setHex(flashing && song[step]===i ? 0xffbe45 : state.hasFlag(c.id) ? 0x5dffb4 : 0x93daff);
    });
    const open=state.hasFlag(garden.open);
    this.growth=open?Math.min(1,this.growth+dt*.85):0;
    this.flower.visible=open;
    this.flower.scale.setScalar(this.growth);
    this.flower.scale.y=this.growth*(1+.034*Math.sin(time*1.72));
    this.seed.visible=state.hasFlag(garden.tuned)&&this.growth<.98;
    this.seed.scale.setScalar(1-this.growth);
    this.seed.position.y=1.2-this.growth+.12*Math.sin(time*2.5);
    this.seed.rotation.y=time;
    this.seed.material.color.setHex(open?0x8effd5:0xffbc42);
  }
}

import {bloomModel,ruinedDrill} from './ShepardRoots.ts';
