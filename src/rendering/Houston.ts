import {
  BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight,
  LinearFilter, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
  Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, type Object3D, type PerspectiveCamera,
} from 'three';
import { disposeObject3D } from '../utils/dispose.ts';
import { createRandom } from '../utils/math.ts';
import { t } from '../ui/strings.ts';
import { drawGlyph } from './glyph.ts';

const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x*x*(3-2*x);
};

function panel() {
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 576;
  return canvas.getContext('2d')!;
}

// Static telescope exposure. Craters are lit from the same side as the terminator.
function exposure() {
  const c = panel();
  const rand = createRandom(2087);
  c.fillStyle = '#071727';
  c.fillRect(0,0,1152,576);
  for (let i=0;i<380;i++) {
    c.fillStyle = i%3 ? '#34647d' : '#8bb6c6';
    c.fillRect(rand()*1152,rand()*576,1.8,1.8);
  }
  c.save();
  c.translate(412,287);
  const disc = (x:number,y:number,r:number,fill:string|CanvasGradient) => {
    c.fillStyle=fill;
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  };
  const light = c.createRadialGradient(-130,-96,10,-124,-76,393);
  ['#edf0db','#a2b7b8','#7895a2','#30465f','#122239'].forEach((col,i)=>light.addColorStop(i/4,col));
  disc(0,0,228,light);
  c.clip();
  c.globalAlpha=.17;
  for(let i=0;i<36;i++) {
    const x=rand()*416-208, y=rand()*400-200;
    for(let j=0;j<7;j++) disc(x+rand()*48,y+rand()*59,10+rand()*35,'#243c56');
  }
  for(let i=0;i<1700;i++){
    const x=rand()*456-228,y=rand()*456-228,r=1+rand()**9*19;
    c.globalAlpha=.28;
    disc(x,y,r,'#ecf9f6');
    disc(x-r*.11,y-r*.12,r*.9,'#162b43');
    disc(x+r*.11,y+r*.14,r*.68,'#94a6b3');
  }
  c.globalAlpha=1;
  const shadow=c.createLinearGradient(-165,-100,162,79);
  shadow.addColorStop(0,'#03152900');
  shadow.addColorStop(.5,'#07183244');
  shadow.addColorStop(1,'#041024ed');
  c.fillStyle=shadow;
  c.fillRect(-230,-230,460,460);
  c.restore();
  c.strokeStyle='#8fffe680';
  c.lineWidth=2;
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40, r=i%5?244:253;
    c.beginPath();
    c.moveTo(238*Math.cos(a)+412,238*Math.sin(a)+287);
    c.lineTo(r*Math.cos(a)+412,r*Math.sin(a)+287);
    c.stroke();
  }
  c.fillStyle='#163146';
  c.fillRect(704,0,448,576);
  c.fillStyle='#f6b845';
  c.fillRect(704,0,448,58);
  c.fillStyle='#081627';
  c.font='bold 32px monospace';
  c.fillText('HOUSTON  /  07',744,40);
  c.fillStyle='#c4f6e9';
  c.font='bold 24px monospace';
  c.fillText('GAGARIN',34,45);
  c.fillText('2087',34,545);
  c.fillText(t('scopeSend'),752,116);
  c.fillText(t('scopeReturn'),752,268);
  c.fillStyle='#6195a2';
  for (let i=0;i<34;i++) c.fillRect(753+i*10,456,1, i%5===0 ? 13:6);
  return c.canvas;
}

function box(parent:Object3D,x:number,y:number,z:number,w:number,h:number,d:number,color:number,lit=false) {
  const material=lit ? new MeshBasicMaterial({color}) : new MeshLambertMaterial({color});
  const m=new Mesh(new BoxGeometry(w,h,d),material);
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}
function oval(parent:Object3D,x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
  const m=new Mesh(new SphereGeometry(1,16,12),new MeshLambertMaterial({color}));
  m.position.set(x,y,z);
  m.scale.set(w,h,d);
  parent.add(m);
  return m;
}

function analyst(scene:Scene, side:number) {
  const left = side<0;
  const skin=left?0xb86a44:0xf4b180;
  const hair=left?0x251927:0x582c22;
  const shirt=left?0x16869a:0xe37931;
  const body=new Group();
  scene.add(body);
  body.position.set(side*1.48,0,2.27);
  body.rotation.y=side*.42;
  oval(body,0,1.04,0,.48,.64,.31,shirt);
  box(body,0,1.56,0,.5,.13,.45,0xfff0cb);
  oval(body,0,1.67,0,.17,.23,.17,skin);
  const head=new Group();
  body.add(head);
  head.position.y=1.99;
  oval(head,0,0,0,.375,.422,.376,skin);
  oval(head,0,-.065,-.34,.074,.077,.099,skin);
  oval(head,0,.13,.065,.41,.391,.394,hair);
  if(left) {
    oval(head,0,.407,.279,.24,.24,.24,hair);
    oval(head,0,.297,.224,.18,.1,.2,0xf59a45);
  } else {
    for(let i=-2;i<=2;i++) oval(head,i*.125,.339,-.11,.145,.157,.234,hair);
  }
  for(const sign of [-1,1]){
    oval(head,sign*.17,.008,-.336,.025,.05,.027,0x181926);
    oval(head,sign*.38,0,0,.084,.195,.174,0x142331);
    oval(head,sign*.432,0,0,.055,.127,.118,0xffc351);
  }
  const band=new Mesh(new TorusGeometry(.432,.048,8,28,Math.PI),new MeshLambertMaterial({color:0x142331}));
  band.scale.y=1.29;
  head.add(band);
  box(head,-side*.36,-.084,-.245,.033,.035,.44,0x102431).rotation.y=-side*.27;
  oval(head,-side*.295,-.084,-.45,.055,.054,.085,0x18202a);
  const upper=new Group();
  upper.position.set(-side*.4,1.36,0);
  body.add(upper);
  oval(upper,0,-.17,0,.137,.283,.147,shirt);
  const elbow=new Group();
  upper.add(elbow);
  elbow.position.y=-.392;
  oval(elbow,0,-.19,0,.094,.25,.094,skin);
  oval(elbow,0,-.44,0,.094,.12,.09,skin);
  oval(elbow,0,-.553,-.035,.036,.123,.036,skin);
  oval(body,side*.418,1.14,0,.157,.341,.159,shirt);
  box(body,0,.72,.31,.89,1.01,.18,0x132534);
  box(body,0,1.19,.38,.91,.065,.14,0x597685);
  return (time:number)=>{
    const turn=ease((time-(left?10.9:10.45))/.9);
    const point=left ? ease((time-1.8)/1.2)*(1-ease((time-6.5)/1.4)) : 0;
    head.rotation.y=side*(turn*.94+.055*Math.sin(time*1.8));
    head.rotation.x=.12+.064*Math.sin(time*2.3)-turn*.14;
    body.rotation.x=-.05+.034*Math.sin(time*1.5+side);
    upper.rotation.x=.33+point*1.21;
    upper.rotation.z=-side*.14;
    elbow.rotation.x=1.27-point*.83;
  };
}

/** One short-lived 3D set. Reuses the game's camera, renderer and ink pass. */
export class Houston {
  readonly scene = new Scene();
  private readonly backdrop=exposure();
  private readonly view=panel();
  private readonly map=new CanvasTexture(this.view.canvas);
  private readonly crew=[analyst(this.scene,-1),analyst(this.scene,1)];
  private last=-1;

  constructor(){
    const s=this.scene;
    s.background=new Color(0x0c1826);
    s.add(new HemisphereLight(0xc7ecff,0x84533b,1.55));
    const key=new DirectionalLight(0xffe1aa,2.7);
    key.position.set(-4,6,2);
    const rim=new DirectionalLight(0x43efff,3.8);
    rim.position.set(2,3,-4);
    s.add(key,rim);
    box(s,0,2,-.42,21,8,.4,0x28394b);
    box(s,0,2.65,-.14,6.83,3.55,.25,0x060f1e);
    this.map.colorSpace=SRGBColorSpace;
    this.map.generateMipmaps=false;
    this.map.minFilter=LinearFilter;
    const screen=new Mesh(new PlaneGeometry(6.54,3.27),new MeshBasicMaterial({map:this.map}));
    screen.position.set(0,2.65,0);
    s.add(screen);
    for (const sign of [-1,1]) {
      for(let j=0;j<6;j++){
        box(s,sign*4.25,1.3+j*.53,-.08,1.35,.44,.3,0x142536);
        box(s,sign*4.25,1.32+j*.53,.081,.91,.052,.018,j%3?0x6fe9e1:0xff9934,true);
      }
      box(s,sign*3.47,2.63,.033,.056,3.46,.076,0xffac48,true);
      box(s,sign*2.7,4.78,1.24,4.86,.084,.15,0xbceaff,true);
    }
    box(s,0,.85,1.38,11,.64,.84,0x172c42);
    // A chipped orange coffee cup and a paper chart at the centre desk.
    box(s,.26,1.205,1.82,.43,.015,.28,0xefe6d2).rotation.y=.19;
    box(s,.32,1.23,1.85,.34,.024,.025,0xee7a24).rotation.y=-.16;
    oval(s,-.42,1.32,1.86,.106,.15,.106,0xe87730);
    box(s,-.42,1.373,1.86,.19,.18,.19,0xe87730);
    box(s,-.42,1.465,1.86,.15,.008,.15,0x321925);
    const handle=new Mesh(new TorusGeometry(.056,.017,6,12),new MeshLambertMaterial({color:0xe87730}));
    handle.position.set(-.54,1.36,1.87);
    s.add(handle);
    for(let j=-3;j<=3;j++){
      const x=j*1.37;
      box(s,x,1.34,1.32,1.31,.53,.2,0x1d3443).rotation.x=-.21;
      box(s,x,1.36,1.44,1.16,.363,.02,0x071729).rotation.x=-.21;
      for(let i=0;i<11;i++){
        if (j%2===0 && i>4) continue;
        const h=j%2===0 ? .065 : .04+.19*Math.abs(Math.sin(i*3.8+j));
        box(s,x-.46+i*.093,1.224+h/2,1.49,.052,h,.014,i%4?0x48dace:0xffba54,true);
      }
      if(j%2===0){
        for(let k=0;k<3;k++)box(s,x+.24,1.26+.09*k,1.507,.42-.081*k,.023,.01,0x7093a4,true);
      }
      box(s,x,1.14,1.81,1.34,.082,.35,0x476073);
    }
  }

  update(time:number,camera:PerspectiveCamera){
    this.crew.forEach(animate=>animate(time));
    const zoom=ease((time-2.4)/2.9)*(1-ease((time-8)/3.2));
    const fit=Math.max(1,1.67/camera.aspect);
    camera.position.set(.41*(1-zoom)*Math.cos(.36*time),2.42+.23*zoom,(6.35-2.49*zoom)*fit);
    camera.lookAt(0,2.34+.31*zoom,0);
    if(Math.floor(time*15)===this.last)return;
    this.last=Math.floor(time*15);
    const c=this.view;
    c.drawImage(this.backdrop,0,0);
    for(let i=0;i<3;i++){
      for(const [y,start] of [[169,2.6],[323,5.25]] as const){
        const on=y===169 ? time>start+.42*i : time>[5.7,6.62,8.28][i]!;
        c.fillStyle=on?(y===169?'#ffc15a':'#5af2d0'):'#365568';
        c.fillRect(753+i*118,y,91,11);
        if(on && y===323){
          c.save();
          c.translate(311+i*103,284+Math.sin(i*2.4)*42);
          c.scale(.46,.46);
          drawGlyph(c,i);
          c.restore();
        }
      }
    }
    c.strokeStyle='#57ead4';
    c.lineWidth=3;
    c.beginPath();
    for(let i=0;i<328;i++){
      const u=(i+time*80)%328;
      const pulse=Math.exp(-((((u%108)-54)/12)**2));
      c.lineTo(753+i,417+(time>5.2?34*pulse:2)*Math.sin(i*.86+time*3));
    }
    c.stroke();
    this.map.needsUpdate=true;
  }

  dispose(){
    this.map.dispose();
    disposeObject3D(this.scene);
  }
}
