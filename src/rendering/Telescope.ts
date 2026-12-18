import {
  CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial,
  PlaneGeometry, Scene, SRGBColorSpace, type PerspectiveCamera,
} from 'three';
import { disposeObject3D } from '../utils/dispose.ts';
import { drawGlyph } from './glyph.ts';
import { lunarSet } from './LunarSet.ts';
import { createRandom } from '../utils/math.ts';

/** Optical insert. Keep the three strokes on the same ground plane, with no console in front. */
export class Telescope {
  readonly scene = new Scene();
  private readonly rocks = lunarSet(this.scene, true);
  private readonly marks: Mesh<PlaneGeometry,MeshBasicMaterial>[] = [];

  constructor(){
    const light=new DirectionalLight(0xffe0b3,2.8);
    light.position.set(-6,2,2);
    this.scene.background=new Color(0x142533);
    this.scene.add(light,new HemisphereLight(0xc1e0ff,0x2a4156,.94));
    const rand=createRandom(1014);
    for(let i=0;i<3;i++){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=512;
      const c=canvas.getContext('2d')!;
      c.translate(256,256);
      c.scale(2,2);
      drawGlyph(c,i);
      // Break the edge into grains like the illuminated dust on the crater floor.
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<5500;j++)c.fillRect(rand()*236-118,rand()*236-118,rand()*1.6,rand()*1.6);
      const map=new CanvasTexture(canvas);
      map.colorSpace=SRGBColorSpace;
      const mark=new Mesh(new PlaneGeometry(2.13,2.13),new MeshBasicMaterial({map,transparent:true,depthWrite:false}));
      mark.rotation.x=-Math.PI/2;
      mark.position.set((i-1)*2.22,.035,i===1?.07:-.04);
      this.marks.push(mark);
      this.scene.add(mark);
    }
  }

  update(t:number,camera:PerspectiveCamera) {
    const u=Math.min(1,Math.max(0,(t-4.2)/1.45));
    const zoom=(1-u)**3;
    const distance=Math.max(4.7,6.6/camera.aspect)+zoom*3.8;
    camera.position.set(.14*Math.sin(t*.48)+zoom*1.5,distance,distance*.33);
    camera.lookAt(zoom*.7,0,.31);
    for(const [i,mark] of this.marks.entries()){
      const age=t-[5.7,6.62,8.28][i]!;
      mark.material.opacity=Math.max(0,Math.min(1,age*5));
      mark.material.color.setScalar(1.48+.72*Math.exp(-Math.abs(age-.23)*3)+.12*Math.sin(t*4+i));
    }
  }
  dispose() {
    for(const mark of this.marks) mark.material.map?.dispose();
    this.rocks.dispose();
    disposeObject3D(this.scene);
  }
}
