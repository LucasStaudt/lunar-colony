import { Group, Mesh, MeshBasicMaterial, CylinderGeometry, OctahedronGeometry, Vector3, type Material } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { garden } from '../progression/garden.ts';
import { core } from '../progression/archive.ts';
import { terrainHeight } from './terrainHeight.ts';
import { capsuleCollider, type CapsuleCollider } from './collision.ts';
import { vine } from './ShepardRoots.ts';
import type { SoundCue } from '../audio/sounds.ts';

type Point = {x:number,z:number};
function surface(p:Point,dx:number,dz:number){
  const x=p.x+dx,z=p.z+dz;
  return new Vector3(x,terrainHeight(x,z),z);
}

// Leave the chimes, mirrors and approaches through the middle of both bowls clear.
export class SignalLands {
  readonly root=new Group();
  readonly solids:CapsuleCollider[]=[];
  private foliage=new MeshBasicMaterial({color:0x88ffae});
  private facets=new MeshBasicMaterial({color:0xdabaff});
  private sites=[
    {at:garden,view:new Group(),cue:'rootBreath' as const,inside:false},
    {at:core,view:new Group(),cue:'prismChime' as const,inside:false},
  ];
  constructor(){
    this.root.userData.noMerge=true;
    this.shepard(this.sites[0]!.view);
    this.yaping(this.sites[1]!.view);
    for(const {view} of this.sites){
      mergeStaticMeshes(view);
      this.root.add(view);
    }
  }
  private branch(group:Group,mat:Material,r:number,path:Vector3[]){
    vine(group,mat,r,...path.map(p=>p.toArray()));
    for(let i=1;i<path.length;i++){
      this.solids.push(capsuleCollider('root-rib-'+this.solids.length,path[i-1]!,path[i]!,r));
    }
  }
  private shepard(group:Group){
    const bark=toon(0x135047), moss=toon(0x28b581);
    const bud=new OctahedronGeometry(1);
    const blush=toon(0xec6955),jade=toon(0x389863);
    const blade=(p:Vector3,dir:Vector3,width:number,mat:Material)=>{
      const part=new Mesh(bud,mat);
      part.position.copy(p).addScaledVector(dir,.5);
      part.scale.set(width,dir.length()*.5,width*.54);
      part.quaternion.setFromUnitVectors(new Vector3(0,1,0),dir.normalize());
      group.add(part);
    };
    for(const [angle,span,height] of [[-.5,6,8],[1.26,4,5.5],[3.1,5,7],[4.1,3,3.6]] as const){
      const c=Math.cos(angle),s=Math.sin(angle);
      const path:Vector3[]=[];
      for(let i=0;i<=8;i++){
        const u=i/4-1, r=11+1.7*Math.sin(i*.66);
        const p=surface(garden,c*r-s*u*span,s*r+c*u*span);
        p.y+=height*(1-u*u)-.38;
        path.push(p);
        if(i>1&&i<7){
          const reach=.45+.37*Math.cos(i*3+angle);
          const end=p.clone().add(new Vector3(0,-.66-reach,0));
          vine(group,moss,.055,p.toArray(),[p.x+.12,p.y-.55,p.z],end.toArray());
          blade(end,new Vector3(0,-.65,0),.21,this.foliage);
          for(const sign of [-1,1]){
            blade(end,new Vector3(sign*.34*c,-.45,sign*.34*s),.16,blush);
          }
        }
      }
      this.branch(group,bark,.56,path);
      vine(group,moss,.19,...path.map((p,i)=>[p.x+c*.52*Math.cos(i),p.y+.44*Math.sin(i),p.z+s*.52*Math.cos(i)]));
      for(const sign of [-1,1]){
        const tip=path[sign>0?8:0]!;
        const shoot=path[sign>0?7:1]!;
        for(let j=-2;j<=2;j++){
          const a=angle+j*.7;
          blade(shoot,new Vector3(1.34*Math.cos(a),1.15+.72*Math.cos(j),1.34*Math.sin(a)),.38,j===0?moss:jade);
        }
        const toe=surface(garden,c*8-s*sign*span,s*8+c*sign*span);
        this.branch(group,moss,.32,[tip,tip.clone().lerp(toe,.5).add(new Vector3(0,.65,0)),toe]);
      }
    }
  }
  private yaping(group:Group){
    const violet=toon(0x8154c6),deep=toon(0x432f73);
    const shaft=new CylinderGeometry(.72,1,1,5);
    const tip=new CylinderGeometry(0,.72,1,5);
    const vertices=tip.getAttribute('position');
    for(let i=0;i<vertices.count;i++){
      if(vertices.getY(i)>0)vertices.setX(i,.48);
    }
    tip.computeVertexNormals();
    const band=new CylinderGeometry(.735,.76,.14,5);
    for(const [a,size] of [[.2,6],[1.85,4.8],[2.7,8],[3.9,5],[5.45,7.4]] as const){
      for(let i=-1;i<=1;i++){
        const angle=a+i*.13;
        const base=surface(core,12*Math.cos(angle),12*Math.sin(angle));
        base.y-=.4;
        const axis=new Vector3(-i*.39*Math.sin(a)+.14,1,i*.39*Math.cos(a)).normalize();
        const h=size*(i===0?1:i<0?.57:.39),r=i===0?.96:.57;
        // Low splinters share the footprint of the parent crystal.
        for(let k=0;k<4;k++){
          const a=k*1.57+angle;
          const splinter=new Mesh(new OctahedronGeometry(1),k%2?violet:deep);
          splinter.position.copy(base).add(new Vector3(.65*r*Math.cos(a),.58,.65*r*Math.sin(a)));
          splinter.scale.set(.54*r,1.16+.38*Math.sin(a),.61*r);
          splinter.rotation.set(.27*Math.sin(a),a,-.25*Math.cos(a));
          group.add(splinter);
        }
        const part=(geo:CylinderGeometry,mat:Material,y:number,length:number)=>{
          const mesh=new Mesh(geo,mat);
          mesh.position.copy(base).addScaledVector(axis,y);
          mesh.scale.set(r,length,r);
          mesh.quaternion.setFromUnitVectors(new Vector3(0,1,0),axis);
          group.add(mesh);
        };
        part(shaft,i===0?violet:deep,h*.4,h*.8);
        part(tip,i===0?deep:violet,h*.95,h*.3);
        part(band,this.facets,h*.795,1);
        if(i===0)part(band,this.facets,h*.74,.45);
        this.solids.push(capsuleCollider('yaping-'+this.solids.length,base,base.clone().addScaledVector(axis,h-r*.54),r*.83));
      }
    }
  }
  update(x:number,z:number,time:number,play:(cue:SoundCue)=>void){
    for(const site of this.sites){
      const d=Math.hypot(x-site.at.x,z-site.at.z);
      site.view.visible=d<128;
      if(d>46)site.inside=false;
      if(d<28&&!site.inside){
        site.inside=true;
        play(site.cue);
      }
    }
    this.foliage.color.setRGB(.21,.8+.2*Math.sin(time*1.65),.36);
    this.facets.color.setRGB(.72,.46+.14*Math.sin(time*2.6),1);
  }
}
