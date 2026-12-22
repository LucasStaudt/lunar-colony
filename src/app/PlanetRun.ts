import {nextCall,requestAt,reinforce} from '../colony/requests.ts';
import {ColonySurvey, echoDuration, unstaffedSite} from '../progression/colonySurvey.ts';
import {Footfalls} from '../audio/Footfalls.ts';
import {Dispatch} from './Dispatch.ts';
import {blocked,staff,capacity} from '../colony/freight.ts';
import {Outpost} from '../world/Outpost.ts';
import {planets,contracts} from '../progression/afterglow.ts';
import {chambers} from '../progression/chambers.ts';
import type {CameraRig} from '../rendering/CameraRig.ts';
import type {InputManager} from '../input/InputManager.ts';
import {Jetpack} from '../player/Jetpack.ts';
import {PlayerController,type MoveIntent} from '../player/PlayerController.ts';
import {astronautConfig} from '../player/PlayerConfig.ts';
import type {GameServices} from './services.ts';
import {readMoveInput} from './systems/moveInput.ts';
import {t} from '../ui/strings.ts';

export class PlanetRun {
  private view:Outpost;
  private readonly dispatch:Dispatch;
  private player:PlayerController;
  private jet=new Jetpack();
  private rig?:CameraRig;
  private readonly panel=document.createElement('div');
  private readonly tip=document.createElement('div');
  private readonly look={x:0,y:0};
  private readonly feet=new Footfalls();
  private readonly intent:MoveIntent={moveX:0,moveZ:0,jumpHeld:false,jumpPressed:false,run:false};
  private survey=new ColonySurvey();
  private readonly gauge=document.createElement('div');
  private time=0;
  private arrival=0;
  private thanks=0;
  private readonly host:GameServices;
  private failed=false;
  private boostReady=false;
  private flash=0;
  private intro=0;
  // A separate one-shot jump assist on the two low-gravity worlds.
  // Keep lateral motion and clear the lip even when Space is released early.
  private boost(){
    const p=this.player,v=this.view;
    let height=3;
    for(const n of v.nodes){
      if(Math.hypot(n.x-p.position.x,n.z-p.position.z)<13)
        height=Math.max(height,n.y-p.position.y+1.15);
    }
    const speed=Math.sqrt(2*v.world.gravity*height);
    p.pulseJump(Math.max(speed,p.velocity.y),0,0,0,Infinity);
    this.boostReady=false;
    this.flash=.32;
    this.host.sound('jet-on');
  }
  get soundFrame(){
    const v=this.view,id=v.world.id,net=this.host.state.network,p=this.player.position;
    const operating=staff(net,id)>0&&!blocked(net[id])&&net[id].stock<capacity;
    const industry=operating?Math.max(0,1-Math.hypot(p.x,p.z-9)/21):0;
    return {terrain:id,jet:this.jet.firing,industry};
  }
  get scene(){return this.view.scene;}

  constructor(container:HTMLElement,host:GameServices){
    this.host=host;
    this.dispatch=new Dispatch(container);
    const vacant=unstaffedSite(host.state);
    const next=vacant ?? nextCall(host.state) ?? (host.state.hasFlag('vesper')&&!host.state.hasFlag('nivea')?'nivea':'vesper');
    this.view=new Outpost(next==='nivea'?planets[1]:planets[0]);
    this.player=this.arrive();
    this.panel.className='hollow-bar';
    this.tip.className='hollow-line';
    this.gauge.className='vein-gauge';
    this.gauge.hidden=true;
    container.append(this.panel,this.tip,this.gauge);
  }

  private get faceRing(){
    return this.view.nodes.every(n=>this.host.state.hasFlag(n.id));
  }

  private arrive(){
    const v=this.view;
    const p=new PlayerController({...astronautConfig,gravity:v.world.gravity,spawn:{x:0,z:-5,facing:this.faceRing?0:Math.PI}},
      {heightAt:v.heightAt,obstacles:[],columns:v.columns,boundsRadius:46});
    p.runScale=this.host.state.hasFlag(contracts[0].id)?1.25:1;
    p.edgeGraceBonus=this.host.state.hasFlag(chambers[2].id)?.16:0;
    p.airControlScale=this.host.state.hasFlag(chambers[0].id)?1.35:1;
    this.jet=new Jetpack();
    this.survey=new ColonySurvey();
    this.rig=undefined;
    this.arrival=0;
    this.thanks=0;
    v.suit.seedSuit.setStage(2);
    this.failed=false;
    this.boostReady=false;
    this.flash=0;
    this.intro=this.host.state.hasFlag('jet-guided')?0:6;
    this.host.sound('portal');
    return p;
  }

  frame(dt:number,input:InputManager,worldRig:CameraRig){
    const locked=input.pointerLocked;
    this.gauge.hidden=true;
    this.tip.hidden=this.panel.hidden=!locked;
    input.consumeLook(this.look);
    const zoom=input.consumeZoom();
    for(const key of ['tool','inventory','trackRoute','roverMission'] as const)input.consumePress(key);
    const use=input.consumePress('interact'),scan=input.consumePress('scan');
    const one=input.consumePress('page1'),two=input.consumePress('page2'),exit=input.consumePress('rotate');
    const journal=input.consumePress('journal'),three=input.consumePress('page3');
    const desk=this.dispatch,s=this.host.state,id=this.view.world.id;
    desk.box.hidden=!locked||!desk.open;
    if(!locked)return false;
    if(exit){this.host.sound('portal');return true;}
    this.time+=dt;
    this.flash=Math.max(0,this.flash-dt);
    if(!desk.open)this.intro=Math.max(0,this.intro-dt);
    if(journal&&s.hasFlag(id)){
      desk.toggle();
      this.host.sound(desk.open?'ui-open':'ui-close');
    }
    if(desk.open){
      input.consumePress('jump');input.consumePress('slide');

      const seat=one?0:two?1:three?2:-1;
      if(seat>=0||use||scan)this.host.sound(desk.order(s,id,seat,use,this.time)?'depart':'warning');
      desk.draw(s,id,this.time);
    }

    const choice=one?planets[0]:two?planets[1]:null;
    if(!desk.open&&choice&&choice!==this.view.world){
      this.view.dispose();
      this.view=new Outpost(choice);
      this.player=this.arrive();
    }
    const v=this.view,actor=this.player,state=this.host.state;
    const has=(id:string)=>state.hasFlag(id);
    if(!this.rig){
      this.rig=worldRig.vaultCamera();
      const settled=this.faceRing;
      this.rig.pitch=settled?.19:.085;
      if(settled)this.rig.yaw=Math.PI;
    }
    const rig=this.rig;
    const move=this.intent;
    readMoveInput(input,rig.forwardX,rig.forwardZ,{locked:desk.open,reading:desk.open,driving:false},move);
    const steps=Math.max(1,Math.ceil(dt*90));
    for(let i=0;i<steps;i++){
      const grounded=actor.grounded;
      if(grounded)this.boostReady=false;
      if(!grounded&&move.jumpPressed&&this.boostReady&&!input.isDown('jet')){
        this.boost();
        move.jumpPressed=false;
      }
      if(this.jet.step(actor,dt/steps,!desk.open&&input.isDown('jet'),move))this.host.sound('jet-on');
      if(this.jet.firing){move.jumpHeld=move.blockSlide=true;move.jumpPressed=false;}
      actor.fixedUpdate(dt/steps,move);
      if(grounded&&!actor.grounded&&actor.velocity.y>0&&!this.jet.firing)this.boostReady=true;
      if(this.jet.firing||this.flash>0){
        this.intro=0;
        if(!has('jet-guided'))state.setFlag('jet-guided');
      }
      this.feet.after(actor,grounded,dt/steps,v.ice?'ice-step':'sand-step',this.host.sound,this.jet.firing);
      move.jumpPressed=move.slidePressed=false;
    }
    const pos=actor.position;
    const distance=(p:{x:number;z:number})=>Math.hypot(p.x-pos.x,p.z-pos.z);
    const remaining=v.nodes.filter(n=>!has(n.id)).sort((a,b)=>distance(a)-distance(b));
    const nearest=remaining[0];
    const within=nearest&&distance(nearest)<3.8&&Math.abs(pos.y-nearest.y)<2;
    const atGate=distance(v.base)<3.2&&actor.grounded;
    if(atGate&&use&&!desk.open&&has(v.world.id)&&this.arrival<=0){
      this.host.sound('portal');
      return true;
    }
    let collected=false;
    const mining=!desk.open && !v.ice && within && actor.grounded && !has(v.world.id);
    if (v.ice && !desk.open && nearest && !has(v.world.id)) {
      if (scan) {
        v.suit.scanPulse();
        this.host.sound('radar');
      }
      collected=this.survey.listen(dt,scan,actor.grounded && distance(nearest)<2.7);
      v.scanIce(pos,echoDuration-this.survey.echo);
    } else if (!v.ice) {
      const result=this.survey.extract(dt,mining?nearest!.id:'',use);
      collected=result==='amber';
      if(result==='warning')this.host.sound('warning');
      if(mining&&!collected){
        this.gauge.hidden=false;
        this.gauge.style.setProperty('--needle',this.survey.needle*100+'%');
        this.gauge.style.setProperty('--margin',this.survey.margin*100+'%');
        this.gauge.classList.toggle('ready',this.survey.ready);
      }
    }
    if(collected && nearest){
      state.setFlag(nearest.id);
      remaining.shift();
      v.suit.scanPulse();
      this.host.sound(v.ice?'water':'amber');
    }else if(!nearest&&!has(v.world.id)&&atGate&&use){
      state.setFlag(v.world.id);
      this.arrival=5.6;
      this.host.sound('plant');
      this.host.sound('gardenSong');
      rig.yaw=Math.PI;
      rig.pitch=.31;
    }
    const built=has(v.world.id),plant=state.network[v.world.id];
    const repair=v.nodes[v.ice?0:2]!;
    const call=requestAt(state,v.world.id);
    const destination=()=>v.ice?v.nodes[has('nivea-thawed')?2:1]!:
      has('vesper-cooler')?repair:v.cargo.position;
    let task=call?.upgrade?destination():undefined;
    this.thanks=Math.max(0,this.thanks-dt);
    if(task&&!desk.open&&distance(task)<2.6&&Math.abs(pos.y-task.y)<1.7&&(v.ice?this.jet.firing:use)){
      const flag=v.ice?'nivea-thawed':'vesper-cooler';
      v.suit.scanPulse();
      this.host.sound(v.ice?'thaw':'valve');
      if(!has(flag)){
        state.setFlag(flag);
        task=destination();
      }else{
        reinforce(state,v.world.id);
        task=undefined;
        this.thanks=4;
        this.host.sound('gardenSong');
      }
    }
    if(!task&&built&&!desk.open&&blocked(plant)&&distance(repair)<3.8&&Math.abs(pos.y-repair.y)<2&&(v.ice?scan:use)){
      plant.heat=0;
      v.suit.scanPulse();
      this.host.sound(v.ice?'thaw':'valve');
    }
    if(blocked(plant)&&!this.failed)this.host.sound('fault');
    this.failed=blocked(plant);
    const target=task??(built&&blocked(plant)?repair:remaining[0]??v.base);
    v.suit.update(actor,1,dt);
    const nozzle=v.suit.jetVisual(true,this.jet.firing||this.flash>0,this.jet.fuel,this.jet.cruise);
    v.wash.update(dt,nozzle,this.jet.fuel,v.heightAt,v.columns);
    this.arrival=Math.max(0,this.arrival-dt);
    const echo=this.survey.echo>0;
    v.draw(this.time,has,target,5.6-this.arrival,echo);
    if(mining&&!collected&&nearest&&this.survey.ready)nearest.light.color.setHex(0x80ffd4);
    if(built&&this.arrival<1)v.operate(state.network,this.time,dt);
    v.cargo.visible=task===v.cargo.position;
    v.radiator.visible=plant.reinforced;
    if(task){
      v.guide.visible=true;
      if(v.ice){
        const joint=v.nodes[has('nivea-thawed')?2:1]!;
        joint.light.color.setHex(0xcbffff);
        joint.core.scale.y=1.3;
      }
    }
    rig.update(dt,desk.open?0:this.look.x,desk.open?0:this.look.y,desk.open?0:zoom,pos);
    const delta=Math.atan2(target.x-pos.x,target.z-pos.z)-Math.atan2(rig.forwardX,rig.forwardZ);
    const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(delta*4/Math.PI)%8+8)%8];
    this.panel.textContent=v.world.name+'   ·   '+t('jetKey')+' '+Math.round(this.jet.fuel*100)+'%   ·   1 Véspera   2 Nívea   ·   '+t('returnMoon');
    this.tip.hidden=this.panel.hidden=desk.open;
    const bearing='   '+arrow+' '+Math.round(distance(target))+' m';
    const high=v.ice?undefined:task??(built&&blocked(plant)?repair:remaining[0]);
    let hint=built?desk.prompt(state,v.world.id)+(blocked(plant)?bearing:state.network.flight?'   ·   '+desk.trip(state):''):
      (remaining.length?t(v.world.material)+'   '+(3-remaining.length)+'/3':t('assembleBase'))+bearing;
    if(!built&&remaining.length){
      const progress='  '+(3-remaining.length)+'/3';
      if(v.ice)hint=echo?t('followWater')+progress+bearing+' · '+Math.ceil(this.survey.echo)+' s':t('iceCore')+progress;
      else if(mining&&!collected)hint=t(this.survey.ready?'strikeAmber':'timeAmber')+progress;
    }
    if(this.arrival>1.2)hint=t('rootHelp');
    else if(this.arrival>0)hint=t('outpostReady',{name:v.world.name});
    else if(built&&unstaffedSite(state)===v.world.id)hint=t('assignNow');
    else if(this.thanks>0)hint=t('sixCycles');
    else if(task)hint=t(v.ice?'warmJoint':has('vesper-cooler')?'fitCooler':'takeCooler')+
      (v.ice?(has('nivea-thawed')?'  1/2':'  0/2'):'')+bearing;
    else if(atGate&&built&&!blocked(plant))hint=t('returnGate')+'   ·   J '+t('routeDesk');
    else if(high&&distance(high)<11&&pos.y<high.y-1.1)
      hint=t(this.jet.fuel<.08?'rechargeHelp':'climbHelp')+bearing;
    else if(high&&distance(high)<9&&distance(high)>3.7&&!actor.grounded&&pos.y>=high.y)
      hint=t('advanceHelp')+bearing;
    else if(this.intro>0&&!v.ice&&!built&&!within&&nearest)hint=t('jetHelp');
    this.tip.textContent=hint;
    return false;
  }

  dispose(){
    this.view.dispose();
    this.dispatch.box.remove();
    this.gauge.remove();
    this.panel.remove();
    this.tip.remove();
  }
}
