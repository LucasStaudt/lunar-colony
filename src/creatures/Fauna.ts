import {BufferGeometry,Color,Float32BufferAttribute,Group,Mesh,MeshPhongMaterial,type Material} from 'three';
import {fauna,pigments} from './FaunaMesh.ts';

const dusk:Record<string,number>={stone:0x533975,deep:0x261e46,sea:0xff8033,jade:0xffac2b,ice:0xac77cf};
const cache=new Map<string,BufferGeometry>();
// Concatenate Blender pieces by joint. Animated eyes keep their own material.
function geometry(part:string,rare:boolean,eyes:boolean){
  const key=part+Number(rare)+Number(eyes);
  const hit=cache.get(key);
  if(hit)return hit;
  const pos:number[]=[],rgb:number[]=[],indices:number[]=[];
  for(const [pigment,coords,faces] of fauna[part]!){
    if((pigment==='iris')!==eyes)continue;
    const color=new Color((rare?dusk[pigment]:undefined)??pigments[pigment]!);
    const offset=pos.length/3;
    for(let i=0;i<coords.length;i+=3){
      pos.push(coords[i]!*.001,coords[i+1]!*.001,coords[i+2]!*.001);
      rgb.push(color.r,color.g,color.b);
    }
    for(const i of faces)indices.push(i+offset);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  if(!eyes)geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  cache.set(key,geo);
  return geo;
}
export function faunaPart(parent:Group,part:string,eye?:Material,rare=false){
  const shell=new Mesh(geometry(part,rare,false),new MeshPhongMaterial({vertexColors:true,shininess:19,specular:0x242332}));
  shell.castShadow=true;
  parent.add(shell);
  if(eye)parent.add(new Mesh(geometry(part,false,true),eye));
  return shell;
}
export function keeperBody(parent:Group,eye:Material){
  faunaPart(parent,'keeper');
  const gaze=new Mesh(geometry('gaze',false,true),eye);
  parent.add(gaze);
  const roots:Mesh[]=[];
  const material=new MeshPhongMaterial({vertexColors:true,shininess:13});
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    const root=new Mesh(geometry('root',false,false),material);
    root.position.set(.75*Math.sin(a),-1,.55*Math.cos(a));
    root.userData.noMerge=true;
    parent.add(root);
    roots.push(root);
  }
  return {gaze,roots};
}

export function mandibles(parent:Group){
  return [-1,1].map(side=>{
    const jaw=new Group();
    jaw.position.set(1.23*side,-.18,1.13);
    faunaPart(jaw,side===1?'jawR':'jawL');
    parent.add(jaw);
    return jaw;
  });
}
