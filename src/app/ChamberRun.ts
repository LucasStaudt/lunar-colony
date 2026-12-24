import {Footfalls} from '../audio/Footfalls.ts';
import {flags} from '../progression/objectives.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {CameraRig} from '../rendering/CameraRig.ts';
import {PlayerController, type MoveIntent} from '../player/PlayerController.ts';
import {playerConfig} from '../player/PlayerConfig.ts';
import {AxisTravel} from '../progression/axis.ts';
import {Balance, chambers, layout, type Chamber} from '../progression/chambers.ts';
import {GravityVault} from '../world/GravityVault.ts';
import {readMoveInput} from './systems/moveInput.ts';
import type {GameServices} from './services.ts';
import {t} from '../ui/strings.ts';
import {LeaveGuard} from '../ui/LeaveGuard.ts';
import {moveTowards} from '../utils/math.ts';

export class ChamberRun {
  readonly view:GravityVault;
  readonly site:Chamber;
  private readonly first:boolean;
  private readonly axis?:AxisTravel;
  private readonly pads:ReturnType<typeof layout>;
  private readonly solid:ReturnType<typeof layout>;
  private readonly seals=new Set<number>();
  private readonly balance=new Balance();
  private readonly tuning={...playerConfig,spawn:{x:0,z:0,facing:Math.PI},gravity:3.5,jumpSpeed:5.2,airAcceleration:16,walkSpeed:4.8,runSpeed:7.4};
  private readonly player:PlayerController;
  private rig?:CameraRig;
  private readonly feet=new Footfalls();
  private readonly intent:MoveIntent={moveX:0,moveZ:0,run:false,jumpPressed:false,jumpHeld:false};
  private readonly look={x:0,y:0};
  private readonly panel=document.createElement('div');
  private readonly tip=document.createElement('div');
  private heavy=false;
  private checkpoint=0;
  private time=0;
  private won=false;
  private recovery=0;

  constructor(container:HTMLElement,site:Chamber,host:GameServices) {
    this.site=site;
    this.first=site.id===chambers[0].id;
    if(site.id===chambers[2].id)this.axis=new AxisTravel();
    this.pads=layout(site);
    this.solid=this.pads.filter(p=>p.role!=='span' && p.face===this.axis?.face);
    this.updateHeights(Infinity);
    const start=this.pads[0]!;
    this.tuning.spawn={x:start.x,z:start.z,facing:Math.PI};
    this.player=new PlayerController(this.tuning,
      {columns:this.solid,heightAt:()=>-30,boundsRadius:32,obstacles:[]});
    this.restore();
    this.view=new GravityVault(this.pads,this.first);
    this.view.suit.seedSuit.setStage(host.state.hasFlag('archive-tree')?2:Number(host.state.hasFlag(flags.firstPlanted)));
    this.panel.className='hollow-bar vault-status';
    this.tip.className='hollow-line vault-hint';
    container.append(this.panel,this.tip);
    host.sound('gardenSong');
  }

  private get ready() {
    if(this.axis)return this.axis.complete;
    return this.first ? this.seals.size===2 : this.balance.aligned;
  }

  private updateHeights(dt:number) {
    if(this.first||this.axis)return;
    for(let i=0;i<3;i++){
      const p=this.pads[i+3]!;
      p.top=moveTowards(p.top,this.balance.level(i)*2.8,dt*6);
    }
  }

  private restore() {
    const pad=this.pads[this.checkpoint]!;
    this.player.teleport(pad.x,pad.z);
    this.player.position.y=this.player.previousPosition.y=pad.top;
    this.player.grounded=true;
    this.player.facing=this.player.previousFacing=Math.PI;
    this.heavy=false;
    if(this.rig){
      this.rig.yaw=0;
      this.rig.pitch=.44;
      this.rig.snapFocus();
    }
  }

  private standing() {
    const p=this.player.position;
    return this.player.grounded ? this.pads.findIndex(tile=>tile.face===this.axis?.face && Math.abs(p.y-tile.top)<.05 &&
      Math.hypot(p.x-tile.x,p.z-tile.z)<tile.radius+.2) : -1;
  }

  private hint(index:number) {
    const role=this.pads[index]?.role;
    if(this.won)return t(this.site.detail)+'   ·   '+t('vaultReturn');
    if(this.recovery>0)return t('vaultRetry');
    if(this.axis){
      if(this.axis.turning)return t('axisShift');
      if(!this.axis.charged)return t('axisRide');
      if(role==='pivot')return t(this.axis.face===0?'axisWallKey':'axisRoofKey');
      if(role!=='exit')return t(this.axis.complete?'vaultFinish':'axisNext');
    }
    if(role==='exit')return t(this.ready?'vaultCollect':'vaultLocked');
    if(this.first){
      if(role==='seal'&&!this.seals.has(index))return t('vaultPress');
      if(this.heavy)return t('vaultLight');
      return t(this.ready?'vaultFinish':'vaultJump');
    }
    if(this.ready)return t('vaultFinish');
    return t(role==='left'?'vaultLeft':role==='right'?'vaultRight':'vaultAlign');
  }

  private readonly guard=new LeaveGuard();

  /** True asks Archive to return to the untouched surface player. */
  frame(dt:number,input:InputManager,worldRig:CameraRig,host:GameServices) {
    const locked=input.pointerLocked;
    this.panel.hidden=this.tip.hidden=!locked;
    input.consumeLook(this.look);
    const zoom=input.consumeZoom();
    for(const action of ['tool','journal','inventory','page1','page2','page3','roverMission','trackRoute'] as const)
      input.consumePress(action);
    const use=input.consumePress('interact'),swap=input.consumePress('scan'),leave=input.consumePress('rotate');
    if(!locked)return false;
    if(this.won?leave||use:this.guard.step(dt,leave))return true;
    this.time+=dt;
    this.recovery=Math.max(0,this.recovery-dt);
    this.rig??=worldRig.vaultCamera();
    if(this.first&&this.time===dt)this.rig.pitch=.32;
    const rig=this.rig;
    if(this.first&&swap&&!this.won){
      this.heavy=!this.heavy;
      this.view.suit.scanPulse();
      host.sound(this.heavy?'bellOne':'bellThree');
    }
    this.tuning.gravity=this.heavy?11:3.5;
    const actor=this.player;
    readMoveInput(input,rig.forwardX,rig.forwardZ,{locked:false,reading:this.won,driving:false},this.intent);
    this.intent.blockSlide=true;
    if(this.recovery>.55||this.axis?.turning){
      this.intent.moveX=this.intent.moveZ=0;
      this.intent.jumpPressed=false;
    }
    const steps=Math.max(1,Math.ceil(dt*90));
    for(let i=0;i<steps;i++){
      if(this.axis){
        this.axis.move(dt/steps,this.pads,actor,this.axis.turning?-1:this.standing());
        if(this.axis.turning){
          if(this.axis.transfer(dt/steps,actor,this.pads,this.solid)){
            this.checkpoint=this.axis.checkpoint;
            this.restore();
            host.sound('bellTwo');
          }
          continue;
        }
      }
      this.updateHeights(dt/steps);
      const grounded=actor.grounded;
      actor.fixedUpdate(dt/steps,this.intent);
      this.feet.after(actor,grounded,dt/steps,'vault-step',host.sound);
      this.intent.jumpPressed=false;
      if(actor.position.y<this.pads[this.checkpoint]!.top-4.5){
        this.restore();
        this.recovery=.85;
        host.sound('radar');
        break;
      }
    }
    const index=this.axis?.turning?-1:this.standing();
    const tile=this.pads[index];
    if(tile){
      if(this.axis?.land(tile)){
        this.view.suit.scanPulse();
        host.sound('bellOne');
      }
      if(this.axis?.charged&&tile.role==='pivot'&&swap){
        this.axis.begin(actor);
        host.sound('turn-gravity');
      }
      if(tile.role==='seal'&&this.heavy&&!this.seals.has(index)){
        this.seals.add(index);
        host.sound(this.ready?'gardenSong':'bellTwo');
        rig.addTrauma(.24);
      }
      if((tile.role==='left'||tile.role==='right')&&use&&!this.ready){
        this.balance.turn(tile.role);
        if(this.balance.aligned)this.solid.push(...this.pads.filter(p=>p.role==='span'));
        this.view.suit.scanPulse();
        host.sound(this.ready?'gardenSong':'vault-lock');
        rig.addTrauma(.17);
      }
      if(tile.role==='start'||this.seals.has(index)||(this.ready&&tile.role==='span'))this.checkpoint=index;
      if(tile.role==='exit'&&use&&this.ready&&!this.won){
        this.won=true;
        host.state.setFlag(this.site.id);
        host.sound('gardenSong');
        this.view.suit.scanPulse();
      }
    }
    this.view.suit.update(actor,1,dt);
    this.view.draw(this.pads,this.time,this.heavy,this.seals,this.ready,this.won,this.axis);
    if(this.axis?.turning){
      const ease=1-Math.exp(-dt*5);
      rig.yaw-=Math.atan2(Math.sin(rig.yaw),Math.cos(rig.yaw))*ease;
      rig.pitch+=(.44-rig.pitch)*ease;
      this.look.x=this.look.y=0;
    }
    rig.update(dt,this.look.x,this.look.y,zoom,actor.position);
    if(this.axis)rig.toWorldFrame(this.view.frame);
    const status=this.axis ? t((['axisFloor','axisWall','axisRoof'] as const)[this.axis.face]!)+'   '+(this.axis.face+Number(this.axis.charged))+'/3'
      : this.first ? t(this.heavy?'vaultHeavyMode':'vaultLightMode')+'   '+this.seals.size+'/2'
      : [0,1,2].map(i=>{const n=this.balance.level(i);return ['I','II','III'][i]+' '+(n>0?'+'+n:n===0?'✓':n);}).join('   ');
    this.panel.textContent=t(this.site.key)+'   ·   '+status+'   ·   '+(this.guard.question||t('vaultLeave'));
    this.tip.textContent=this.hint(index);
    return false;
  }

  dispose() {
    this.panel.remove();
    this.tip.remove();
    this.view.dispose();
  }
}
