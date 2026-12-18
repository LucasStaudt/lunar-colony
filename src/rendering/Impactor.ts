import {
  AdditiveBlending, Color, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';
import { createRandom } from '../utils/math.ts';
import { disposeObject3D } from '../utils/dispose.ts';

/** Earth radii in the planet's local frame. Separate from the gameplay showers. */
export class Impactor {
  readonly root = new Group();
  private readonly stone = new Group();
  private readonly age = { value: -8 };
  private readonly pieces: Mesh[] = [];

  constructor() {
    const rand = createRandom(7147);
    const geo = new IcosahedronGeometry(1,2);
    const pos = geo.getAttribute('position');
    const colors = [];
    const col = new Color();
    for(let i=0;i<pos.count;i++){
      // Displace coincident vertices together to keep a closed, irregular shell.
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const r=1+.14*Math.sin(5*x+2*y)*Math.cos(4*z)+.08*Math.cos(y*7+z*3)+.06*Math.sin(12*x-7*y);
      pos.setXYZ(i,1.14*r*x,.91*r*y,r*z);
      if(i%3===0)col.setHex(rand()<.10?0xf05418:0x664537).multiplyScalar(.4+rand());
      colors.push(col.r,col.g,col.b);
    }
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const rock = new ShaderMaterial({
      vertexColors:true, uniforms:{age:this.age},
      vertexShader:`varying vec3 N, base;
        void main(){
          N=normalMatrix*normal; base=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 N, base;
        uniform float age;
        void main(){
          vec3 n=normalize(N);
          float light=max(0.,dot(n,normalize(vec3(-.45,.8,.4))));
          float rim=1.-max(0.,n.z);
          float front=smoothstep(-.35,.9,dot(n,vec3(.88,-.47,0.)));
          float heat=.28+smoothstep(-1.65,-.05,age);
          vec3 c=base*(.19+light*1.48)+vec3(.017,.014,.022);
          c+=vec3(3.4,.49,.034)*heat*(rim*rim*(.34+front)+.14*front);
          gl_FragColor=vec4(c,1.);
        }`
    });
    const core = new Mesh(geo,rock);
    core.scale.setScalar(.148);
    this.stone.add(core);
    const chip = new IcosahedronGeometry(1,0);
    const slag = new MeshBasicMaterial({color:0x68332b});
    const lava = new MeshBasicMaterial({color:0xff963a});
    for(let i=0;i<16;i++){
      const f=rand();
      const p=new Mesh(chip,i%3?lava:slag);
      p.scale.setScalar(.006+rand()**3*.024);
      p.position.set(-.88*f+(rand()-.5)*.28,.47*f+(rand()-.5)*.35,.24*f);
      this.pieces.push(p);
      this.root.add(p);
    }
    // Trails remain aligned with the velocity while the nucleus tumbles.
    const trail=new Mesh(new PlaneGeometry(4,4), new ShaderMaterial({
      uniforms:{age:this.age}, transparent:true, depthWrite:false, blending:AdditiveBlending,
      vertexShader:`varying vec2 p;
        void main(){
          p=4.*(uv-.5);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 p;
        uniform float age;
        void main(){
          float x=dot(p,vec2(-.88,.47));
          float y=dot(p,vec2(.47,.88));
          float d=length(p);
          float s=max(0.,x);
          float wave=sin(s*14.-age*11.)*.6+sin(s*37.-age*20.)*.4;
          float h=abs(y+.038*s*wave);
          float envelope=smoothstep(-.12,.18,x)*(1.-smoothstep(.16,1.87,s));
          float edge=abs(h-(.112+.05*wave)*max(0.,1.-s*.62));
          float flame=exp(-h*8.)+.58*exp(-edge*42.);
          float heat=.26+.8*smoothstep(-2.1,0.,age);
          vec3 fire=vec3(1.65,.22,.018)*flame*envelope*(1.+.26*wave);
          fire+=vec3(1.6,.36,.06)*exp(-d*6.5);
          float a=max(0.,age);
          vec3 burst=vec3(7.,3.,.62)*exp(-d*5.)+vec3(4.,1.8,.3)*exp(-abs(p.y)*100.-abs(p.x)*4.);
          vec3 rgb=fire*heat*(1.-smoothstep(0.,.32,age))+burst*smoothstep(-.08,.12,age)*exp(-a*3.2);
          gl_FragColor=vec4(rgb,1.-smoothstep(1.7,2.,d));
        }`
    }));
    trail.position.z=-.035;
    this.root.add(this.stone,trail);
  }

  update(age:number, radius:number, contact:Vector3){
    this.age.value=age;
    const remaining=Math.max(0,-age);
    this.root.scale.setScalar(radius);
    this.root.position.copy(contact).addScaledVector(flight,remaining).multiplyScalar(radius);
    this.stone.rotation.set(age*.83,age*1.14,age*.62);
    this.stone.scale.setScalar(Math.min(1,remaining*8));
    this.stone.visible=age<0;
    for(const p of this.pieces) p.visible=age<0;
  }

  dispose(){
    this.root.removeFromParent();
    disposeObject3D(this.root);
  }
}

const flight = new Vector3(-.73,.39,.31);

