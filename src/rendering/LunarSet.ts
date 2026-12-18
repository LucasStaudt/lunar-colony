import {
  Color, DodecahedronGeometry, Float32BufferAttribute, InstancedMesh, Mesh,
  MeshLambertMaterial, Object3D, PlaneGeometry, type Scene,
} from 'three';
import { createRandom } from '../utils/math.ts';
import { palette } from './palette.ts';

/** A cratered relief for the two cutaways. The flight path is clear at the origin. */
export function lunarSet(scene: Scene, close: boolean) {
  const rand = createRandom(7102);
  const scale = close ? .085 : 1;
  const pits = [
    [-55,-34,29], [32,-47,42], [78,21,27], [-19,36,17],
    [-79,21,13], [9,24,7], [55,-6,7], [-8,-27,5],
  ] as const;
  const height = (x:number,z:number) => {
    let y = 1.38*Math.sin(x*.156+z*.18) + Math.cos(z*.32-x*.08) + .45*Math.sin(x*.35)*Math.sin(z*.41);
    y += 6*Math.sin(x*.057)*Math.cos(z*.07) + 3*Math.sin(z*.119+x*.073);
    for(const [cx,cz,r] of pits){
      const u = Math.hypot(x-cx,z-cz)/r;
      if(u<1.6) y+=r*(.185*Math.exp(-((u-1)**2)*29) - .22*Math.max(0,1-u*u));
    }
    const keep = close ? Math.max(0,Math.abs(z)-9,Math.abs(x)-42) : Math.hypot(x,z)-10;
    return y*Math.min(1,Math.max(0,keep)/18);
  };
  const ground = new PlaneGeometry(360,360,190,190).rotateX(-Math.PI/2);
  const pos = ground.getAttribute('position');
  const color = new Color();
  const shades = [];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)+rand()-.5, z=pos.getZ(i)+rand()-.5;
    const y=height(x,z);
    pos.setXYZ(i,x,y,z);
    color.setHex(close ? 0x687783 : palette.regolithMid).multiplyScalar(.86+.13*rand()+.016*y);
    shades.push(color.r,color.g,color.b);
  }
  ground.setAttribute('color',new Float32BufferAttribute(shades,3));
  ground.computeVertexNormals();
  const terrain = new Mesh(ground,new MeshLambertMaterial({vertexColors:true,flatShading:true}));
  terrain.scale.setScalar(scale);
  scene.add(terrain);
  const rocks = new InstancedMesh(new DodecahedronGeometry(1,0),new MeshLambertMaterial({flatShading:true}),610);
  const obj = new Object3D();
  let count=0;
  for(let i=0;i<610;i++){
    const x=(rand()-.5)*(close?135:245), z=(rand()-.5)*(close?78:195);
    if(close ? Math.abs(x)<43 && Math.abs(z)<10 : Math.abs(z)<4 && x>-20 && x<14) continue;
    const r=.2+rand()**6*2.8;
    obj.position.set(x,height(x,z)+r*.16,z);
    obj.scale.set(r*1.4,r*.74,r);
    obj.rotation.set(rand(),rand()*6,rand()*.6);
    obj.updateMatrix();
    rocks.setMatrixAt(count,obj.matrix);
    rocks.setColorAt(count++,color.setHex(rand()>.5?palette.basalt:palette.rock));
  }
  rocks.count=count;
  rocks.scale.setScalar(scale);
  scene.add(rocks);
  return rocks;
}

