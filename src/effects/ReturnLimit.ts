import {BufferGeometry,Float32BufferAttribute,LineBasicMaterial,LineSegments} from 'three';
import {worldData} from '../world/worldData.ts';
import {terrainHeight} from '../world/terrainHeight.ts';

// Suit overlay, only projected near the edge of the navigation network.
export class ReturnLimit{
  readonly root=new LineSegments(new BufferGeometry(),new LineBasicMaterial({
    color:0xffbb52,transparent:true,depthWrite:false
  }));
  private sector=Infinity;
  constructor(){
    this.root.visible=false;
    this.root.frustumCulled=false;
    this.root.geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array(33*12),3));
  }
  update(x:number,z:number,time:number,enabled:boolean){
    const radius=worldData.outerBoundsRadius;
    const gap=radius-Math.hypot(x,z);
    this.root.visible=enabled&&gap<28;
    if(!this.root.visible){this.sector=Infinity;return;}
    this.root.material.opacity=Math.min(1,(28-gap)/10)*(.79+.18*Math.sin(time*4));
    const sector=Math.round(Math.atan2(x,z)*radius/2);
    if(sector===this.sector)return;
    this.sector=sector;
    const pos=this.root.geometry.getAttribute('position');
    let k=0;
    for(let i=sector-16;i<=sector+16;i++){
      const a=i*2/radius,b=a+1.29/radius;
      const ax=radius*Math.sin(a),az=radius*Math.cos(a),bx=radius*Math.sin(b),bz=radius*Math.cos(b);
      const h=terrainHeight(ax,az)+.7;
      pos.setXYZ(k++,ax,h,az);
      pos.setXYZ(k++,bx,terrainHeight(bx,bz)+.7,bz);
      pos.setXYZ(k++,ax,h,az);
      pos.setXYZ(k++,ax,h+(i%4===0?1.1:.24),az);
    }
    pos.needsUpdate=true;
  }
}
