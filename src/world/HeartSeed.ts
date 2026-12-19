import {Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, OctahedronGeometry, TorusGeometry} from 'three';

// Three golden sepals around the same green shard, from the memory to the tree.
export function heartSeed(){
  const root=new Group();
  const gem=new Mesh(new OctahedronGeometry(.43),new MeshPhongMaterial({color:0x65ffbe,emissive:0x12794b,flatShading:true}));
  gem.scale.y=1.62;
  root.add(gem);
  const light=new MeshBasicMaterial({color:0xffca58});
  const loop=new Mesh(new TorusGeometry(.49,.032,6,24),light);
  loop.rotation.x=1.13;
  root.add(loop);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    const petal=new Mesh(new OctahedronGeometry(.17),light);
    petal.scale.set(.6,1.95,.73);
    petal.position.set(.31*Math.sin(a),-.34,.31*Math.cos(a));
    petal.rotation.order='YXZ';
    petal.rotation.set(.7,a,0);
    root.add(petal);
  }
  return root;
}
