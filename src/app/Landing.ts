import type { PerspectiveCamera } from 'three';
import type { GameServices } from './services.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { InputManager } from '../input/InputManager.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import { advancePower,finishWork,grid,landingTarget,lots,deployment,flightCrew,supplyRate,terminals } from '../progression/landing.ts';
import { orbitSites } from '../progression/orbit.ts';
import { LandingView } from '../world/LandingView.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { capsuleCollider } from '../world/collision.ts';
import { t } from '../ui/strings.ts';

export class Landing {
  private readonly host:GameServices;
  private readonly audio:AudioEngine;
  private readonly view=new LandingView();
  private readonly label=document.createElement('div');
  private readonly installed=new Set<string>();
  private age=-1;
  private disperse=-1;
  get receiving(){return this.host.state.hasFlag(terminals.tower.id)&&(!this.host.state.hasFlag('archive-receiver')||this.disperse>=0);}
  private get charge(){return this.host.state.gridCharge;}

  get active(){return this.age>=0||this.view.assembling;}
  constructor(container:HTMLElement,host:GameServices,audio:AudioEngine){
    this.host=host;this.audio=audio;
    host.scene.add(this.view.root);
    this.label.className='landing-caption';
    this.label.hidden=true;
    container.append(this.label);
  }
  interactables():Interactable[]{
    return [deployment,terminals.tower]
      .map(p=>({...p,y:terrainHeight(p.x,p.z)+.7,range:2.8}));
  }
  isAvailable(id:string){
    if(![deployment,terminals.tower].some(p=>p.id===id))return;
    return !this.view.assembling&&landingTarget(this.host.state)?.id===id;
  }
  use(id:string){
    const {state,hud}=this.host;
    if(!this.isAvailable(id))return false;
    if(!finishWork(state,id))return false;
    if(id===terminals.tower.id){
      this.age=0;
      this.audio.speak('descentLine',.35);
      this.host.sound('burn');
    }else{
      this.host.sound('build');
      this.install(true);
      const {load}=grid(state);
      hud.showToast(t('gridLoad',{beds:flightCrew.length,load}));
    }
    this.sync();
    return true;
  }
  private solid(id:string,x:number,z:number,y:number,half:number,r:number){
    const h=terrainHeight(x,z)+y;
    this.host.addSolid([capsuleCollider(id,{x:x-half,y:h,z},{x:x+half,y:h,z},r)]);
  }
  private install(animate=false){
    const p=lots.home;
    if(this.installed.has(lots.port.id)||!this.host.state.hasFlag(lots.port.id))return;
    this.installed.add(lots.port.id);
    this.view.build('port',animate);
    this.solid(p.id,p.x,p.z,1.2,2.8,1.55);
  }
  sync(){
    const s=this.host.state;
    this.install();
    this.view.mark(landingTarget(s));
    const id=terminals.tower.id;
    if(s.hasFlag(id)&&!this.installed.has(id)){
      this.installed.add(id);
      this.view.arrive();
      this.view.animate(this.active?0:20);
      this.solid(id,lots.port.x,lots.port.z,2,4.4,1.54);
      // Boarding ramp: a stair of capsules whose tops follow the treads, so it can be walked up.
      const {x,z}=lots.port,floor=terrainHeight(x,z);
      for(let i=0;i<7;i++){
        const out=1.75+i*.45,top=1.27-(out-1.47)*.36;
        this.host.addSolid([capsuleCollider(id+'-ramp'+i,{x:x+.05,y:floor+top-.4,z:z-out},{x:x+1.35,y:floor+top-.4,z:z-out},.4)]);
      }
    }

  }
  generate(seconds:number,daylight:number){
    if(advancePower(this.host.state,seconds,daylight)){
      this.host.hud.showToast(t('gridOnline'));this.host.sound('pickup');this.sync();
    }
  }
  update(x:number,z:number,daylight:number,time:number,dt:number){
    const state=this.host.state;
    this.view.root.visible=state.hasFlag(orbitSites.cargo.id)&&Math.hypot(x+14,z-24)<90;
    if(!this.view.root.visible){this.label.hidden=true;return;}
    if(!this.active&&state.hasFlag(terminals.tower.id)){
      if(!state.hasFlag('archive-receiver')){
        this.view.animate(19,dt);
        this.disperse=0;
      }else if(this.disperse>=0){
        this.disperse+=dt;
        if(this.disperse>=5.4&&this.disperse-dt<5.4)this.host.hud.showTransmission('LUNA-1',t(time>=dayCycleConfig.day?'crewNight':'crewDay'));
        this.view.shifts(time,dt,state.network,Math.max(0,this.disperse-6));
        if(this.disperse>15)this.disperse=-1;
      }else this.view.shifts(time,dt,state.network);
    }
    const target=landingTarget(state);
    this.view.mark(target);
    this.view.bank.color.setHex(state.hasFlag(terminals.battery.id)?daylight>.1?0x53ffd4:0x6acfff:0xffb044);
    this.label.classList.toggle('is-meter',!this.active);
    if(this.active)return;
    const near=state.hasFlag(lots.port.id)&&Math.hypot(x-lots.home.x,z-lots.home.z)<3.5;
    this.label.hidden=!near;
    if(near){
      const network=grid(state);
      this.label.textContent=t('powerMeter',{kw:supplyRate(daylight).toFixed(1),percent:Math.floor(this.charge*100/6),load:network.load,beds:Math.min(network.beds,flightCrew.length)});
    }
  }
  frame(dt:number,input:InputManager,cam:PerspectiveCamera){
    const locked=input.pointerLocked;
    input.consumeLook({x:0,y:0});input.consumeZoom();
    for(const key of ['jump','scan','tool','journal','inventory','rotate','slide','page1','page2','page3'] as const)input.consumePress(key);
    if(input.consumePress('mute')&&locked)this.audio.cycleMode();
    const skip=input.consumePress('interact');
    if(!locked)dt=0;
    const work=this.view.construction;
    if(work){
      const lot=lots[work.key],y=terrainHeight(lot.x,lot.z),pad=work.key==='port';
      this.view.root.visible=true;
      this.view.mark();
      const part=this.view.advance(locked&&skip?5:dt);
      if(part!==undefined){
        this.host.sound(part===3?'built':part===2?'tool-wire':'tool-lock');
        this.host.dust.burst(lot.x,y+.13,lot.z,20,1.8,.6);
      }
      this.label.hidden=!locked||part===3;
      this.label.textContent=t(this.view.stage===0?'makingFrame':this.view.stage===1?'makingHull':'makingPower')+'   ·   '+t('skipPort');
      const angle=.62-work.age*.085;
      const radius=(pad?21:8)*Math.max(1,1.22/cam.aspect);
      cam.position.set(lot.x+Math.sin(angle)*radius,y+(pad?10:4.4),lot.z+Math.cos(angle)*radius);
      cam.lookAt(lot.x+1.5,y+1,lot.z-5);
      cam.updateMatrixWorld();
      return;
    }
    const prev=this.age;
    this.age+=dt;
    const p=lots.port,y=terrainHeight(p.x,p.z);
    if(prev<8&&this.age>=8){
      this.host.sound('hull');this.host.dust.burst(p.x,y+.25,p.z,52,4,1);
      this.host.rings.spawn(p.x,y+.3,p.z,0,1,0,9,1);
    }
    this.audio.cutscene('landing',this.age);
    const at=(time:number)=>prev<time&&this.age>=time;
    if(at(2.6)||at(5.1)||at(7))this.host.sound('burn');
    if(at(8.7))this.host.sound('separate');
    if(at(10.1)||at(12))this.host.sound('air-refill');
    if(at(11.2))this.host.sound('door');
    if(at(13.2)||at(13.7)||at(14.6))this.host.sound('land',{intensity:.35});
    if(at(14))this.audio.speak('homeLine');
    if(at(18.9))this.audio.speak('crewAskText');
    if(at(23.8))this.audio.speak('crewReplyText');
    if(at(28.7))this.audio.speak('crewGiftText');
    if(at(31.4)||at(33))this.host.sound('suit-rub');
    if(this.age>34||(locked&&skip)){
      this.audio.hush();this.audio.endCutscene();this.label.hidden=true;
      this.age=-1;this.view.animate(20);
      this.host.hud.showToast(t('flightDetail'));
      return;
    }
    this.view.animate(this.age,dt);
    this.label.hidden=!locked;
    this.label.textContent=t(this.age<4?'descentLine':this.age<14?'unloadLine':this.age<18.9?'homeLine':this.age<23.8?'crewAskText':this.age<28.7?'crewReplyText':'crewGiftText')+'   ·   '+t('skipPort');
    if(this.age<8.6){
      const u=Math.max(0,1-this.age/8);
      cam.position.set(p.x-9+this.age*.7,y+5+u*7,p.z+17);
      cam.lookAt(this.view.ship.position);
    }else if(this.age<16){
      const u=(this.age-8.6)/7.4;
      cam.position.set(-5-u*3,y+6+u*1.4,29-u*7);
      cam.lookAt(-17,y+1.3,29-u*3.4);
    }else{
      const close=Math.min(1,(this.age-16)/6);
      cam.position.set(-14-close*2,y+4.1-close*1.66,18.7+close*2.5);
      cam.lookAt(-18.7+close*.7,y+1.36,25.4);
    }
    cam.updateMatrixWorld();
  }
  dispose(){this.label.remove();this.view.dispose();}
}

import {dayCycleConfig} from '../world/dayCycle.ts';
