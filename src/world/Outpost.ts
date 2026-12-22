import {JetWash} from '../rendering/JetWash.ts';
import {
  CatmullRomCurve3,TubeGeometry,Color,Group,Scene,DirectionalLight,HemisphereLight,Vector3,PlaneGeometry,Mesh,
  CylinderGeometry,OctahedronGeometry,TorusGeometry,SphereGeometry,
  MeshBasicMaterial,BackSide,Float32BufferAttribute,BufferGeometry,Points,PointsMaterial
} from 'three';
import {blocked,present,duration,type network} from '../colony/freight.ts';
import {flightCrew} from '../progression/landing.ts';
import {bar,enamel,lit,piece,buildArk} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {nebulaDome} from '../rendering/OrbitalSky.ts';
import {PlayerModel} from '../player/PlayerModel.ts';
import {createRandom} from '../utils/math.ts';
import {disposeObject3D} from '../utils/dispose.ts';
import {portal,type Planet} from '../progression/afterglow.ts';
import {terrainHeight} from './terrainHeight.ts';
import type {ColumnCollider} from './collision.ts';

// The same keyed stones mark both ends of a seed-ship route.
function waystones(parent:Group,r:number,y:number){
  const stone=enamel(0x4c4850),seam=enamel(0xb67d52);
  for(let i=0;i<9;i++){
    const start=i*Math.PI*2/9+.035;
    const block=piece(parent,new TorusGeometry(r,.24,5,6,.62),stone,0,y,0);
    block.rotation.z=start;
    const band=piece(parent,new TorusGeometry(r,.253,5,2,.047),seam,0,y,0);
    band.rotation.z=start+.51;
  }
}

export function transitArch(tree:{x:number;z:number}){
  const root=new Group(),frame=new Group(),light=lit(0x85ffdc);
  root.position.set(portal.x,terrainHeight(portal.x,portal.z),portal.z);
  root.add(frame);
  waystones(frame,2.43,2.15);
  mergeStaticMeshes(frame);
  const route=piece(root,new TorusGeometry(2.15,.056,6,72),light,0,2.15,0);
  route.rotation.z=-Math.PI/2;
  const dial=new Group();
  root.add(dial);
  dial.position.y=2.15;
  for(let i=0;i<7;i++){
    const a=2*Math.PI*i/7;
    piece(dial,new OctahedronGeometry(.16),light,Math.sin(a)*1.85,Math.cos(a)*1.85,0);
  }
  const roots=[-1,1].map(side=>{
    const points=Array.from({length:33},(_,i)=>{
      const t=i/32;
      const x=tree.x+(portal.x+side*2.3-tree.x)*t;
      const z=tree.z+(portal.z-tree.z)*t+side*.48*Math.sin(3*Math.PI*t);
      return new Vector3(x-portal.x,terrainHeight(x,z)-root.position.y+.042,z-portal.z);
    });
    const strand=piece(root,new TubeGeometry(new CatmullRomCurve3(points),48,.063,5),light,0,0,0);
    return strand;
  });
  function awaken(progress:number,time:number){
    // Roots reach the foundations first. Raise the frame from below the dust.
    const rise=Math.max(0,Math.min(1,(progress-.43)/.36));
    frame.visible=rise>0;
    frame.position.y=-5.4*(1-rise*rise*(3-2*rise));
    const charge=Math.max(0,Math.min(1,(progress-.76)/.24));
    for(const strand of roots){
      strand.visible=progress>0;
      strand.geometry.setDrawRange(0,Math.floor(48*Math.min(1,progress*2))*30);
    }
    route.visible=charge>0;
    route.geometry.setDrawRange(0,Math.floor(72*charge)*36);
    dial.rotation.z=time*.4;
    dial.children.forEach((gem,i)=>gem.visible=charge>(i+.5)/7);
  }
  awaken(0,0);
  return {root,awaken};
}

function polarSky(ice:boolean,sky:number){
  const dome=new SphereGeometry(475,48,36);
  const horizon=new Color(ice?0x70bccc:0xff945f),high=new Color(sky),tone=new Color();
  const vertices=dome.getAttribute('position'),colors:number[]=[];
  for(let i=0;i<vertices.count;i++){
    const h=Math.max(0,vertices.getY(i)/475);
    tone.copy(high).lerp(horizon,Math.exp(-h*6));
    colors.push(tone.r,tone.g,tone.b);
  }
  dome.setAttribute('color',new Float32BufferAttribute(colors,3));
  const shell=new Mesh(dome,new MeshBasicMaterial({side:BackSide,vertexColors:true}));
  const rand=createRandom(ice?817:163),stars:number[]=[];
  for(let i=0;i<1850;i++){
    const y=rand(),r=Math.sqrt(1-y*y),a=rand()*Math.PI*2;
    stars.push(413*r*Math.cos(a),413*y,413*r*Math.sin(a));
  }
  const dots=new BufferGeometry();
  dots.setAttribute('position',new Float32BufferAttribute(stars,3));
  shell.add(new Points(dots,new PointsMaterial({size:1.45,sizeAttenuation:false,transparent:true,opacity:.72})));
  return shell;
}

export class Outpost {
  readonly scene=new Scene();
  readonly suit=new PlayerModel();
  readonly columns:ColumnCollider[]=[];
  private readonly springs: Group[] = [];
  private readonly pulse = new Mesh(new TorusGeometry(1,.018,5,48),lit(0x9affff));
  readonly nodes: {id:string;x:number;y:number;z:number;core:Mesh;light:MeshBasicMaterial}[]=[];
  readonly base={x:0,z:4};
  readonly modules:Group[]=[];
  private readonly roots:Mesh[]=[];
  private readonly seed=new Group();
  readonly beacon=new Group();
  readonly cargo=new Group();
  readonly radiator=new Group();
  readonly guide=new Group();
  readonly world:Planet;
  readonly ice:boolean;
  readonly wash:JetWash;
  private readonly workers=new Map<number,PlayerModel>();
  private readonly shuttle=new Group();
  private readonly machine=new Group();
  private readonly dial=new Group();
  private readonly warning=lit(0x65fcea);
  private map?:ReturnType<typeof buildArk>;
  private readonly bots:Group[]=[];
  readonly heightAt=(x:number,z:number)=>{
    const r=Math.min(1,Math.hypot(x,z)/18);
    return r*(this.ice?1.5*Math.sin(x*.17)*Math.cos(z*.13):2.1*Math.sin((x+z)*.12)+Math.sin(z*.32));
  };

  constructor(world:Planet){
    this.world=world;
    this.wash=new JetWash(world.id);
    this.scene.add(this.wash.root);
    this.ice=world.id==='nivea';
    const ice=this.ice, scene=this.scene;
    scene.background=new Color(world.sky);
    const sun=new DirectionalLight(0xffe0b0,2.1);
    sun.position.set(12,16,6);
    scene.add(sun,new HemisphereLight(0xfff6ed,0xad97bc,1.68),this.suit.root,this.beacon,this.guide);
    scene.add(polarSky(ice,world.sky), nebulaDome(432, ice ? 1.6 : -.84, ice ? .76 : .54));
    const land=new PlaneGeometry(190,190,138,138);
    land.rotateX(-Math.PI/2);
    const points=land.getAttribute('position');
    for(let i=0;i<points.count;i++)points.setY(i,this.heightAt(points.getX(i),points.getZ(i)));
    land.computeVertexNormals();
    scene.add(new Mesh(land,enamel(world.soil)));
    const set=new Group(),light=lit(world.glow),rock=enamel(world.rock),navy=enamel(0x1b344a);
    const ivory=enamel(0xffebc7),orange=enamel(0xe16328);
    const random=createRandom(ice?432:731);
    const spire=new CylinderGeometry(ice?.04:.69,1,1,ice?5:8);
    for(let i=0;i<95;i++){
      const a=i*2.4,r=54+random()*26,h=5+random()*(ice?19:12);
      const m=piece(set,spire,rock,r*Math.sin(a),h*.44-3,r*Math.cos(a));
      m.scale.set(5+random()*5,h,6);
      m.rotation.z=ice?.35*Math.cos(a):0;
      if(ice)piece(set,new OctahedronGeometry(1.2),light,m.position.x,h*.88-3,m.position.z);
    }
    const coords=ice?[[19,-14],[-25,1],[6,-33]]:[[-15,-10],[22,-7],[0,-32]];
    coords.forEach(([u,v],i)=>{
      const x=u!,z=v!,ground=this.heightAt(x,z),height=ice?0:3.7+i*1.6;
      const y=ground+height,id=world.id+'-site-'+i;
      const marker=lit(world.glow);
      const core=piece(scene,new OctahedronGeometry(.87),marker,x,y+1.65,z);
      if (ice) {
        // Buried springs sit flush with the terrain. Trace the rim over the slope.
        const spring=new Group();
        scene.add(spring);
        this.springs.push(spring);
        const rim=Array.from({length:32},(_,k)=>{
          const a=k*Math.PI/16,rx=x+2.7*Math.sin(a),rz=z+2.7*Math.cos(a);
          return new Vector3(rx,this.heightAt(rx,rz)+.1,rz);
        });
        piece(spring,new TubeGeometry(new CatmullRomCurve3(rim,true),40,.07,5,true),marker,0,0,0);
        core.scale.set(.34,1.75,.34);
      } else {
        const radius=3.7;
        piece(set,new CylinderGeometry(radius,radius,height+3,20),rock,x,y-(height+3)/2,z);
        this.columns.push({id,x,z,radius,top:y});
        piece(set,new TorusGeometry(3.42,.08,6,40),marker,x,y+.06,z).rotation.x=Math.PI/2;
        core.scale.y=1.56;
      }
      this.nodes.push({id,x,y,z,core,light:marker});
    });
    this.pulse.rotation.x=Math.PI/2;
    this.pulse.visible=false;
    scene.add(this.pulse);
    const mount=this.nodes[ice?0:2]!;
    this.machine.position.set(mount.x,mount.y,mount.z+1.5);
    this.cargo.position.set(-5,this.heightAt(-5,0),0);
    scene.add(this.cargo);
    this.machine.add(this.radiator);
    this.cargo.visible=this.radiator.visible=false;
    for(const part of [this.cargo,this.radiator]){
      bar(part,navy,0,.49,0,1.34,.88,.62);
      for(let i=-3;i<=3;i++)bar(part,ice?orange:light,i*.17,.5,0,.075,.72,.74);
      for(const y of [.11,.9])bar(part,ivory,0,y,0,1.43,.13,.8);
    }
    this.radiator.position.set(0,.32,-.64);
    this.machine.add(this.dial);
    scene.add(this.machine);
    piece(this.machine,new CylinderGeometry(.56,.75,.35,12),navy,0,.17,0);
    piece(this.machine,new CylinderGeometry(.46,.46,1.22,12),ivory,0,.92,0);
    piece(this.machine,new CylinderGeometry(.49,.49,.24,12),this.warning,0,1.37,0);
    piece(this.machine,new CylinderGeometry(.57,.57,.18,12),navy,0,1.6,0);
    if(ice){
      for(const side of [-1,1]){
        bar(this.machine,navy,side*.66,.6,0,.29,1.2,.29);
        bar(this.machine,navy,side*.51,1.1,0,.5,.25,.29);
      }
      bar(this.dial,orange,0,.17,0,1.7,.22,.31);
      bar(this.dial,navy,0,-.08,0,.22,.4,.21);
    }else{
      piece(this.dial,new TorusGeometry(.56,.09,6,20),orange,0,0,0).rotation.x=Math.PI/2;
      for(let i=0;i<3;i++)bar(this.dial,orange,0,0,0,1.1,.11,.1).rotation.y=i*Math.PI/3;
    }
    for(let i=0;i<120;i++){
      const x=random()*88-44,z=random()*88-44;
      const pebble=piece(set,new OctahedronGeometry(.27),rock,x,this.heightAt(x,z),z);
      pebble.scale.set(1.5,.6,1);
    }
    const stem=enamel(ice?0x27546a:0x275249),leaf=enamel(ice?0x63bcd0:0x65ae79);
    const ringY=this.heightAt(0,4);
    piece(set,new TorusGeometry(2.6,.09,6,40),light,0,ringY+.14,4).rotation.x=Math.PI/2;
    this.beacon.position.set(0,ringY,4);
    const stones=new Group();
    waystones(stones,1.9,1.81);
    mergeStaticMeshes(stones);
    this.beacon.add(stones);
    piece(this.beacon,new TorusGeometry(1.65,.055,6,48),light,0,1.81,0);
    for(const side of [-1,1]){
      const blade=piece(this.beacon,new SphereGeometry(1,7,5),leaf,side*1.65,.67,0);
      blade.scale.set(.34,1.12,.29);
      blade.rotation.z=-side*.58;
    }
    this.beacon.add(this.seed);
    piece(this.seed,new OctahedronGeometry(.44),light,0,0,0).scale.y=1.54;
    piece(this.guide,new CylinderGeometry(.42,.01,.7,5),lit(0xfff7d3),0,0,0);
    for(let i=0;i<3;i++){
      const module=new Group(),x=(i-1)*7,z=12;
      const y=this.heightAt(x,z);
      const path=[];
      for(let j=0;j<=20;j++){
        const u=j/20,rx=x*u+.52*Math.sin(2*Math.PI*u)*(i===0?-1:1),rz=4+8*u;
        path.push(new Vector3(rx,this.heightAt(rx,rz)+.08,rz));
      }
      const root=piece(scene,new TubeGeometry(new CatmullRomCurve3(path),40,.133,6,false),leaf,0,0,0);
      this.roots.push(root);
      module.position.set(x,y,z);
      // Shell grown around a radial frame, with a recessed entrance between ribs.
      piece(module,new CylinderGeometry(2.38,2.56,2,16),ivory,0,.62,0);
      const dome=piece(module,new SphereGeometry(2.38,20,10,0,Math.PI*2,0,Math.PI/2),i===1?navy:ivory,0,1.62,0);
      dome.scale.y=.68;
      for(let j=0;j<8;j++){
        const a=(j+.5)*Math.PI/4;
        const curve=new CatmullRomCurve3([[2.94,-.24],[2.56,.72],[2.46,1.66],[2.05,2.57],[1.15,3.14],[.18,3.32]]
          .map(([r,h])=>new Vector3(r!*Math.sin(a),h!,r!*Math.cos(a))));
        piece(module,new TubeGeometry(curve,10,.135,6,false),stem,0,0,0);
        const petal=piece(module,new SphereGeometry(1,7,5),leaf,.49*Math.sin(a),3.32,.49*Math.cos(a));
        petal.scale.set(.32,.14,.69);petal.rotation.y=a;
        if(j!==3&&j!==4){
          const eye=piece(module,new SphereGeometry(1,10,6),light,2.46*Math.sin(a+Math.PI/8),1.27,2.46*Math.cos(a+Math.PI/8));
          eye.scale.set(.51,.24,.12);eye.rotation.y=a+Math.PI/8;
        }
      }
      piece(module,new OctahedronGeometry(.33),light,0,3.56,0).scale.y=1.32;
      bar(module,navy,0,.92,-2.49,1.23,1.91,.24);
      piece(module,new TorusGeometry(.65,.09,6,16,Math.PI),leaf,0,1.7,-2.62);
      for(const side of [-1,1])bar(module,leaf,.65*side,.85,-2.62,.18,1.7,.16);
      bar(module,light,0,1.5,-2.63,.68,.083,.05);
      this.modules.push(module);
      mergeStaticMeshes(module);
      scene.add(module);
      const bot=new Group();
      bar(bot,ivory,0,.5,0,.86,.72,.64);
      bar(bot,navy,0,.59,.34,.72,.39,.12);
      bar(bot,light,0,.63,.42,.39,.1,.06);
      for(const side of [-1,1])bar(bot,orange,.47*side,.3,0,.17,.5,.75);
      this.bots.push(bot);
      scene.add(bot);
    }
    mergeStaticMeshes(set);
    scene.add(set);
  }

  scanIce(origin:{x:number;y:number;z:number}, age:number) {
    this.pulse.visible=age>=0 && age<1.1;
    if(!this.pulse.visible)return;
    if(age===0)this.pulse.position.set(origin.x,origin.y,origin.z);
    this.pulse.position.y=this.heightAt(this.pulse.position.x,this.pulse.position.z)+.24;
    this.pulse.scale.setScalar(.35+age*11);
  }
  draw(time:number,has:(id:string)=>boolean,target:{x:number;z:number;y?:number},age=6,echo=false){
    for(const [i,n] of this.nodes.entries()){
      const done=has(n.id);
      if(this.ice)this.springs[i]!.visible=done||echo;
      n.core.visible=this.ice ? done||echo : !done;
      n.light.color.setHex(done?(this.ice?0x22849d:0x415673):this.world.glow);
      n.core.rotation.y=time;
      n.core.position.y=n.y+1.65+.23*Math.sin(time*2);
      if(this.ice){
        n.core.scale.y=done?.48:1.8+.34*Math.sin(time*5+i);
        n.core.position.y=n.y+n.core.scale.y*.72;
      }
    }
    this.machine.visible=has(this.world.id)&&age>4;
    this.guide.position.set(target.x,(target.y??0)+4.3+.2*Math.sin(time*3),target.z);
    this.guide.visible=!has(this.world.id)&&(!this.ice||echo||target===this.base);
    const growing=has(this.world.id);
    this.seed.position.y=growing?Math.max(.27,1.81-age*2):1.81+.16*Math.sin(time*2);
    this.seed.rotation.y=time;
    this.seed.scale.setScalar(growing?.44:1);
    this.modules.forEach((m,i)=>{
      const root=this.roots[i]!;
      const start=.42+.3*Math.abs(i-1);
      const reach=Math.min(1,Math.max(0,(age-start)/1.4));
      root.visible=growing;
      root.geometry.setDrawRange(0,Math.floor(40*reach)*36);
      const u=Math.max(0,Math.min(1,(age-start-1.17)/1.95));
      const k=u*u*(3-2*u);
      m.visible=growing&&u>0;
      m.scale.set(Math.sqrt(k),k,Math.sqrt(k));
      const bot=this.bots[i]!;
      bot.visible=m.visible&&age>4.5;
      if(!m.visible)return;
      const a=time*.43+i*2.1;
      const x=m.position.x+2.1*Math.sin(a),z=7+1.5*Math.cos(a);
      bot.position.set(x,this.heightAt(x,z),z);
      bot.rotation.y=Math.atan2(2.1*Math.cos(a),-1.5*Math.sin(a));
      if(k>.85&&!this.columns.some(c=>c.id==='dome'+i))
        this.columns.push({id:'dome'+i,x:m.position.x,z:m.position.z,radius:2.7,top:m.position.y+3.3});
    });
  }
  operate(net:ReturnType<typeof network>,time:number,dt:number){
    const id=this.world.id,plant=net[id],halted=blocked(plant);
    for(let i=0;i<flightCrew.length;i++){
      let actor=this.workers.get(i);
      if(!present(net,i,id)){
        if(actor)actor.root.visible=false;
        continue;
      }
      if(!actor){
        actor=new PlayerModel({accent:[0xf66121,0x36aaaf,0xe7ae36][i]!});
        actor.root.name=flightCrew[i]!;
        this.scene.add(actor.root);
        this.workers.set(i,actor);
      }
      actor.root.visible=true;
      const phase=(time+4*i)%16;
      const walking=phase<3||phase>=9&&phase<12;
      const x=(i-1)*7,z=8.6-4*Math.min(1,phase/3,Math.max(0,(12-phase)/3));
      const position={x,y:this.heightAt(x,z),z};
      const facing=phase<9?Math.PI:0;
      actor.update({position,previousPosition:position,velocity:{x:0,y:0,z:walking?1.33:0},
        grounded:true,landingSpeed:0,facing,previousFacing:facing},1,dt);
      actor.crewPose(dt,time+i,halted?.55:0,!walking&&!halted&&plant.stock<12);
      const bot=this.bots[i]!;
      bot.position.set(x,this.heightAt(x,3.85),3.85);
    }
    this.dial.position.y=1.75;
    const active=!halted&&plant.stock<12&&net.crew.some((_,i)=>present(net,i,id));
    if(this.ice)this.dial.rotation.z=active?.28*Math.sin(4*time):0;
    else if(active)this.dial.rotation.y+=dt*1.6;
    this.warning.color.setHex(halted?0xff4917:active?0x55ffe2:0x637184);
    const alarm=this.nodes[this.ice?0:2]!;
    if(halted){
      this.guide.visible=true;
      alarm.light.color.setHex(this.ice?0x99ffff:0xff4721);
    }
    const trip=net.flight;
    this.shuttle.visible=!!trip&&trip.left>0&&(trip.from===id||trip.to===id);
    if(!trip||!this.shuttle.visible)return;
    if(!this.map){
      this.map=buildArk(this.shuttle,true);
      this.scene.add(this.shuttle);
    }
    const u=1-trip.left/duration;
    const a=trip.from===id?u:1-u;
    this.shuttle.position.set(44*a-8,6+27*a*a,17);
    this.shuttle.rotation.set(0,trip.from===id?0:Math.PI,.16+.42*a);
  }
  dispose(){this.map?.dispose();disposeObject3D(this.scene);}
}
