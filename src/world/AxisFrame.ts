import {BoxGeometry, Group, Mesh, MeshBasicMaterial, TorusGeometry, type Scene} from 'three';
import {axisRadius, quarterTurn} from '../progression/axis.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

/** Local X is the tangent of the cylinder. Local Y points into the vault. */
export function orient(frame:Group,angle:number) {
  frame.rotation.z=angle;
  frame.position.set(axisRadius*Math.sin(angle),axisRadius*(1-Math.cos(angle)),0);
}

export function axisFrames(scene:Scene) {
  const frames=[new Group(),new Group(),new Group()];
  const rails=new Group();
  const shell=new MeshBasicMaterial({color:0x3a4166});
  const light=new MeshBasicMaterial({color:0xffbe64});
  const violet=new MeshBasicMaterial({color:0xd7bcff});
  frames.forEach((frame,i)=>{
    orient(frame,i*quarterTurn);
    scene.add(frame);
    if(i===2)return;
    // Curved tracks show where gravity will take the player before Q is pressed.
    const z=4-i*14;
    for(const side of [-1,1]){
      const start=i*quarterTurn;
      for(const [material,thickness] of [[shell,.16],[violet,.048]] as const){
        const r=axisRadius+(material===shell?.15:0);
        const mesh=new Mesh(new TorusGeometry(r,thickness,6,36,quarterTurn),material);
        mesh.rotation.z=start-quarterTurn;
        mesh.position.set(0,axisRadius,z+side*1.9);
        rails.add(mesh);
      }
      for(let j=4;j<11;j++){
        const a=start+quarterTurn*j/14;
        const tick=new Mesh(new BoxGeometry(.15,.13,.46),light);
        tick.rotation.z=a;
        tick.position.set(axisRadius*Math.sin(a),axisRadius*(1-Math.cos(a)),z+side*1.9);
        rails.add(tick);
      }
    }
  });
  // Fixed vertical survey masts make the new orientation readable after a roll.
  for(const x of [-12,12])for(const z of [12,-3,-18]){
    const mast=new Mesh(new BoxGeometry(.34,22,.34),shell);
    mast.position.set(x,7.5,z);
    rails.add(mast);
    for(let j=0;j<5;j++){
      const mark=new Mesh(new BoxGeometry(.5,j===4?.75:.15,.5),j===4?light:violet);
      mark.position.set(x,4*j,z);
      rails.add(mark);
    }
  }
  mergeStaticMeshes(rails);
  scene.add(rails);
  return frames;
}
