import {CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,PlaneGeometry,SphereGeometry,TorusGeometry} from 'three';
import {orbitSites} from '../progression/orbit.ts';
import {bar,buildDrop,cyan,drum,enamel,lit,nameplate,navy,piece,rust,shell,steel,windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {createRandom} from '../utils/math.ts';
import {drapeOnGround} from './groundDecal.ts';
import {terrainHeight} from './terrainHeight.ts';
import {capsuleCollider,sphereCollider} from './collision.ts';

function grounded(parent:Group,x:number,z:number){
  const g=new Group();parent.add(g);g.position.set(x,terrainHeight(x,z),z);return g;
}
export class LunaDebris {
  readonly root=new Group();
  private readonly wreck=new Group();
  private readonly pod=new Group();
  private readonly antenna=new Group();
  private readonly flare=new Group();
  private readonly light=lit(0xff7c34);
  private readonly map;
  readonly solids;
  private readonly rx=orbitSites.recorder;
  private readonly station=orbitSites.dish;
  private readonly drop=orbitSites.cargo;
  constructor(){
    const {wreck,rx,station,drop}=this;
    this.root.add(wreck,this.pod);
    const black=enamel(0x242330);
    const hull=grounded(wreck,rx.x-2,rx.z-4);
    hull.position.y+=.96;hull.rotation.z=-.18;
    // Hollow, torn pressure vessel. Leave a gap in the shell and expose the ribs.
    const skin=enamel(0xd5bfa1);skin.side=DoubleSide;
    piece(hull,new CylinderGeometry(1.86,1.86,5,18,1,true,.25,4.58),skin,0,0,0).rotation.z=Math.PI/2;
    for(const x of [-2.48,-1.95,2.3]){
      piece(hull,new TorusGeometry(1.85,.125,6,24,5.4),x<0?rust:black,x,0,0).rotation.y=Math.PI/2;
    }
    this.map=nameplate(hull,'LUNA-2',3.35,-.03,.16,1.91);
    for(let i=0;i<9;i++){
      const a=i*.67;
      bar(hull,i%2?black:steel,2.72,Math.sin(a)*1.54,Math.cos(a)*1.54,.48+i*.098,.13,.12).rotation.z=.4*Math.sin(i*6.8);
    }
    const engine=grounded(wreck,rx.x+5,rx.z+2);
    engine.rotation.y=-.76;engine.rotation.z=.39;engine.position.y+=.7;
    drum(engine,black,0,0,0,1.25,2.1);
    drum(engine,rust,-.63,0,0,1.29,.15);
    drum(engine,steel,1.15,0,0,.84,.74);
    drum(engine,black,1.71,0,0,.94,.45);
    const rng=createRandom(822);
    for(let j=0;j<55;j++){
      const angle=rng()*Math.PI*2,r=2+rng()*11;
      const g=grounded(wreck,rx.x+Math.cos(angle)*r,rx.z+Math.sin(angle)*r);
      const m=bar(g,[rust,steel,black,shell][j%4]!,0,.07,0,.23+rng()*.96,.12,.11+rng()*.51);
      m.rotation.set(.2,rng()*6,rng()-.5);
      m.position.add(g.position);wreck.add(m);wreck.remove(g);
    }
    const ash=new MeshBasicMaterial({color:0x201c26,transparent:true,opacity:.53,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const dust=new PlaneGeometry(21,17,32,26).rotateX(-Math.PI/2);
    const pos=dust.attributes.position!;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),r=Math.max(1,Math.hypot(x/10,z/8));
      pos.setXYZ(i,x/r,0,z/r);
    }
    wreck.add(new Mesh(drapeOnGround(dust,rx.x,rx.z,0,.055),ash));
    const box=grounded(wreck,rx.x,rx.z);
    bar(box,rust,0,.36,0,1.07,.72,.68);
    for(const x of [-.38,.38])bar(box,navy,x,.37,0,.12,.77,.74);
    bar(box,this.light,0,.82,0,.34,.16,.28);
    bar(box,this.light,0,.46,.36,.44,.12,.04);
    const mast=grounded(this.root,station.x,station.z);
    for(let i=0;i<3;i++){
      const leg=new Group();mast.add(leg);leg.rotation.y=i*2*Math.PI/3;
      bar(leg,steel,0,.9,.65,.15,2.36,.15).rotation.x=-.55;
    }
    bar(mast,navy,0,.73,0,1.2,1.4,.8);
    for(let i=0;i<3;i++)bar(mast,cyan,0,.56+i*.21,.42,.78,.08,.05);
    mast.add(this.antenna);this.antenna.position.y=2.75;
    const dish=shell.clone();dish.side=DoubleSide;
    piece(this.antenna,new SphereGeometry(1.89,20,8,0,Math.PI*2,2.1,Math.PI-2.1),dish,0,1.48,0);
    piece(this.antenna,new TorusGeometry(1.63,.084,8,28),rust,0,.53,0).rotation.x=Math.PI/2;
    bar(this.antenna,navy,0,.29,0,.12,1.54,.12);
    piece(this.antenna,new SphereGeometry(.19,10,7),cyan,0,1.1,0);
    this.antenna.rotation.x=.74;
    buildDrop(this.pod);
    this.pod.visible=false;
    this.pod.position.set(drop.x,terrainHeight(drop.x,drop.z),drop.z);
    this.pod.add(this.flare);
    piece(this.flare,new CylinderGeometry(.35,.08,2.8,10),windowLight,0,-1.22,0);
    this.solids=[
      capsuleCollider('luna2-shell',{x:hull.position.x-2,y:hull.position.y+.4,z:hull.position.z},{x:hull.position.x+2,y:hull.position.y-.4,z:hull.position.z},1.72),
      sphereCollider('luna2-engine',engine.position,1.39),
      capsuleCollider('luna2-recorder',{x:rx.x-.19,y:box.position.y+.39,z:rx.z},
        {x:rx.x+.19,y:box.position.y+.39,z:rx.z},.39),
      capsuleCollider('luna2-station',{x:station.x,y:mast.position.y+.57,z:station.z},
        {x:station.x,y:mast.position.y+1.68,z:station.z},.67),
      sphereCollider('luna2-reflector',{x:station.x,y:mast.position.y+3.63,z:station.z},1.38),
    ];
    for(let i=0;i<3;i++){
      const angle=i*2*Math.PI/3;
      const pin=(r:number,h:number)=>({x:station.x+Math.sin(angle)*r,y:mast.position.y+h,z:station.z+Math.cos(angle)*r});
      this.solids.push(capsuleCollider('luna2-tripod-'+i,pin(1.26,.06),pin(.13,1.84),.108));
    }
    mergeStaticMeshes(wreck);
  }
  /** Resting shape of buildDrop. The landing column also resolves a save inside the hull. */
  landedCargo(){
    const {x,z,id}=this.drop;
    const y=terrainHeight(x,z);
    const center=(h:number)=>({x,y:y+h,z});
    const bodies=[
      capsuleCollider(id+'-body',center(.39),center(.7),.94),
      capsuleCollider(id+'-cap',center(1),center(1.55),.62),
    ];
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2+Math.PI/4;
      const pin=(r:number,h:number)=>({x:x+r*Math.sin(angle),y:y+h,z:z+r*Math.cos(angle)});
      bodies.push(capsuleCollider(id+'-leg-'+i,pin(1.31,.08),pin(.72,.92),.115),
        sphereCollider(id+'-foot-'+i,pin(1.31,.03),.2));
    }
    return {bodies,top:{id,x,z,radius:.7,top:y+2.16}};
  }

  update(time:number,x:number,z:number,read:boolean,dropAge:number){
    this.root.visible=true;
    this.wreck.visible=Math.hypot(x-this.rx.x,z-this.rx.z)<108;
    this.antenna.parent!.visible=Math.hypot(x-this.station.x,z-this.station.z)<108;
    this.light.color.setHex(read?0x66edcf:Math.sin(time*5)>0?0xff5200:0xffd482);
    this.antenna.rotation.y=.7*Math.sin(time*.35);
    this.pod.visible=dropAge>=0 && Math.hypot(x-this.drop.x,z-this.drop.z)<114;
    if(this.pod.visible){
      const u=Math.max(0,1-dropAge/7);
      this.pod.position.set(this.drop.x+u*11,terrainHeight(this.drop.x,this.drop.z)+42*u*u,this.drop.z);
      this.pod.rotation.z=u*.24;
      this.flare.visible=u>0;
      this.flare.scale.y=.68+.21*Math.sin(time*23);
    }
  }
  dispose(){this.map.dispose();}
}
