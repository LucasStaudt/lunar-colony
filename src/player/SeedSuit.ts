import {BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, MeshToonMaterial} from 'three';
import type {DamageResponse} from './DamageResponse.ts';
import {suitParts} from './SuitMesh.ts';
import {suitPartsLow} from './SuitMeshLow.ts';

export class SeedSuit {
  readonly visor=new MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x67431a,emissive:0x321404});
  private readonly surfaces: (MeshToonMaterial | MeshBasicMaterial | MeshPhongMaterial)[] = [];

  /** Screen-door alpha keeps the opaque suit depth-tested during the blink. */
  bindDamage(response: DamageResponse) {
    const flash = { get value() { return response.flash; } };
    const opacity = { get value() { return response.opacity; } };
    for (const material of this.surfaces) {
      material.customProgramCacheKey = () => 'moonhold-suit-impact-v1';
      material.onBeforeCompile = shader => {
        shader.uniforms.uImpact = flash;
        shader.uniforms.uVisibility = opacity;
        shader.fragmentShader = `uniform float uImpact;
          uniform float uVisibility;
          ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
          if (uVisibility < 1.0) {
            float noiseValue = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (noiseValue > uVisibility) discard;
          }
          vec3 tint = mix(vec3(1.0, 0.035, 0.012), vec3(1.0), smoothstep(0.42, 0.72, uImpact));
          outgoingLight = mix(outgoingLight, tint, smoothstep(0.0, 0.65, uImpact));
          #include <opaque_fragment>
        `);
      };
    }
  }

  private shoot=new Group();
  private flower=new Group();
  readonly emblem=new Group();
  mount(torso:Group,helmet:Group,accent:number,explorer:boolean,limbs:Record<string,Group[]>,light=!explorer){
    const colors:Record<string,number>={steel:0x526070,shell:0xffefd1,ink:0x182739,trim:accent,brass:explorer?0xf97828:accent,sea:0x182739,light:0xfffbd9,mint:0x5affdf,lime:0xbfff51,glass:0x86fff7};
    const cloth=new MeshToonMaterial({vertexColors:true});
    const glow=new MeshBasicMaterial({vertexColors:true});
    const glass=new MeshPhongMaterial({transparent:true,opacity:.14,depthWrite:false,vertexColors:true,shininess:40});
    this.surfaces.push(cloth, glow, this.visor, glass);
    const groups:Record<string,Group>={torso,helmet,shoot:this.shoot,flower:this.flower,seed:torso};
    torso.add(this.shoot,this.flower);
    // Up to seven people stand in Collins: the crew wears the light copy of the same suit.
    for(const [joint,key,coords,indices] of light?suitPartsLow:suitParts){
      const geometry=new BufferGeometry();
      const rgb:number[]=[];
      const color=new Color(key==='lens'?(explorer?0x261d2c:0x10152f):colors[key]??0xffffff);
      for(let i=0;i<coords.length;i+=3){
        rgb.push(color.r,color.g,color.b);
      }
      geometry.setAttribute('position',new Float32BufferAttribute(coords,3));
      geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const m=new Mesh(geometry,key==='lens'?this.visor:key==='glass'?glass:['light','lime','mint'].includes(key)?glow:cloth);
      m.castShadow=m.material===cloth;
      if(joint==='pocket'){
        limbs.thigh![1]!.add(m);
        continue;
      }
      const pair=limbs[joint];
      if(pair){pair[0]!.add(m);pair[1]!.add(m.clone());}
      else groups[joint]!.add(m);
    }
    this.setStage(0);
    return cloth;
  }
  setStage(stage:number){
    this.shoot.visible=this.emblem.visible=stage>=1;
    this.flower.visible=stage>=2;
    this.emblem.scale.setScalar(stage>=2?1.22:1);
  }
}
