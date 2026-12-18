import {BoxGeometry,CanvasTexture,CylinderGeometry,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,PlaneGeometry,SRGBColorSpace,TorusGeometry,type Material,type BufferGeometry,type Object3D} from 'three';
import {mergeStaticMeshes} from './mergeStatic.ts';

export const enamel=(color:number)=>new MeshLambertMaterial({color,flatShading:true});
export const lit=(color:number)=>new MeshBasicMaterial({color});
export const shell=enamel(0xf6e6c9), rust=enamel(0xe2642a), navy=enamel(0x173445), steel=enamel(0x678597), windowLight=lit(0xffcc72),cyan=lit(0x77ffe1);
export function piece(parent:Object3D,geo:BufferGeometry,mat:Material,x:number,y:number,z:number){
  const m=new Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
export function bar(g:Object3D,m:Material,x:number,y:number,z:number,w:number,h:number,d:number){
  return piece(g,new BoxGeometry(w,h,d),m,x,y,z);
}
export function drum(g:Object3D,m:Material,x:number,y:number,z:number,r:number,len:number){
  const p=piece(g,new CylinderGeometry(r,r,len,16),m,x,y,z);
  p.rotation.z=Math.PI/2;
  return p;
}
export function nameplate(g:Object3D,text:string,w:number,x:number,y:number,z:number){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=112;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#112c3b';c.fillRect(0,0,512,112);
  c.fillStyle='#ffe8be';c.textAlign='center';c.font='bold 100px sans-serif';c.fillText(text,256,92);
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;
  piece(g,new PlaneGeometry(w,w*112/512),new MeshBasicMaterial({map:texture}),x,y,z);
  return texture;
}
export function buildArk(ark:Group,landed=false){
  drum(ark,navy,0,0,0,.58,11.4);
  drum(ark,shell,.75,0,0,1.42,5.7);
  for(const x of [-2.1,-1.82,3.27,3.6])drum(ark,rust,x,0,0,1.46,.19);
  for(let i=0;i<9;i++)bar(ark,windowLight,-1.35+i*.526,.69,1.25,.31,.19,.08);
  drum(ark,steel,4.15,0,0,1.1,.92);
  drum(ark,navy,4.85,0,0,.83,.56);
  drum(ark,shell,5.23,0,0,.73,.28);
  drum(ark,cyan,5.45,0,0,.39,.17);
  const cells=enamel(0x365890);
  const wings=new Group();ark.add(wings);
  if(landed)wings.rotation.x=Math.PI/2;
  for(const sign of [-1,1]){
    bar(wings,steel,-3.35,sign*2.8,0,.23,5.6,.24);
    for(let j=0;j<4;j++){
      const y=sign*(2.15+j*1.24);
      bar(wings,navy,-3.35,y,0,3.76,1.21,.12);
      for(let k=0;k<6;k++)bar(wings,cells,-4.88+.615*k,y,.075,.55,1.09,.055);
      bar(wings,steel,-3.35,y,.11,3.7,.028,.03);
    }
    drum(ark,shell,-4.7,.55*sign,0,.53,1.96);
    drum(ark,navy,-5.87,.55*sign,0,.46,.47);
    drum(ark,cyan,-6.13,.55*sign,0,.36,.08);
    bar(ark,rust,2.6,sign*1.56,0,.11,.85,.11);
    bar(ark,cyan,2.6,sign*2,0,.17,.15,.15);
  }
  piece(ark,new TorusGeometry(2.03,.135,8,36),rust,-.82,0,0).rotation.y=Math.PI/2;
  const map=nameplate(ark,'LUNA-1',2.9,1.17,-.1,1.46);
  mergeStaticMeshes(ark);
  return map;
}

export function buildDrop(g:Group){
  piece(g,new CylinderGeometry(.65,.97,1.42,8),shell,0,1,0);
  piece(g,new CylinderGeometry(.98,.98,.34,8),rust,0,.33,0);
  piece(g,new CylinderGeometry(.51,.66,.36,8),navy,0,1.86,0);
  piece(g,new CylinderGeometry(.34,.34,.12,8),cyan,0,2.1,0);
  for(let i=0;i<4;i++){
    const leg=new Group();g.add(leg);leg.rotation.y=i*Math.PI/2+Math.PI/4;
    bar(leg,navy,0,.47,1,.13,1.12,.14).rotation.x=-.61;
    bar(leg,steel,0,.04,1.31,.44,.1,.39);
    bar(leg,cyan,0,.81,.88,.28,.12,.09);
  }
  bar(g,navy,0,1,.81,.86,.73,.09);
  bar(g,windowLight,0,1.13,.87,.55,.16,.06);
  mergeStaticMeshes(g);
}

