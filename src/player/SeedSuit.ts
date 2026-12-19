import {BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial} from 'three';
import {suitParts} from './SuitMesh.ts';

export class SeedSuit {
  readonly visor=new MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x67431a,emissive:0x321404});
  private shoot=new Group();
  private flower=new Group();
  readonly emblem=new Group();
  mount(torso:Group,helmet:Group,accent:number,explorer:boolean,limbs:Record<string,Group[]>){
    const colors:Record<string,number>={shell:0xffefd1,ink:0x182739,trim:accent,brass:0xffaf37,sea:0x105661,light:0xfffbd9,mint:0x5affdf,lime:0xbfff51,glass:0x86fff7};
    const cloth=new MeshPhongMaterial({vertexColors:true,specular:0x161210,shininess:15});
    const glow=new MeshBasicMaterial({vertexColors:true});
    const glass=new MeshPhongMaterial({transparent:true,opacity:.14,depthWrite:false,vertexColors:true,shininess:40});
    const groups:Record<string,Group>={torso,helmet,shoot:this.shoot,flower:this.flower,seed:torso};
    torso.add(this.shoot,this.flower);
    for(const [joint,key,coords,indices] of suitParts){
      if(!explorer && (joint==='shoot'||joint==='flower'||joint==='seed'))continue;
      const geometry=new BufferGeometry();
      const rgb:number[]=[];
      const color=new Color(colors[key]??0xffffff);
      for(let i=1;i<coords.length;i+=3){
        if(key==='lens'){
          const y=coords[i]!;
          color.set(explorer?0x381531:0x10152f).lerp(new Color(explorer?0xff9816:0x29aec6),Math.min(1,Math.abs(y+.055)*4.4));
        }
        rgb.push(color.r,color.g,color.b);
      }
      geometry.setAttribute('position',new Float32BufferAttribute(coords,3));
      geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const m=new Mesh(geometry,key==='lens'?this.visor:key==='glass'?glass:['light','lime','mint'].includes(key)?glow:cloth);
      m.castShadow=m.material===cloth;
      const pair=limbs[joint];
      if(pair){pair[0]!.add(m);pair[1]!.add(m.clone());}
      else groups[joint]!.add(m);
    }
    this.setStage(0);
  }
  setStage(stage:number){
    this.shoot.visible=this.emblem.visible=stage>=1;
    this.flower.visible=stage>=2;
    this.emblem.scale.setScalar(stage>=2?1.22:1);
  }
}
