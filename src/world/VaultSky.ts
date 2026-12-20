import {
  BackSide, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, Points, PointsMaterial, SphereGeometry,
  TorusGeometry, type Scene,
} from 'three';
import {createRandom, smoothstep} from '../utils/math.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

/** The distant ruins are outside the walkable disc and the orbit camera. */
export function buildVaultSky(scene:Scene, variant:'wing'|'spine'|'eater') {
  const wing = variant === 'wing', nest = variant === 'eater';
  const random = createRandom(191);
  const ruins = new Group();
  const horizon = new Color(wing ? 0x347f98 : nest ? 0x663453 : 0xb45955);
  const zenith = new Color(wing ? 0x141636 : nest ? 0x0b071c : 0x271337);
  const abyss = new Color(wing ? 0x081734 : 0x120d24);
  const dome = new SphereGeometry(155,48,32);
  const vertices = dome.getAttribute('position');
  const colors:number[] = [];
  const tint = new Color();
  for (let i=0; i<vertices.count; i++) {
    const y = vertices.getY(i)/155;
    tint.copy(horizon).lerp(y>0 ? zenith : abyss, smoothstep(0,0.78,Math.abs(y)));
    colors.push(tint.r,tint.g,tint.b);
  }
  dome.setAttribute('color',new Float32BufferAttribute(colors,3));
  scene.add(new Mesh(dome,new MeshBasicMaterial({vertexColors:true,side:BackSide})));

  const stars:number[] = [];
  for(let i=0;i<1700;i++){
    const y=random()*2-1, a=random()*Math.PI*2;
    const r=Math.sqrt(1-y*y)*138;
    stars.push(Math.sin(a)*r,y*138,Math.cos(a)*r);
  }
  const dust=new BufferGeometry();
  dust.setAttribute('position',new Float32BufferAttribute(stars,3));
  scene.add(new Points(dust,new PointsMaterial({size:1.55,sizeAttenuation:false,color:0xbfc7eb})));

  const stone = new MeshLambertMaterial({color:wing?0x254065:0x392843, flatShading:true});
  const trim = new MeshBasicMaterial({color:wing?0x7ef5f1:0xffba70});
  const base = new CylinderGeometry(1,0.14,1,6);
  const slab = new CylinderGeometry(1,1,1,6);
  const column = (x:number,y:number,z:number,r:number,h:number,cap=false) => {
    const body=new Mesh(cap?slab:base,cap?trim:stone);
    body.position.set(x,y-h/2,z);
    body.scale.set(r,h,r);
    ruins.add(body);
  };
  // Stepped clusters descend into the void. Keep the centre clear for attacks.
  for(let i=0;i<36;i++){
    const a=i*2.4, distance=24+random()*42;
    const top=(random()-0.52)*34;
    const x=Math.sin(a)*distance, z=Math.cos(a)*distance;
    const r=1.4+random()*3;
    column(x,top,z,r,r*(1.6+random()*3));
    column(x,top+.04,z,r*.97,.12,true);
    for(let j=1;j<=3;j++) column(x+j*r*.54,top-j*1.5,z+j*.6,r*.43,r*1.6);
  }
  // Fractured orbital arcs, aligned with the nest entrance.
  for(let i=0;i<3;i++){
    const arc=new Mesh(new TorusGeometry(19,.22,6,36,1.74),trim);
    arc.position.set(0,14,-68);
    arc.rotation.z=i*Math.PI*2/3+.22;
    ruins.add(arc);
  }
  mergeStaticMeshes(ruins);
  scene.add(ruins);
}
