import {
  Group,Mesh,MeshBasicMaterial,DoubleSide,RingGeometry,SphereGeometry,Color,Float32BufferAttribute,
  AdditiveBlending, type Vector3
} from 'three';

/** A striped gas giant with a painted terminator and separate near/far rings. */
export function gasGiant(radius:number,direction:Vector3,ice=false){
  const group=new Group();
  const body=new SphereGeometry(1,48,40);
  const p=body.getAttribute('position'),rgb:number[]=[];
  const a=new Color(ice?0x2b6aa6:0xc25459),b=new Color(ice?0x98eddc:0xffcf83);
  const shadow=new Color(0x10112e),color=new Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const band=y+.024*Math.sin(5*x+z*3);
    const light=Math.min(1,Math.max(0,.34-x*.81+y*.49+z*.25));
    color.copy(a).lerp(b,.53+.28*Math.sin(17*band)+.14*Math.cos(51*band)).lerp(shadow,1-light);
    rgb.push(color.r,color.g,color.b);
  }
  body.setAttribute('color',new Float32BufferAttribute(rgb,3));
  group.add(new Mesh(body,new MeshBasicMaterial({vertexColors:true,fog:false})));
  for(const [inner,outer,alpha] of [[1.17,1.39,.33],[1.42,1.73,.71],[1.82,1.86,.48]] as const){
    const ring=new Mesh(new RingGeometry(inner,outer,96),new MeshBasicMaterial({
      color:ice?0xaceeff:0xffdeaf,side:DoubleSide,transparent:true,opacity:alpha,
      depthWrite:false,fog:false,blending:AdditiveBlending
    }));
    ring.rotation.x=1.24;
    ring.material.forceSinglePass=true;
    group.add(ring);
  }
  group.position.copy(direction).normalize().multiplyScalar(radius);
  group.lookAt(0,0,0);
  group.rotateZ(ice?.31:-.34);
  group.scale.setScalar(radius*.093);
  return group;
}
