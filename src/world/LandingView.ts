import {Group, CylinderGeometry, TorusGeometry, SphereGeometry, type CanvasTexture} from 'three';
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
function residence(g:Group,west:boolean){
  drum(g,shell,0,1.53,0,1.53,5.2);
  for(const side of [-1,1]){
    drum(g,navy,side*2.59,1.53,0,1.47,.25);
    drum(g,west?rust:steel,side*2.4,1.53,0,1.6,.22);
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
  return nameplate(g,west?'B  /  06':'A  /  06',1.47,0,2.23,1.68);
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
  build(key:Lot){
    if(this.cabins.has(key))return;
    const p=lots[key],g=at(this.root,p.x,p.z);
    this.cabins.set(key,g);
    if(key==='solar'){
      panels(g);
      bar(g,navy,0,.53,-1.52,1.94,1.06,.65);
      for(let i=0;i<6;i++)bar(g,this.bank,(i-2.5)*.285,.74,-1.87,.2,.38,.05);
    }else if(key==='port')platform(g);
    else this.maps.push(residence(g,key==='west'));
    mergeStaticMeshes(g);
    g.traverse(o=>{o.castShadow=key!=='port';o.receiveShadow=true;});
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
    mergeStaticMeshes(this.ship);mergeStaticMeshes(this.jets);
    this.ship.traverse(o=>{o.castShadow=true;});
    this.ship.add(this.jets);
    const colors=[rust,enamel(0x36aaaf),enamel(0xe7ae36)];
    for(let i=0;i<12;i++){
      const body=new Group(),left=new Group(),right=new Group(),trim=colors[i%3]!;
      this.root.add(body);
      bar(body,trim,0,.84,0,.62,.68,.48);
      bar(body,steel,0,.88,.3,.54,.54,.23);
      piece(body,new SphereGeometry(.42,12,8),shell,0,1.41,0);
      piece(body,new SphereGeometry(.35,10,7),navy,0,1.4,-.15).scale.set(1,.77,.88);
      bar(body,cyan,-.1,1.51,-.423,.2,.047,.03);
      const arms:Group[]=[];
      for(const [side,leg] of [[-1,left],[1,right]] as const){
        const arm=new Group();
        body.add(arm);arms.push(arm);arm.position.set(side*.37,1.09,0);
        bar(arm,shell,0,-.24,0,.19,.6,.25);
        bar(arm,trim,0,-.52,0,.2,.13,.25);
        body.add(leg);leg.position.set(side*.16,.55,0);
        bar(leg,shell,0,-.21,0,.24,.48,.25);
        bar(leg,navy,0,-.47,-.06,.26,.16,.38);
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
      a.body.visible=k>0&&k<1;
      if(!a.body.visible)continue;
      const home=i%2?lots.east:lots.west;
      const x=p.x+(i%2?1:-1)*(1-k)+k*(home.x-p.x)+Math.sin(k*Math.PI)*(i%2?.24:-.7);
      const z=p.z-2.1+(home.z+2-p.z+2.1)*k;
      const stride=Math.sin(k*44+i*.7);
      a.body.position.set(x,terrainHeight(x,z)+Math.abs(stride)*.08+(z>25?.14:0),z);
      a.body.rotation.y=i%2?-.56:0;
      a.left.rotation.x=.54*stride;a.right.rotation.x=-.54*stride;
    }
  }
  shifts(time:number){
    for(const [i,a] of this.people.entries()){
      const r=route(i,time);
      a.body.visible=!r.rest;
      if(r.rest)continue;
      const stride=Math.sin(time*7+i*.38);
      const speak=r.chat&&!r.walking&&Math.floor(time/2)%2===i%2;
      a.body.position.set(r.x,terrainHeight(r.x,r.z)+(r.walking?Math.abs(stride)*.055:0),r.z);
      a.body.rotation.set(r.walking||r.chat?0:-.16+.06*stride,r.yaw,speak?.055*stride:0,'YXZ');
      a.left.rotation.x=r.walking?.55*stride:0;
      a.right.rotation.x=-a.left.rotation.x;
      a.arms[0]!.rotation.x=r.walking?-a.left.rotation.x:r.chat?0:.96;
      a.arms[1]!.rotation.x=r.walking?a.left.rotation.x:r.chat?(speak?1+.28*stride:.09):1.06+.42*stride;
    }
  }
  mark(point?:{x:number;z:number}){
    this.marker.visible=!!point;
    if(point)this.marker.position.set(point.x,terrainHeight(point.x,point.z),point.z);
  }
  dispose(){for(const m of this.maps)m.dispose();}
}


import {route} from '../colony/shifts.ts';
