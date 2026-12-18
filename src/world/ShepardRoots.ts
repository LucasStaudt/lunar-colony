import {BufferGeometry,CatmullRomCurve3,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,SphereGeometry,TorusGeometry,TubeGeometry,Vector3,type Material} from 'three';
import {bar,drum,enamel,navy,rust,shell,steel,windowLight,nameplate} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

export function vine(g:Group,mat:Material,radius:number,...points:number[][]){
  const path=new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(x,y,z)));
  g.add(new Mesh(new TubeGeometry(path,14,radius,6,false),mat));
}
function petalGeometry(length:number,width:number,rise:number){
  const data:number[]=[],index:number[]=[];
  for(let j=0;j<=14;j++){
    const v=j/14,s=Math.sin(Math.PI*v);
    for(let i=0;i<=6;i++){
      const u=i/3-1;
      data.push(width*u*(.04+Math.pow(s,.7)),rise*v+.46*s+.21*u*u*s+.09*Math.cos(2*Math.PI*v),length*v);
      if(j&&i){
        const k=j*7+i;
        index.push(k-8,k-1,k,k-8,k,k-7);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(data,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

// Blades grow from the collar of a hollow root. The south lip stays low for entry.
export function bloomModel(g:Group){
  const leaf=new MeshLambertMaterial({color:0x128477,side:DoubleSide});
  const coral=new MeshLambertMaterial({color:0xf25465,side:DoubleSide});
  const saffron=new MeshLambertMaterial({color:0xffb139,side:DoubleSide});
  const light=new MeshBasicMaterial({color:0x7effe4});
  const gold=new MeshBasicMaterial({color:0xffdb81});
  for(let i=0;i<24;i++){
    const layer=i%3,a=i*Math.PI/12;
    const height=(layer===0?.28:layer===1?1.13:1.73)*(.72-.45*Math.cos(a));
    const len=[2.28,1.65,1.04][layer]!;
    const b=new Group();g.add(b);
    b.rotation.y=a;
    b.position.set(.69*Math.sin(a),.06+layer*.09,.69*Math.cos(a));
    const blade=new Mesh(petalGeometry(len,[.73,.62,.46][layer]!,height),[leaf,coral,saffron][layer]);
    b.add(blade);
    const curve=[];
    for(let k=0;k<7;k++){
      const v=k/6;
      curve.push([0,.025+height*v+.46*Math.sin(Math.PI*v)+.09*Math.cos(2*Math.PI*v),len*v]);
    }
    vine(b,layer?gold:light,.017,...curve);
    if(layer===2){
      const h=height+.48;
      vine(b,leaf,.034,[0,0,0],[0,h*.64,.24],[0,h,.52]);
      const tip=new Mesh(new SphereGeometry(.095,9,6),light);
      tip.position.set(0,h,.52);tip.scale.y=1.62;b.add(tip);
    }
    // Bake the radial arrangement so the entire flower batches by material.
    b.updateMatrix();
    for(const child of [...b.children]){
      child.applyMatrix4(b.matrix);g.add(child);
    }
    g.remove(b);
  }
  const mouth=new Mesh(new SphereGeometry(.8,28,12),enamel(0x071627));
  mouth.position.y=.17;mouth.scale.y=.16;g.add(mouth);
  for(let j=0;j<3;j++){
    const rim=new Mesh(new TorusGeometry(.51+j*.13,.031,6,36),light);
    rim.position.y=.32+j*.055;rim.rotation.x=Math.PI/2;g.add(rim);
  }
  mergeStaticMeshes(g);
}
export function ruinedDrill(g:Group){
  bar(g,navy,0,.24,0,3,.55,1.9);
  for(const side of [-1,1]){
    bar(g,steel,side*1.26,.48,0,.36,.69,2.41);
    for(let j=-2;j<=2;j++)bar(g,rust,side*1.26,.86,j*.47,.4,.09,.26);
    bar(g,rust,side*.62,1.72,0,.2,2.87,.31).rotation.z=-.18;
  }
  bar(g,shell,0,1.1,0,1.98,1.19,1.36);
  drum(g,steel,.39,2.37,0,.53,1.82);
  drum(g,rust,.4,2.37,0,.56,.8);
  bar(g,windowLight,-.79,1.44,.74,.21,.21,.21);
  const map=nameplate(g,'COLLINS  07',1.42,0,1.11,.71);
  mergeStaticMeshes(g);
  return map;
}
