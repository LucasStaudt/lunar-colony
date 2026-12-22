import {requestAt,reinforce} from '../colony/requests.ts';
import {ColonySurvey, echoDuration, unstaffedSite} from '../progression/colonySurvey.ts';
import {Footfalls} from '../audio/Footfalls.ts';
import {CrewPick,Dispatch} from './Dispatch.ts';
import {blocked,staff,capacity,settle,type Site} from '../colony/freight.ts';
import {lake,nivea,niveaCeiling,niveaPlace,niveaSites,ventLift,ventPhase,vents} from '../world/niveaLand.ts';
import {embers,embersX,overEmbers,tunnelLimits,vesper,vesperPlace,vesperSites} from '../world/vesperLand.ts';
import {Outpost} from '../world/Outpost.ts';
import {planets,contracts} from '../progression/afterglow.ts';
import {chambers} from '../progression/chambers.ts';
import type {CameraRig} from '../rendering/CameraRig.ts';
import type {InputManager} from '../input/InputManager.ts';
import {Jetpack} from '../player/Jetpack.ts';
import {PlayerController,type MoveIntent} from '../player/PlayerController.ts';
import {astronautConfig} from '../player/PlayerConfig.ts';
import type {GameServices} from './services.ts';
import {JetMeter} from '../ui/JetMeter.ts';
import {readMoveInput} from './systems/moveInput.ts';
import {t} from '../ui/strings.ts';

type Site3=typeof niveaSites[number]|typeof vesperSites[number];
/** Boots hold about 50°. Anything steeper is a wall: jump, fly or go round. */
const steepLimit=1.2;

export class PlanetRun {
  private readonly view:Outpost;
  private readonly dispatch:Dispatch;
  private readonly pick:CrewPick;
  private landed=6;
  private greeting=0;
  private place?:string;
  private placeTime=0;
  private gift?:Site3;
  private giftTime=0;
  private rest=0;
  private readonly player:PlayerController;
  private jet=new Jetpack();
  private rig?:CameraRig;
  private readonly panel=document.createElement('div');
  private readonly tip=document.createElement('div');
  private readonly look={x:0,y:0};
  private readonly feet=new Footfalls();
  private readonly intent:MoveIntent={moveX:0,moveZ:0,jumpHeld:false,jumpPressed:false,run:false};
  private survey=new ColonySurvey();
  private readonly gauge=document.createElement('div');
  private readonly meter=new JetMeter();
  private time=0;
  private arrival=0;
  private thanks=0;
  private readonly host:GameServices;
  private failed=false;
  private boostReady=false;
  private flash=0;
  private intro=0;
  // A separate one-shot jump assist on both worlds, sized by their gravity.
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
    return {terrain:id,jet:this.jet.firing,industry,...(v.rover?.driving?v.rover.soundFrame:{})};
  }
  get scene(){return this.view.scene;}

  constructor(container:HTMLElement,host:GameServices,site:Site){
    this.host=host;
    this.dispatch=new Dispatch(container);
    this.pick=new CrewPick(container);
    this.view=new Outpost(planets.find(p=>p.id===site)!);
    this.player=this.arrive();
    this.panel.className='hollow-bar';
    this.tip.className='hollow-line';
    this.gauge.className='vein-gauge';
    this.gauge.hidden=true;
    container.append(this.panel,this.tip,this.gauge,this.meter.root);
  }

  private get faceRing(){
    return this.view.nodes.every(n=>this.host.state.hasFlag(n.id));
  }

  private arrive(){
    const v=this.view;
    const p=new PlayerController({...astronautConfig,gravity:v.world.gravity,spawn:{x:0,z:-5,facing:this.faceRing?0:Math.PI}},
      {heightAt:v.heightAt,obstacles:v.solids,columns:v.columns,boundsRadius:v.ice?nivea.radius:vesper.radius,steepLimit});
    p.runScale=this.host.state.hasFlag(contracts[0].id)||this.host.state.hasFlag('nivea-lake')?1.25:1;
    p.edgeGraceBonus=this.host.state.hasFlag(chambers[2].id)?.16:0;
    p.airControlScale=this.host.state.hasFlag(chambers[0].id)?1.35:1;
    this.jet=new Jetpack(v.world.gravity);
    this.jet.tank=this.host.state.hasFlag('nivea-ship')?1.6:1;
    v.nivea?.settle(id=>this.host.state.hasFlag(id));
    this.jet.breath=this.host.state.hasFlag('vesper-wind')?2:1;
    p.jumpScale=this.host.state.hasFlag('vesper-forge')?1.225:1;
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
    this.pick.box.hidden=true;
    if(!locked){this.meter.set(null,false);return false;}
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

    this.landed=Math.max(0,this.landed-dt);
    this.greeting=Math.max(0,this.greeting-dt);
    // Nobody works here yet: choose on the spot, without opening the route desk.
    if(!desk.open&&this.arrival<=1.2&&s.hasFlag(id)&&unstaffedSite(s,id)){
      const i=one?0:two?1:three?2:-1;
      if(i>=0){
        if(settle(s,id,i)){
          this.view.welcome(i,this.time);
          this.greeting=6;
          this.host.sound('portal');
        }else this.host.sound('warning');
      }
      if(unstaffedSite(s,id)){
        this.pick.box.hidden=false;
        this.pick.draw(s,id);
      }
    }
    const v=this.view,actor=this.player,state=this.host.state;
    const has=(id:string)=>state.hasFlag(id);
    if(!this.rig){
      this.rig=worldRig.vaultCamera(v.heightAt,v.blockers,v.solidAt);
      const settled=this.faceRing;
      this.rig.pitch=settled?.19:.085;
      if(settled)this.rig.yaw=Math.PI;
    }
    const rig=this.rig;
    const move=this.intent;
    if(has(v.world.id))v.bringRover(this.host.sound);
    const rover=v.rover,mods={hop:has('rover-hop'),drive:has('rover-drive'),tuned:has('vesper-bones')};
    const hopping=!!rover?.driving&&input.consumePress('jump');
    const axes=readMoveInput(input,rig.forwardX,rig.forwardZ,{locked:desk.open,reading:desk.open,driving:!!rover?.driving},move);
    const steps=Math.max(1,Math.ceil(dt*90));
    for(let i=0;i<steps;i++){
      if(rover){
        v.bodyY=rover.y;
        rover.step(dt/steps,actor,desk.open?0:axes.forward,desk.open?0:axes.strafe,hopping&&i===0,input.isDown('run'),mods);
        if(rover.driving)continue;
      }
      const grounded=actor.grounded;
      if(grounded)this.boostReady=false;
      if(!grounded&&move.jumpPressed&&this.boostReady&&!input.isDown('jet')){
        this.boost();
        move.jumpPressed=false;
      }
      if(this.jet.step(actor,dt/steps,!desk.open&&input.isDown('jet'),move))this.host.sound('jet-on');
      if(this.jet.firing){move.jumpHeld=move.blockSlide=true;move.jumpPressed=false;}
      v.bodyY=actor.position.y;
      actor.fixedUpdate(dt/steps,move);
      if(v.ice)this.iceRules(dt/steps);
      else this.dustRules();
      if(grounded&&!actor.grounded&&actor.velocity.y>0&&!this.jet.firing)this.boostReady=true;
      if(this.jet.firing||this.flash>0){
        this.intro=0;
        if(!has('jet-guided'))state.setFlag('jet-guided');
      }
      this.feet.after(actor,grounded,dt/steps,v.ice?'ice-step':'sand-step',this.host.sound,this.jet.firing);
      move.jumpPressed=move.slidePressed=false;
    }
    const pos=actor.position;
    v.follow(pos);
    const boarded=!desk.open&&use&&this.board();
    const press=use&&!boarded;
    const found=this.explore(dt,press&&!desk.open);
    const distance=(p:{x:number;z:number})=>Math.hypot(p.x-pos.x,p.z-pos.z);
    const remaining=v.nodes.filter(n=>!has(n.id)).sort((a,b)=>distance(a)-distance(b));
    const nearest=remaining[0];
    const within=nearest&&distance(nearest)<3.8&&Math.abs(pos.y-nearest.y)<2;
    const atGate=distance(v.base)<3.2&&actor.grounded;
    if(atGate&&press&&!desk.open&&!rover?.driving&&has(v.world.id)&&this.arrival<=0){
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
    v.suit.root.visible=!rover?.driving;
    rover?.draw(mods);
    v.vesper?.update(this.time,dt,has);
    const nozzle=v.suit.jetVisual(true,this.jet.firing||this.flash>0,this.jet.fuel,this.jet.cruise);
    v.wash.update(dt,nozzle,this.jet.fuel,v.heightAt,v.columns);
    this.arrival=Math.max(0,this.arrival-dt);
    const echo=this.survey.echo>0;
    v.nivea?.update(this.time,dt,has,v.below,pos);
    v.draw(this.time,has,target,5.6-this.arrival,echo);
    if(mining&&!collected&&nearest&&this.survey.ready)nearest.light.color.setHex(0x80ffd4);
    if(built&&this.arrival<1)v.operate(state.network,this.time,dt);
    v.cargo.visible=task===v.cargo.position;
    v.radiator.visible=plant.reinforced;
    v.solidify();
    if(task){
      v.guide.visible=true;
      if(v.ice){
        const joint=v.nodes[has('nivea-thawed')?2:1]!;
        joint.light.color.setHex(0xcbffff);
        joint.core.scale.y=1.3;
      }
    }
    if(rover?.driving)rover.follow(dt,rig,!!(this.look.x||this.look.y));
    rig.update(dt,desk.open?0:this.look.x,desk.open?0:this.look.y,desk.open?0:zoom,rover?.driving?rover.focus:pos);
    const delta=Math.atan2(target.x-pos.x,target.z-pos.z)-Math.atan2(rig.forwardX,rig.forwardZ);
    const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(delta*4/Math.PI)%8+8)%8];
    this.panel.textContent=v.world.name+'   ·   '+(rover?.driving?t('roverKeys'):t('jetKey'))+'   ·   '+t('niveaFound')+' '+this.sites.filter(p=>has(p.id)).length+'/3'+'   ·   '+t('returnMoon');
    this.tip.hidden=this.panel.hidden=desk.open;
    this.meter.set(desk.open||rover?.driving?null:this.jet.fuel,this.jet.recharging);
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
    else if(this.greeting>0)hint=t(v.ice?'crewNivea':'crewVesper');
    else if(built&&unstaffedSite(state,v.world.id))hint=t('assignNow');
    else if(this.landed>0)hint=t(v.ice?'gravityNivea':'gravityVesper');
    else if(this.thanks>0)hint=t('sixCycles');
    else if(task)hint=t(v.ice?'warmJoint':has('vesper-cooler')?'fitCooler':'takeCooler')+
      (v.ice?(has('nivea-thawed')?'  1/2':'  0/2'):'')+bearing;
    else if(built&&!blocked(plant)&&v.blooms.some(b=>distance(b.root.position)<3))
      hint=t(v.ice?'bloomWater':'bloomAmber')+'   ·   '+plant.stock+'/'+capacity;
    else if(atGate&&built&&!blocked(plant))hint=t('returnGate')+'   ·   J '+t('routeDesk');
    else if(high&&distance(high)<11&&pos.y<high.y-1.1)
      hint=t(this.jet.fuel<.08?'rechargeHelp':'climbHelp')+bearing;
    else if(high&&distance(high)<9&&distance(high)>3.7&&!actor.grounded&&pos.y>=high.y)
      hint=t('advanceHelp')+bearing;
    else if(this.intro>0&&!v.ice&&!built&&!within&&nearest)hint=t('jetHelp');
    if(!desk.open&&this.arrival<=0){
      if(this.giftTime>0)hint=t(this.gift!.gift);
      else if(found)hint='E · '+t(found.promptKey);
      else if(this.placeTime>0)hint=t(this.place as Site3['key']);
      else if(rover&&!rover.driving&&rover.near(pos))hint='E · '+t('roverBoard');
      else if(built&&distance(v.base)>58)hint=t('niveaHome')+'   '+arrow+' '+Math.round(distance(v.base))+' m';
    }
    this.tip.textContent=hint;
    return false;
  }

  private get sites():readonly Site3[]{return this.view.ice?niveaSites:vesperSites;}

  /** E gets in and out of the rover before it does anything else. */
  private board(){
    const rover=this.view.rover;
    if(!rover)return false;
    if(rover.driving)rover.exit(this.player);
    else if(rover.near(this.player.position))rover.enter();
    else return false;
    return true;
  }

  /** Tunnel walls, and embers that throw you back instead of hurting. */
  private dustRules(){
    const p=this.player,q=p.position;
    const walls=tunnelLimits(q.x,q.z,q.y,.6);
    if(walls){
      if(q.x!==walls.x){q.x=walls.x;p.velocity.x=0;}
      if(q.y>walls.top-astronautConfig.height){
        q.y=walls.top-astronautConfig.height;
        if(p.velocity.y>0)p.velocity.y=0;
      }
    }
    if(!overEmbers(q.x,q.z)||q.y>embers.level+.15)return;
    q.y=embers.level+.15;
    const away=Math.sign(q.x-embersX(q.z))||1;
    p.pulseJump(7.4,0,away*7,0,9);
    this.host.sound('warning');
    this.host.addTrauma(.2);
  }

  /** The roof of the chamber, and the vents that throw you into the air. */
  private iceRules(dt:number){
    const p=this.player,q=p.position;
    this.rest=Math.max(0,this.rest-dt);
    const roof=niveaCeiling(q.x,q.z,q.y)-astronautConfig.height;
    if(q.y>roof){
      q.y=roof;
      if(p.velocity.y>0)p.velocity.y=0;
    }
    if(this.rest>0||!p.grounded)return;
    const i=vents.findIndex(n=>Math.hypot(n.x-q.x,n.z-q.z)<1.7);
    if(i<0||!ventPhase(i,this.time).blow)return;
    p.pulseJump(ventLift,0,0,0,Infinity);
    this.rest=1;
    this.boostReady=true;
    this.host.sound('thaw');
  }

  /** Named places greet you once per visit; each heart gives something that lasts. */
  private explore(dt:number,use:boolean){
    const q=this.player.position,s=this.host.state;
    this.placeTime=Math.max(0,this.placeTime-dt);
    this.giftTime=Math.max(0,this.giftTime-dt);
    const here=this.view.ice?niveaPlace(q.x,q.z,q.y):vesperPlace(q.x,q.z,q.y);
    if(here&&here!==this.place){
      this.placeTime=3.4;
      this.host.sound('glyph');
    }
    if(here)this.place=here;
    if(this.view.rover?.driving)return;
    const level=(id:Site3['id'])=>id==='nivea-lake'?q.y<lake.level-3:id==='vesper-forge'?q.y<6:this.view.ice?q.y>=lake.level-3:q.y>-3;
    const site=this.sites.find(p=>!s.hasFlag(p.id)&&Math.hypot(p.x-q.x,p.z-q.z)<p.reach&&level(p.id));
    if(!site||!use)return site;
    s.setFlag(site.id);
    this.gift=site;
    this.giftTime=7;
    this.jet.tank=s.hasFlag('nivea-ship')?1.6:1;
    if(s.hasFlag('nivea-lake'))this.player.runScale=1.25;
    if(s.hasFlag('vesper-forge'))this.player.jumpScale=1.225;
    this.jet.breath=s.hasFlag('vesper-wind')?2:1;
    this.view.suit.scanPulse();
    this.host.sound('plant');
    this.host.sound('gardenSong');
    return;
  }

  dispose(){
    this.view.dispose();
    this.dispatch.box.remove();
    this.pick.box.remove();
    this.gauge.remove();
    this.panel.remove();
    this.meter.root.remove();
    this.tip.remove();
  }
}
