import { DodecahedronGeometry, BufferGeometry, Float32BufferAttribute, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, TorusGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { palette } from '../rendering/palette.ts';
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

export function arcaSpur() {
  const root = new Group();
  const stone = toon(0x98877e), shale = toon(0x6c6060), cap = toon(0xc8b8a0);
  const orange = toon(palette.orange), cream = toon(palette.cream);
  const plate = (x:number,y:number,z:number,w:number,h:number,d:number,mat:typeof stone) => {
    const m=new Mesh(new BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    root.add(m);
    return m;
  };
  // A tilted spine of ejecta joins the three treads. Its broken crown is
  // higher on the far side, so the salvage sits in a notch rather than on a pedestal.
  const blocks = [
    [-47.7,-31.6,8.1,5.6],[-45.2,-29.6,10.7,3.4],[-43.4,-32.8,8.3,4.6],
    [-46,-25,7.9,4.3],[-43.3,-23.5,7.1,3.5],[-39,-31.3,6.6,3.8],
    [-39.6,-20.1,5.1,4.1],[-35.9,-19.8,4.5,3.1],[-33.1,-26.8,2.2,2.3],
    [-30.4,-27.5,1.4,2.1],[-31,-22.5,1,1.86],[-28.6,-22.6,.68,1.24],
    [-42.8,-26.6,11.6,.82],[-40.8,-30,11.64,.64],[-36.4,-21.4,7.73,.64],
  ] as const;
  const rocks=blocks.map(([x,z,y,r],i)=>{
    const chunk=new Mesh(new DodecahedronGeometry(r),i%4===0?shale:i%3===0?cap:stone);
    chunk.position.set(x,y,z);
    chunk.rotation.set(.37+i*.79,i*.38,-.28-i*.02);
    chunk.scale.set(1.05,1.14,.98);
    chunk.castShadow=chunk.receiveShadow=true;
    root.add(chunk);
    return sphereCollider('arca-crag-'+i,{x,y,z},r*.94);
  });
  const camera = shelves.map(({id,x,z,top,radius},i)=>{
    const foot=terrainHeight(x,z)-radius*1.6;
    // Small angular chips break up the smooth rim but stay below ankle height.
    for(let k=0;k<14;k++){
      const a=k*2.4+i*1.89;
      const r=radius*(.58+.36*Math.abs(Math.cos(k*1.24)));
      const flake=new Mesh(new DodecahedronGeometry(.08+.075*(1+Math.sin(k*3.81))), k%4===1?shale:stone);
      flake.scale.set(1.36,.36,.88);
      flake.position.set(x+r*Math.cos(a),top+.012,z+r*Math.sin(a));
      flake.rotation.y=a;
      flake.receiveShadow=true;
      root.add(flake);
    }
    // Shattered slabs. A flat inner tread matches the physics, while the
    // fractured skirt widens into the hillside, especially on the west face.
    const sides=13;
    const rows=[0,.52,.82,1].map((level,j)=>Array.from({length:sides},(_,k)=>{
      const a=k*Math.PI*2/sides+.64*i;
      const dx=Math.cos(a),dz=Math.sin(a);
      const split=Math.sin(k*7.4+i*3.5);
      const apron=(1-level)*(.45+.52*(1-dx)+.23*split);
      const r=radius*(1.015+.106*split)+apron;
      const y=j===3 ? top : j===0 ? Math.min(foot,terrainHeight(x+dx*r,z+dz*r)-.42)
        : top-(j===1 ? 2.64 : .68)+.32*split+.25*dz;
      return [x+dx*r,y,z+dz*r];
    }));
    const faces:number[][]=[[],[],[]];
    for(let k=0;k<sides;k++){
      const n=(k+1)%sides;
      faces[0]!.push(x,top,z,...rows[3]![n]!,...rows[3]![k]!);
      for(let j=0;j<3;j++){
        const a=rows[j]![k]!, b=rows[j]![n]!, c=rows[j+1]![k]!, d=rows[j+1]![n]!;
        const face=faces[j===2 && k%3!==0 ? 0 : (k+i*2+j)%5===1 ? 2 : 1]!;
        face.push(...a,...c,...d,...a,...d,...b);
      }
    }
    faces.forEach((points,j)=>{
      const g=new BufferGeometry();
      g.setAttribute('position',new Float32BufferAttribute(points,3));
      g.computeVertexNormals();
      const slab=new Mesh(g,[cap,stone,shale][j]!);
      slab.castShadow=slab.receiveShadow=true;
      root.add(slab);
    });
    // A bent, striped piece of the transport folded over the rim.
    const shard=plate(x+radius-.55,top+.045,z+.24,1.04,.08,.53,orange);
    shard.rotation.y=.42*i-.24;
    plate(x+radius-.54,top+.093,z+.24,.16,.022,.52,cream).rotation.y=shard.rotation.y;
    return capsuleCollider(id+'-camera',{x,y:foot,z},{x,y:top-radius,z},radius);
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

export function airCylinder(id:string,x:number,y:number,z:number){
  const root = new Group();
  const orange = toon(palette.orange), cream = toon(palette.cream), ink = toon(palette.ink);
  const lamp = new MeshBasicMaterial({color:0x6fffe3});
  const drum = (x:number,y:number,z:number,r:number,h:number,mat:typeof cream,segments=12) => {
    const m=new Mesh(new CylinderGeometry(r,r,h,segments),mat);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    root.add(m);
    return m;
  };
  drum(x,y+.69,z,.39,1.38,cream);
  for(const h of [.16,1.23])drum(x,y+h,z,.416,.15,ink);
  drum(x,y+1.49,z,.14,.23,orange);
  const wheel=new Mesh(new TorusGeometry(.28,.046,5,12),orange);
  wheel.rotation.x=Math.PI/2;
  wheel.position.set(x,y+1.61,z);
  root.add(wheel);
  // One battery powers both the signal band and the oxygen symbol.
  const led=new Mesh(new CylinderGeometry(.401,.401,.1,12),lamp);
  led.position.set(x,y+1.05,z);
  root.add(led);
  for(const [w,h] of [[.36,.09],[.09,.4]] as const){
    const cross=new Mesh(new BoxGeometry(w,h,.045),lamp);
    cross.position.set(x+.38,y+.66,z);
    cross.rotation.y=Math.PI/2;
    root.add(cross);
  }
  const solid=capsuleCollider(id,{x,y:y+.35,z},{x,y:y+1.25,z},.4);
  mergeStaticMeshes(root);
  return {root,solid,lamp};
}
