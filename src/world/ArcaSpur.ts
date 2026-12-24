import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { palette } from '../rendering/palette.ts';
import { mapModel } from './models/mapModel.ts';
import { terrainHeight } from './terrainHeight.ts';
import { sphereCollider, capsuleCollider, type ColumnCollider } from './collision.ts';

// Each rise after the first shelf is higher than an ordinary lunar jump.
// The side route rejoins the open basin anywhere along its length.
export const shelves = [
  {id:'arca-ledge', x:-30, z:-25, radius:2.55, top:4.1},
  {id:'arca-spine', x:-36, z:-23, radius:2.25, top:8.05},
  {id:'arca-reserve', x:-41, z:-28, radius:2.65, top:12},
] as const satisfies readonly ColumnCollider[];

export const reserve = shelves[2];
export const reserveBonus = 20;
export const tank = {x:reserve.x-1.23, z:reserve.z-.65};

/** Lumps of the outcrop: x, z, y, radius. Changing them means rebuilding the model (tools/blender). */
export const crags = [
  [-47.7,-31.6,8.1,5.6],[-45.2,-29.6,10.7,3.4],[-43.4,-32.8,8.3,4.6],
  [-46,-25,7.9,4.3],[-43.3,-23.5,7.1,3.5],[-39,-31.3,6.6,3.8],
  [-39.6,-20.1,5.1,4.1],[-35.9,-19.8,4.5,3.1],[-33.1,-26.8,2.2,2.3],
  [-30.4,-27.5,1.4,2.1],[-31,-22.5,1,1.86],[-28.6,-22.6,.68,1.24],
  [-42.8,-26.6,11.6,.82],[-40.8,-30,11.64,.64],[-36.4,-21.4,7.73,.64],
] as const;
/** Origin of the sculpted outcrop. */
export const cragAt = {x:-38,z:-26} as const;

export function arcaSpur() {
  const root = new Group();
  const orange = toon(palette.orange), cream = toon(palette.cream);
  const plate = (x:number,y:number,z:number,w:number,h:number,d:number,mat:typeof orange) => {
    const m=new Mesh(new BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    root.add(m);
    return m;
  };
  // One sculpted piece (tools/blender): a spine of ejecta around the three
  // treads. The spheres and columns below are what the player really touches.
  const rock=mapModel('crag');
  rock.position.set(cragAt.x,terrainHeight(cragAt.x,cragAt.z),cragAt.z);
  root.add(rock);
  const rocks=crags.map(([x,z,y,r],i)=>sphereCollider('arca-crag-'+i,{x,y,z},r*.94));
  const camera = shelves.map(({id,x,z,top,radius},i)=>{
    // A bent, striped piece of the transport folded over the rim.
    const shard=plate(x+radius-.55,top+.045,z+.24,1.04,.08,.53,orange);
    shard.rotation.y=.42*i-.24;
    plate(x+radius-.54,top+.093,z+.24,.16,.022,.52,cream).rotation.y=shard.rotation.y;
    return capsuleCollider(id+'-camera',{x,y:terrainHeight(x,z)-radius*1.6,z},{x,y:top-radius,z},radius);
  });

  const {root: bottle,solid,lamp}=airCylinder('arca-tank',tank.x,reserve.top,tank.z);
  root.add(bottle);
  mergeStaticMeshes(root);
  let recovered=false;
  return {root,camera,solid,rocks,update(done:boolean){
    if(done===recovered)return;
    recovered=done;
    lamp.color.setHex(done?0x30515b:0x6fffe3);
  }};
}

/** The lit collar that says "air here", the same on every bottle. */
export const airCollar = () => new CylinderGeometry(.322,.322,.09,20);
export const airCollarHeight = 1.06;

export function airCylinder(id:string,x:number,y:number,z:number){
  const root = new Group();
  const lamp = new MeshBasicMaterial({color:0x6fffe3});
  const bottle = mapModel('air-tank');
  bottle.position.set(x,y,z);
  const led = new Mesh(airCollar(),lamp);
  led.position.set(x,y+airCollarHeight,z);
  root.add(bottle,led);
  const solid=capsuleCollider(id,{x,y:y+.35,z},{x,y:y+1.25,z},.4);
  mergeStaticMeshes(root);
  return {root,solid,lamp};
}
