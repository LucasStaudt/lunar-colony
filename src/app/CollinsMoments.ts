import {Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {flags} from '../progression/objectives.ts';
import {bar,cyan,windowLight} from '../rendering/OrbitModels.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';
import {toon} from '../rendering/toon.ts';
import {t} from '../ui/strings.ts';
import {crewStations,propSpot} from '../world/CrewStations.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import type {GameServices} from './services.ts';

const moments = [
  {id:'collins-wrench',owner:0,gate:flags.pulsadorUpgraded,promptKey:'returnWrench',result:'cadoFound',cue:'tool-lock'},
  {id:'collins-echo',owner:1,gate:flags.luna3Heard,promptKey:'echoBack',result:'gugaEcho',cue:'collins-echo'},
  {id:'collins-photo',owner:2,gate:flags.crewHome,promptKey:'turnPhoto',result:'photoFound',cue:'pickup'},
  {id:'collins-bloom',owner:3,gate:flags.firstPlanted,promptKey:'pollinate',result:'anneBloom',cue:'gardenSong'},
] as const;
type Moment = typeof moments[number];

function buildMoment(event:Moment){
  const station=crewStations[event.owner]!.day[0];
  const spot=propSpot(station);
  const floor=terrainHeight(spot.x,spot.z);
  const model=new Group();
  const accent=new Group();
  const {x,z}=event.owner===0 ? {x:1.48,z:19.38} : spot;
  const y=event.owner===0 ? terrainHeight(x,z)+.08 : floor+(event.owner===1?1.18:event.owner===2?.47:.32);
  model.position.set(x,y,z);
  const point:Interactable={id:event.id,x,y,z,range:2.1,promptKey:event.promptKey};
  if(event.owner===0){
    const steel=toon(0x91bdcf);
    bar(model,steel,0,0,0,.58,.061,.088);
    bar(model,toon(0xed6c25),-.12,0,0,.37,.09,.117);
    for(const sign of [-1,1]){
      bar(model,steel,.29,0,sign*.086,.19,.07,.07).rotation.y=-sign*.3;
    }
    bar(model,windowLight,-.19,0,0,.055,.095,.12);
    model.rotation.y=-.62;
    const glint=new Mesh(new TorusGeometry(.42,.015,4,24),windowLight);
    glint.rotation.x=Math.PI/2;
    accent.add(glint);
  }else if(event.owner===1){
    model.rotation.y=station.facing+Math.PI;
    for(let i=0;i<3;i++) bar(accent,cyan,(i-1)*.14,0,0,.068,1,.055);
  }else if(event.owner===2){
    bar(model,toon(0xffedcc),0,0,0,.41,.021,.46);
    bar(model,toon(0x143345),0,.014,-.03,.35,.012,.33);
    const earth=new Mesh(new SphereGeometry(.106,12,6),cyan);
    earth.position.set(0,.022,-.03);
    earth.scale.y=.06;
    model.add(earth);
    bar(model,toon(0x53a554),.014,.031,-.062,.11,.007,.074).rotation.y=.48;
    bar(accent,windowLight,0,.041,0,.018,.015,.38);
    model.rotation.y=station.facing;
  }else{
    const stem=toon(0x498c50);
    bar(model,stem,0,.32,0,.045,.64,.045);
    for(const sign of [-1,1]){
      const leaf=new Mesh(new SphereGeometry(.1,7,5),toon(0x90ca50));
      leaf.scale.set(1.65,.53,.81);
      leaf.position.set(sign*.13,.26+sign*.06,0);
      leaf.rotation.z=sign*.55;
      model.add(leaf);
    }
    accent.position.y=.61;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const petal=new Mesh(new SphereGeometry(.119,8,5),cyan);
      petal.scale.set(.74,.5,1.53);
      petal.position.set(Math.sin(a)*.14,.04,Math.cos(a)*.14);
      petal.rotation.order='YXZ';
      petal.rotation.set(-.32,a,0);
      accent.add(petal);
    }
    const heart=new Mesh(new SphereGeometry(.108,8,5),windowLight);
    heart.position.y=.09;
    accent.add(heart);
    mergeStaticMeshes(accent);
  }
  mergeStaticMeshes(model);
  model.add(accent);
  model.visible=false;
  return {event,point,model,accent,spot,floor};
}
type Encounter=ReturnType<typeof buildMoment>;

/** Local distractions, independent of mission order. A resident can finish a
 * walk before taking part. Leaving the neighbourhood releases their shift. */
export class CollinsMoments {
  private readonly scenes=moments.map(buildMoment);
  readonly points=this.scenes.map(s=>s.point);
  private active?:Encounter;
  private age=0;
  private cooldown=0;
  private ready=false;
  private lastIgnored?:Encounter;
  private replyAge=Infinity;
  private readonly host:GameServices;
  constructor(host:GameServices){
    this.host=host;
    for(const s of this.scenes)host.scene.add(s.model);
  }
  get owner(){return this.active?.event.owner;}
  get elapsed(){return this.age;}
  available(id:string){
    if(!this.points.some(p=>p.id===id))return undefined;
    return this.active?.point.id===id && this.ready && (id!=='collins-photo' || this.age>=2) && !this.host.state.hasFlag(id);
  }
  use(id:string){
    const s=this.active;
    const {state,hud}=this.host;
    if(!s || !this.available(id) || !state.setFlag(id))return false;
    if(s.event.owner===1)this.replyAge=0;
    this.host.sound(s.event.cue,{at:s.point});
    hud.showFieldLine(t(s.event.result),true);
    this.host.rings.spawn(s.point.x,s.point.y+.14,s.point.z,0,1,0,1.1,.47,{color:0x81ffe3});
    this.active=undefined;
    this.cooldown=6;
    return true;
  }
  update(dt:number,x:number,z:number,night:boolean,blocked:boolean){
    const {state,hud}=this.host;
    const quiet=blocked || hud.cardBusy || hud.inventoryOpen || hud.radioBusy || hud.hasFieldLine;
    const distance=(s:Encounter)=>Math.hypot(x-s.point.x,z-s.point.z);
    const eligible=(s:Encounter)=>state.hasFlag(s.event.gate) && !state.hasFlag(s.event.id)
      && (!night || s.event.owner===1);
    this.replyAge+=dt;
    if(this.lastIgnored && distance(this.lastIgnored)>9)this.lastIgnored=undefined;
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.active && (blocked || !eligible(this.active) || distance(this.active)>10 || (this.age>34 && distance(this.active)>4.5))){
      if(this.age>34)this.lastIgnored=this.active;
      this.active=undefined;
      this.cooldown=4;
    }
    if(!quiet && !this.active && !this.cooldown && dt>0){
      this.active=this.scenes.filter(s=>s!==this.lastIgnored && eligible(s) && distance(s)<6.4)
        .sort((a,b)=>distance(a)-distance(b))[0];
      this.age=0;
      this.ready=false;
    }
    if(this.active && this.ready && !quiet)this.age+=dt;
    for(const s of this.scenes){
      const {model,accent,event}=s;
      const done=state.hasFlag(event.id);
      model.visible=done ? distance(s)<42 : s===this.active && this.ready;
      if(!model.visible)continue;
      if(event.owner===2 && !done && this.age<2){model.visible=false;continue;}
      const wave=.5+.5*Math.sin(this.age*4);
      switch(event.owner){
        case 0:
          accent.visible=!done;
          if(done)model.position.set(s.spot.x,s.floor+.89,s.spot.z);
          else accent.scale.setScalar(.77+.28*wave);
          break;
        case 1:
          accent.children.forEach((part,i)=>{
            const delay=this.replyAge<1.1 ? i*.24 : 1.36+(2-i)*.24;
            const beat=Math.max(0,1-Math.abs(this.replyAge-delay-.09)*6);
            const h=done ? .09+i*.05+.52*beat : .14+.43*(.5+.5*Math.sin(this.age*6+i*2));
            part.scale.y=h;
            part.position.y=h/2;
          });
          break;
        case 2:
          model.rotation.x=done?-.12:-.28;
          accent.visible=!done;
          accent.position.x=.16*(2*wave-1);
          break;
        case 3:
          accent.scale.setScalar(done?1:.62+.09*wave);
          accent.rotation.x=done?.55:.32;
          break;
      }
    }
  }
  arrived(){
    if(this.ready || !this.active)return;
    this.ready=true;
    const {event,point}=this.active;
    if(event.owner===1)this.host.sound('glyph',{at:point});
    if(event.owner===0)this.host.sound('tool-wire',{at:point,intensity:.35});
  }
}

