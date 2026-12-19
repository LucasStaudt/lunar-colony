import {CapsuleGeometry,Group, CylinderGeometry, TorusGeometry, SphereGeometry, type CanvasTexture} from 'three';
import {bar,buildArk,cyan,drum,enamel,lit,nameplate,navy,piece,rust,shell,steel,windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {lots,type Lot} from '../progression/landing.ts';
import {terrainHeight} from './terrainHeight.ts';

function at(parent:Group,x:number,z:number){
  const g=new Group();
  g.position.set(x,terrainHeight(x,z),z);
  parent.add(g);
  return g;
}
function circle(g:Group,r:number,y:number){
  piece(g,new TorusGeometry(r,.055,5,48),windowLight,0,y,0).rotation.x=Math.PI/2;
}
function panels(g:Group){
  const glass=enamel(0x294b99);
  for(const x of [-1.42,1.42]){
    bar(g,steel,x,1,0,.25,2,.25);
    bar(g,navy,x,.25,0,1.86,.48,.9);
    const array=new Group();g.add(array);
    array.position.set(x,1.94,0);array.rotation.x=-.98;
    bar(array,steel,0,0,0,2.7,3,.1);
    for(let i=0;i<4;i++)for(let j=0;j<5;j++){
      bar(array,glass,(i-1.5)*.65,(j-2)*.58,.07,.6,.54,.05);
    }
    bar(array,rust,0,-1.5,0,2.7,.12,.17);
  }
}
function residence(g:Group){
  for(const side of [-1,1]){
    bar(g,steel,0,.16,side*.69,5.23,.29,.24);
    bar(g,rust,0,.32,side*.69,5.19,.055,.25);
  }
  drum(g,shell,0,1.53,0,1.53,5.2);
  for(const side of [-1,1]){
    drum(g,navy,side*2.59,1.53,0,1.47,.25);
    drum(g,rust,side*2.4,1.53,0,1.6,.22);
    bar(g,navy,side*1.9,.26,0,.51,.53,2.7);
    for(let i=0;i<3;i++){
      const x=side*(.9+i*.53);
      bar(g,navy,x,1.64,1.5,.49,.68,.13);
      bar(g,windowLight,x,1.65,1.58,.39,.53,.06);
    }
  }
  bar(g,navy,0,1,1.48,1.2,2,.64);
  bar(g,steel,0,.91,1.83,1,1.82,.08);
  bar(g,cyan,0,1.44,1.89,.63,.29,.06);
  bar(g,rust,0,.12,2,1.6,.21,.48);
  return nameplate(g,'L1  /  12',1.47,0,2.23,1.68);
}
function platform(g:Group){
  piece(g,new CylinderGeometry(7.52,7.67,.31,16),navy,0,-.08,0);
  piece(g,new CylinderGeometry(7,7,.08,16),steel,0,.09,0);
  circle(g,5.9,.15);circle(g,3.45,.15);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const x=Math.sin(a),z=Math.cos(a);
    bar(g,i%2?cyan:rust,x*7.24,.14,z*7.24,1.72,.12,.26).rotation.y=a;
    bar(g,shell,x*4.9,.15,z*4.9,.23,.04,i%4?.56:1.54).rotation.y=a;
  }
  for(const x of [-1,1])bar(g,shell,x,.15,0,.45,.04,3.6);
  bar(g,shell,0,.15,0,2,.04,.42);
}

export class LandingView{
  readonly root=new Group();
  readonly marker=new Group();
  readonly ship=new Group();
  readonly jets=new Group();
  readonly bank=lit(0xf9a43d);
  private maps:CanvasTexture[]=[];
  private cabins=new Map<Lot,Group>();
  private people:{body:Group,left:Group,right:Group,arms:Group[]}[]=[];
  constructor(){
    this.root.add(this.marker);
    bar(this.marker,navy,0,.52,0,.85,1.04,.55);
    bar(this.marker,rust,0,.99,0,.97,.22,.65);
    bar(this.marker,cyan,0,1.14,0,.76,.1,.48);
    circle(this.marker,1.14,.09);
    mergeStaticMeshes(this.marker);
  }
  private work?:{groups:Group[];age:number;key:Lot};
  get construction(){return this.work;}
  private gantry=new Group();
  private jacks=new Group();
  get assembling(){return !!this.work;}
  get stage(){return Math.floor((this.work?.age??0)/1.65);}
  advance(dt:number){
    const w=this.work;
    if(!w)return;
    const before=this.stage;
    w.age=Math.min(4.96,w.age+dt);
    const stage=this.stage;
    w.groups.forEach((part,i)=>{
      const k=Math.min(1,Math.max(0,w.age/1.65-i));
      part.visible=k>0;
      const fold=(1-k)**3;
      part.position.y=0;
      if(i===0&&w.key!=='port')part.scale.x=1-.92*fold;
      if(w.key==='port'&&i===0)part.scale.set(1-fold,1,1-fold);
      else if(i===1)part.scale.x=1-.92*fold;
      else if(i===2)part.scale.y=1-.96*fold;
    });
    this.gantry.position.y=.14+Math.sin(w.age/4.96*Math.PI)*(w.key==='port'?.35:3.6);
    this.jacks.scale.y=this.gantry.position.y;
    if(stage===3){
      this.jacks.removeFromParent();
      this.gantry.removeFromParent();
      this.work=undefined;
    }
    return stage!==before?stage:undefined;
  }
  build(key:Lot,animate=false){
    if(this.cabins.has(key))return;
    const p=lots[key],g=at(this.root,p.x,p.z);
    this.cabins.set(key,g);
    platform(g);
    const home=new Group(),roof=new Group();
    const h=lots.home,dx=h.x-p.x,dz=h.z-p.z,dy=terrainHeight(h.x,h.z)-g.position.y;
    home.position.set(dx,dy,dz);
    home.scale.x=1.56;
    this.maps.push(residence(home));
    panels(roof);
    roof.position.set(dx,dy+2.85,dz);
    roof.scale.set(1.42,.76,1);
    for(let i=0;i<6;i++)bar(home,this.bank,(i-2.5)*.145,1.75,1.89,.11,.084,.05);
    // Recessed path lights follow the slope from the airlock to the apron.
    for(let i=0;i<14;i++){
      const t=i/13,x=dx*(1-t),z=dz+2.48+5*t;
      for(const d of [-1,1]){
        const y=terrainHeight(p.x+x+d,p.z+z)-g.position.y;
        bar(g,i%3?steel:cyan,x+d,y+.05,z,.16,.09,.32).rotation.y=-.6;
      }
    }
    g.add(home,roof);
    if(animate){
      const groups=[new Group(),new Group(),new Group()];
      for(const child of [...g.children]){
        const {y,z}=child.position;
        const phase=child===home?1:child===roof||z< -7.55?2:y<0?0:y<.14?1:2;
        groups[phase]!.add(child);
      }
      g.add(...groups);
      if(!this.gantry.children.length){
        for(const z of [-2.05,2.05]){
          bar(this.gantry,cyan,0,0,z,6.45,.05,.05);
          for(const side of [-1,1]){
            bar(this.jacks,steel,side*3.2,.5,z,.092,1,.092);
            bar(this.jacks,navy,side*3.2,.055,z,.33,.11,.33);
            bar(this.gantry,rust,side*3.2,0,z,.5,.25,.42);
            bar(this.gantry,windowLight,side*3.2,.15,z,.26,.11,.26);
          }
        }
        for(const x of [-3.2,3.2])bar(this.gantry,cyan,x,0,0,.05,.05,4.1);
        mergeStaticMeshes(this.gantry);mergeStaticMeshes(this.jacks);
      }
      g.add(this.gantry,this.jacks);
      this.gantry.scale.set(key==='port'?2.25:1,1,key==='port'?3.5:1);
      this.jacks.scale.copy(this.gantry.scale);
      this.work={groups,age:0,key};
      this.advance(.001);
    }
    mergeStaticMeshes(g);
    g.traverse(o=>{o.castShadow=true;o.receiveShadow=true;});
  }
  arrive(){
    if(this.ship.parent)return;
    this.root.add(this.ship);
    const ark=new Group();this.ship.add(ark);
    this.maps.push(buildArk(ark,true));
    for(const x of [-2.1,2.1])for(const z of [-1.24,1.24]){
      bar(this.ship,navy,x,-1.35,z,.24,1.54,.23);
      bar(this.ship,rust,x,-2.12,z,.83,.2,.74);
      piece(this.ship,new CylinderGeometry(.38,.56,.54,10),steel,x,-1.19,z*.5);
      piece(this.jets,new CylinderGeometry(.38,.08,3.7,9),cyan,x,-3.31,z*.5);
    }
    // The crew exits the near hatch down a treaded boarding ramp.
    bar(this.ship,navy,.7,-.08,-1.29,2.14,2.07,.46);
    for(const x of [-.36,1.76])bar(this.ship,rust,x,-.08,-1.55,.13,2.14,.14);
    bar(this.ship,cyan,.7,1,-1.54,2.25,.09,.14);
    bar(this.ship,steel,.7,-1.6,-3.01,2.28,.14,3.28).rotation.x=-.345;
    for(let j=0;j<9;j++)bar(this.ship,j%2?navy:rust,.7,-1.02-j*.128,-1.67-j*.355,2.12,.07,.12);
    mergeStaticMeshes(this.ship);mergeStaticMeshes(this.jets);
    this.ship.traverse(o=>{o.castShadow=true;});
    this.ship.add(this.jets);
    const colors=[rust,enamel(0x36aaaf),enamel(0xe7ae36)];
    for(let i=0;i<12;i++){
      const body=new Group(),left=new Group(),right=new Group(),trim=colors[i%3]!;
      this.root.add(body);
      const trunk=new Group();
      body.add(trunk);trunk.position.y=.245;
      piece(trunk,new CapsuleGeometry(.268,.21,3,12),shell,0,.85,0).scale.x=1.13;
      bar(trunk,navy,0,.88,-.25,.36,.23,.074);
      bar(trunk,trim,0,.85,-.294,.29,.073,.021);
      bar(trunk,cyan,-.075,.934,-.294,.14,.028,.021);
      piece(trunk,new CylinderGeometry(.307,.29,.091,12),trim,0,.63,0);
      piece(trunk,new CylinderGeometry(.31,.31,.095,12),navy,0,1.104,0);
      bar(trunk,steel,0,.88,.3,.54,.54,.23);
      piece(trunk,new SphereGeometry(.308,24,16),shell,0,1.41,0);
      piece(trunk,new SphereGeometry(.277,24,16),navy,0,1.426,-.122).scale.set(1,.77,.88);
      bar(trunk,cyan,-.10,1.51,-.333,.122,.025,.018);
      const arms:Group[]=[];
      for(const [side,leg] of [[-1,left],[1,right]] as const){
        const arm=new Group();
        trunk.add(arm);arms.push(arm);arm.position.set(side*.37,1.09,0);
        piece(arm,new CapsuleGeometry(.115,.335,3,8),shell,0,-.234,0);
        piece(arm,new SphereGeometry(.14,8,6),trim,0,-.048,0);
        piece(arm,new CylinderGeometry(.122,.122,.066,10),navy,0,-.404,0);
        drum(trunk,trim,side*.303,1.405,0,.115,.09);
        drum(trunk,steel,side*.35,1.405,0,.072,.025);
        piece(trunk,new CapsuleGeometry(.074,.319,3,8),trim,side*.165,.873,.422);
        bar(leg,steel,0,-.378,-.116,.196,.127,.042);
        bar(arm,trim,0,-.52,0,.2,.13,.25);
        body.add(leg);leg.position.set(side*.14,.797,0);
        piece(leg,new CapsuleGeometry(.117,.471,3,8),shell,0,-.326,0);
        piece(leg,new CylinderGeometry(.122,.122,.067,8),trim,0,-.54,0);
        bar(leg,navy,0,-.711,-.06,.26,.16,.38);
      }
      mergeStaticMeshes(body);
      body.traverse(o=>{o.castShadow=true;});
      this.people.push({body,left,right,arms});
    }
  }
  animate(age:number){
    const p=lots.port;
    const u=Math.max(0,1-age/8);
    this.ship.position.set(p.x+9*u*u,terrainHeight(p.x,p.z)+2.37+32*u*u,p.z+6*u);
    this.ship.rotation.z=.17*u;
    this.jets.visible=u>0;
    this.jets.scale.y=.8+Math.sin(age*44)*.1;
    for(const [i,a] of this.people.entries()){
      const k=Math.max(0,Math.min(1,(age-8.4-Math.floor(i/2)*.72)/6.4));
      a.body.visible=k>0;
      if(!a.body.visible)continue;
      const lane=.7+(i%2?.55:-.55);
      const walk=Math.max(0,(k-.42)/.58);
      const stop=this.formation(i);
      const x=p.x+lane*(1-walk)+walk*(stop.x-p.x);
      const z=k<.42?p.z-1.55-3.08*k/.42:27.37+(stop.z-27.37)*walk;
      const stride=k<1?Math.sin(k*43+i*.7):0;
      a.body.position.set(x,terrainHeight(x,z)+Math.abs(stride)*.055+.14+Math.max(0,1-k/.42)*1.18,z);
      a.body.rotation.y=k<.42?0:k<1?Math.atan2(p.x+lane-stop.x,27.37-stop.z):(stop.x+19)*.125;
      a.arms[0]!.rotation.x=-.44*stride;
      const wave=k===1&&((i===1&&age>18.9&&age<23.8)||(i===0&&age>=28.7));
      a.arms[1]!.rotation.x=wave?2.24+.33*Math.sin(age*5):.44*stride;
      a.left.rotation.x=.54*stride;a.right.rotation.x=-.54*stride;
    }
  }
  private formation(i:number){
    const lane=[1,-1,2,-2,3,-3][i%6]!;
    return {x:-19+lane*1.08,z:24.9+Math.floor(i/6)*1.3+(Math.abs(lane)-1)*.23};
  }
  shifts(time:number,leaving=10){
    for(const [i,a] of this.people.entries()){
      const r=route(i,time);
      const start=this.formation(i);
      const k=Math.min(1,Math.max(0,(leaving-i*.19)/6));
      a.body.visible=!r.rest||k<1;
      if(!a.body.visible)continue;
      const moving=k<1||r.walking;
      const x=start.x+(r.x-start.x)*k,z=start.z+(r.z-start.z)*k;
      const stride=Math.sin(time*7+i*.38);
      const speak=r.chat&&!moving&&time%32<15&&Math.floor((time%32-5)/5)===i%2;
      const sort=Math.sin((time+i%2)*Math.PI*.8);
      const working=!moving&&!r.chat;
      a.body.position.set(x,terrainHeight(x,z)+(moving&&k>0?Math.abs(stride)*.055:0)+(z>24.55?.14:0),z);
      a.body.rotation.set(working?-.09-.07*sort:0,k===0?(x+19)*.125:k<1?Math.atan2(start.x-r.x,start.z-r.z):r.yaw,speak?.055*stride:0,'YXZ');
      a.left.rotation.x=moving&&k>0?.55*stride:0;
      a.right.rotation.x=-a.left.rotation.x;
      a.arms[0]!.rotation.x=moving?-a.left.rotation.x:r.chat?0:1.16+.34*sort;
      a.arms[1]!.rotation.x=moving?a.left.rotation.x:r.chat?(speak?1+.28*stride:.09):1.16+.34*sort;
    }
  }
  mark(point?:{x:number;z:number}){
    this.marker.visible=!!point;
    if(point)this.marker.position.set(point.x,terrainHeight(point.x,point.z),point.z);
  }
  dispose(){for(const m of this.maps)m.dispose();}
}


import {route} from '../colony/shifts.ts';
