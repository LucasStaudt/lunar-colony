import { Group, Mesh, MeshBasicMaterial, OctahedronGeometry, Vector3, type Material } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { toon } from '../rendering/toon.ts';
import { garden } from '../progression/garden.ts';
import { core } from '../progression/archive.ts';
import { terrainHeight } from './terrainHeight.ts';
import { Facets, type RockSkin } from './brokenRock.ts';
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
  private crystal=toon(0xffffff,{vertexColors:true,emissive:0x8a6fc4,emissiveIntensity:0});
  private glow=0;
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
  /**
   * Yaping (rebuilt 23/12): crystals that grew out of the ground in tufts, each
   * one bent towards the middle of the bowl. That is where the Nari left their
   * voice, and where the player has to go. They light up from inside once the
   * three prisms carry the call; until then they are only smoky stone.
   */
  private yaping(group:Group){
    const f=new Facets(70);
    const smoky:RockSkin={deep:0x463b57,fresh:0xb9accb,dust:0xa3a199};
    const crust:RockSkin={deep:0x55524f,fresh:0x86827b,dust:0xa3a199};
    for(const [a,size] of [[.2,5.6],[1.85,4.4],[2.7,7.4],[3.9,4.6],[5.45,6.6]] as const){
      const grow=(da:number,r:number,h:number,girth:number,lean:number,away:number)=>{
        const angle=a+da;
        const base=surface(core,r*Math.cos(angle),r*Math.sin(angle));
        const side=away+f.pick(-.07,.07);
        const axis=new Vector3(-lean*Math.cos(angle)-side*Math.sin(angle),1,-lean*Math.sin(angle)+side*Math.cos(angle)).normalize();
        f.crystal(base,axis,h,girth,smoky);
        if(h>1.3)this.solids.push(capsuleCollider('yaping-'+this.solids.length,base,base.clone().addScaledVector(axis,h-girth*1.3),girth*.84));
      };
      grow(0,12.2,size,size*.135,.3,0);
      grow(-.1,12.5,size*.66,size*.105,.42,-.24);
      grow(.11,12,size*.5,size*.095,.5,.3);
      grow(.03,13.4,size*.42,size*.1,.12,.1);
      for(let i=0;i<9;i++){
        const u=(i-4)/4;
        grow(u*.21+f.pick(-.02,.02),11.6+f.pick(-.9,2.2),size*f.pick(.1,.24),size*f.pick(.035,.06),f.pick(.35,.9),u*.75+f.pick(-.2,.2));
      }
      // The ground they broke open on the way up.
      for(let i=0;i<8;i++){
        const angle=a+(i-3.5)*.062+f.pick(-.02,.02),s=f.pick(.28,.78);
        const p=surface(core,(12.2+(i%2?1.7:-1.3)+f.pick(-.4,.4))*Math.cos(angle),(12.2+(i%2?1.7:-1.3)+f.pick(-.4,.4))*Math.sin(angle));
        p.y+=s*.08;
        f.block(p,s*1.4,s*.6,s,angle,crust,.55);
      }
    }
    const mesh=new Mesh(f.build(),this.crystal);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  update(x:number,z:number,time:number,play:(cue:SoundCue)=>void,awake:boolean){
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
    this.glow+=((awake?1:0)-this.glow)*.03;
    this.crystal.emissiveIntensity=this.glow*(.34+.1*Math.sin(time*1.7));
  }
}
