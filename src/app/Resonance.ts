import {Scene,Group,Color,HemisphereLight,DirectionalLight,MeshBasicMaterial,MeshLambertMaterial,
  CylinderGeometry,TorusGeometry,Mesh,Vector3,type PerspectiveCamera} from 'three';
import {EchoVault} from '../world/EchoVault.ts';
import type {GameServices} from './services.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import {t} from '../ui/strings.ts';
import {watcher,trials} from '../progression/archive.ts';
import {PlayerModel} from '../player/PlayerModel.ts';
import {disposeObject3D} from '../utils/dispose.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

import {PlayerController,type MoveIntent} from '../player/PlayerController.ts';
import {astronautConfig} from '../player/PlayerConfig.ts';
import type {CameraRig} from '../rendering/CameraRig.ts';
import {readMoveInput} from './systems/moveInput.ts';

const encounters=[watcher,...trials] as const;
type Monster=typeof encounters[number];
const ring=(color:number,r:number)=>new Mesh(new TorusGeometry(r,.065,6,56),new MeshBasicMaterial({color}));

class Arena{
  readonly scene=new Scene();
  readonly suit=new PlayerModel();
  readonly beast=new Group();
  readonly eye=new MeshBasicMaterial({color:0xffb971});
  readonly warning=ring(0xff583a,2.45);
  readonly scan=ring(0x62ffdb,1);
  readonly wave=ring(0xffc456,1);
  readonly beam=new Mesh(new CylinderGeometry(.085,.085,1,7),new MeshBasicMaterial({color:0xb9fff4}));
  readonly vault?:EchoVault;
  readonly wings:Group[]=[];
  constructor(kind:Monster){
    const wing=kind===trials[0],spike=kind===trials[1];
    const scene=this.scene;
    scene.background=new Color(wing?0x142840:spike?0x391e36:0x10152d);
    const light=new DirectionalLight(0xffdbb2,2.6);
    light.position.set(-6,12,5);
    scene.add(light,new HemisphereLight(0xb5e2ff,0xac7dcd,1.7),this.suit.root,this.beast,this.beam);
    this.suit.seedSuit.setStage(kind===watcher?1:2);
    this.suit.setPulsadorVisible(true);
    const rock=new MeshLambertMaterial({color:wing?0x316184:spike?0x874366:0x364164,flatShading:true});
    const floor=new Mesh(new CylinderGeometry(10,10,.7,48),rock);
    floor.position.y=-.36;scene.add(floor);
    for(const r of [this.scan,this.warning,this.wave,ring(0x72dacf,9.5),ring(0x8677ab,4)]){
      r.rotation.x=-Math.PI/2;scene.add(r);r.position.y=.035;
    }
    const body=this.beast;
    const species=wing?'wing':spike?'spine':'eater';
    faunaPart(body,species,this.eye);
    for(const side of [-1,1]){
      const fin=new Group();
      fin.position.set(side*1.3,.4,0);
      body.add(fin);
      this.wings.push(fin);
      faunaPart(fin,species+(side===1?'R':'L'));
    }
    if(kind===watcher)this.vault=new EchoVault(scene,body);
    mergeStaticMeshes(body);
  }
  dispose(){this.vault?.dispose();disposeObject3D(this.scene);}
}

// The fight is a simulation inside the crystal. The real suit stays at the gate.
export class Resonance{
  private view?:Arena;
  private camera?:CameraRig;
  private readonly runner=new PlayerController({...astronautConfig,spawn:{x:0,z:5,facing:Math.PI}},
    {heightAt:()=>0,obstacles:[],boundsRadius:9.25});
  private readonly look={x:0,y:0};
  private readonly intent:MoveIntent={moveX:0,moveZ:0,run:false,jumpHeld:false,jumpPressed:false};
  private move(dt:number,input:InputManager,rig:CameraRig){
    const player=this.runner;
    readMoveInput(input,rig.forwardX,rig.forwardZ,{locked:false,reading:false,driving:false},this.intent);
    const steps=Math.ceil(dt*60);
    for(let i=0;i<steps;i++){
      player.fixedUpdate(dt/steps,this.intent);
      this.intent.jumpPressed=this.intent.slidePressed=false;
      // Keep the encounter's nest out of the walkable part of the disc.
      if(player.position.z< -1.45){
        player.position.z=-1.45;
        player.velocity.z=Math.max(0,player.velocity.z);
      }
    }
    this.x=player.position.x;this.z=player.position.z;
  }
  private kind:Monster=watcher;
  private panel=document.createElement('div');
  private tip=document.createElement('div');
  private time=0;
  private phase=0;
  private hp=3;
  private shields=3;
  private x=0;
  private z=5;
  private aimX=0;
  private aimZ=0;
  private jumpAt=-1;
  private scanAt=-1;
  private shotAt=-1;
  private struck=false;
  private revealing=false;
  private hitWave=false;
  private started=false;
  private stage=1;
  private intro=0;
  private end=0;
  private beat=0;
  get active(){return !!this.view;}
  get scene(){return this.view?.scene;}
  constructor(container:HTMLElement){
    this.panel.className='hollow-bar';
    this.tip.className='hollow-line';
    this.panel.hidden=this.tip.hidden=true;
    container.append(this.panel,this.tip);
  }
  start(id:string){
    this.kind=encounters.find(p=>p.id===id)!;
    this.view=new Arena(this.kind);
    this.reset();
  }
  private reset(){
    this.started=this.revealing=this.struck=this.hitWave=false;
    this.phase=this.time=this.x=0;this.z=5;
    this.runner.teleport(0,5);
    this.runner.grounded=true;
    this.runner.facing=this.runner.previousFacing=Math.PI;
    this.camera=undefined;
    this.jumpAt=this.scanAt=this.shotAt=-2;
    this.stage=1;this.intro=this.end=this.beat=0;
    this.shields=3;
    this.hp=this.kind===watcher?6:this.kind===trials[0]?4:5;
  }
  frame(dt:number,input:InputManager,cam:PerspectiveCamera,host:GameServices,audio:AudioEngine,worldRig:CameraRig){
    const v=this.view!;
    const locked=input.pointerLocked;
    this.panel.hidden=this.tip.hidden=!locked;
    const epic=this.kind===watcher;
    input.consumeLook(this.look);
    const zoom=input.consumeZoom();
    for(const key of ['journal','inventory','slide','page1','page2','page3'] as const)input.consumePress(key);
    const jump=!epic&&input.consumePress('jump'),ping=input.consumePress('scan'),fire=input.consumePress('tool'),use=input.consumePress('interact'),leave=input.consumePress('rotate');
    if(!locked)return;
    if(input.consumePress('mute'))audio.cycleMode();
    if(leave||(!this.hp&&use)){
      this.close();return;
    }
    if(!this.shields&&use)this.reset();
    const frameDt=dt;
    if(epic){
      this.camera??=worldRig.arenaCamera();
      if(!this.intro)host.sound('vault-roar');
      this.intro+=dt;
      if(!this.hp)this.end+=dt;
      if(ping)this.intro=Math.max(2.5,this.intro);
    }
    if(!this.started&&ping){this.started=true;host.sound('radar');}
    const live=this.started&&this.hp>0&&this.shields>0;
    if(!live)dt=0;
    this.time+=dt;this.phase+=dt;
    const wing=this.kind===trials[0],spike=this.kind===trials[1];
    if(epic&&live&&this.time>=this.beat){
      host.sound('vault-beat',{intensity:[.3,.55,.92,.55][Math.floor(this.time*2)%4]!});
      this.beat=this.time+.58-this.stage*.065;
    }
    const warning=wing?.83:spike?1.12:1.38-.18*(this.stage-1);
    const impact=warning+1.24;
    const hasWave=spike||this.stage>=2;
    const cycle=impact+(wing?1.65:2.5);
    if(epic){
      const moving=this.hp>0&&this.shields>0;
      this.move(moving?frameDt:0,input,this.camera!);
    }else{
      const dir=(key:Parameters<InputManager['isDown']>[0])=>Number(input.isDown(key));
      const dx=dir('right')-dir('left'),dz=dir('back')-dir('forward');
      const speed=7.5/Math.max(1,Math.hypot(dx,dz));
      this.x+=dx*speed*dt;this.z=Math.max(-1,this.z+dz*speed*dt);
      const r=Math.max(1,Math.hypot(this.x,this.z)/9.1);
      this.x/=r;this.z/=r;
      if(jump&&this.time-this.jumpAt>.89)this.jumpAt=this.time;
      this.runner.velocity.x=dx*speed;this.runner.velocity.z=dz*speed;
    }
    const h=epic?this.runner.position.y:1.8*Math.sin(Math.min(1,(this.time-this.jumpAt)/.9)*Math.PI);
    const p={x:this.x,y:h,z:this.z};
    const boss=v.beast;
    boss.position.set(wing?4*Math.sin(this.time*1.85):0,2+.22*Math.cos(this.time*3),-5);
    const age=this.phase-impact,hit=this.time-this.shotAt;
    const lunge=Math.max(0,1-Math.abs(age)*2.6);
    const recoil=Math.max(0,1-hit*2.5);
    if(epic){
      const clock=this.time+this.intro*.14;
      boss.position.set(Math.sin(clock*1.8)*(.36+.51*this.stage),2.8+.28*Math.cos(clock*4)-lunge*.9+recoil*.8,-5.6+lunge*2.2-recoil-this.end*2);
      boss.rotation.x=.26+lunge*.49-recoil*.58;
      v.vault!.draw(boss,clock,this.stage,this.aimX,this.aimZ,age,hit+this.end,this.end);
    }
    boss.rotation.y=Math.atan2(this.x-boss.position.x,this.z+5)*.55;
    v.wings.forEach((g,i)=>g.rotation.z=(i?1:-1)*Math.sin(this.time*(wing?8:3))*(wing?.54:.16));
    const facing=Math.atan2(boss.position.x-this.x,-5-this.z);
    if(epic){
      if(Math.hypot(this.runner.velocity.x,this.runner.velocity.z)<.15||fire)this.runner.facing=facing;
      v.suit.update(this.runner,1,frameDt);
    }else v.suit.update({position:p,previousPosition:p,velocity:this.runner.velocity,grounded:h<.1,landingSpeed:0,facing,previousFacing:facing},1,dt);
    if(this.phase<warning){this.aimX=this.x;this.aimZ=this.z;}
    v.warning.position.set(this.aimX,.09,this.aimZ);
    v.warning.visible=live&&this.phase<impact;
    v.warning.material.color.setHex(this.phase<warning?0xffb650:0xff4433);
    const harm=()=>{
      this.shields=Math.max(0,this.shields-1);
      this.camera?.addTrauma(.56);
      host.sound('push-hit');
    };
    if(live&&this.phase>=impact&&this.phase-dt<impact){
      host.sound('meteor-impact');
      if(Math.hypot(this.x-this.aimX,this.z-this.aimZ)<2.45||(this.stage===3&&Math.abs(this.x-this.aimX)<.75))harm();
    }
    const radius=(this.phase-impact)*8;
    v.wave.visible=live&&hasWave&&radius>0&&radius<17;
    v.wave.position.set(0,.24,-5);v.wave.scale.setScalar(Math.max(.01,radius));
    if(v.wave.visible&&!this.hitWave&&Math.abs(Math.hypot(this.x,this.z+5)-radius)<.6&&h<.44){
      this.hitWave=true;harm();
    }
    const open=this.phase>=impact&&!this.struck;
    if(live&&open&&ping){
      this.scanAt=this.time;this.revealing=true;
      v.suit.scanPulse();host.sound('radar');
      v.scan.position.set(this.x,.11,this.z);
    }
    v.scan.visible=this.time-this.scanAt<.62;
    v.scan.scale.setScalar(.15+16*(this.time-this.scanAt));
    v.eye.color.setHex(this.revealing?0x55ffe2:open?0xf4ffff:0xff7744);
    if(live&&this.shields&&open&&this.revealing&&fire){
      if(epic)host.sound("vault-break");
      this.hp--;this.struck=true;this.revealing=false;
      this.shotAt=this.time;v.suit.playPush();host.sound('push');
      const from=new Vector3(this.x,1+h,this.z);
      const d=boss.position.clone().sub(from);
      v.beam.position.copy(from).addScaledVector(d,.5);
      v.beam.scale.y=d.length();v.beam.quaternion.setFromUnitVectors(new Vector3(0,1,0),d.normalize());
      if(!this.hp){
        host.state.setFlag(this.kind.id);
        host.sound('gardenSong');
      }
    }
    v.beam.visible=this.time-this.shotAt<.16&&this.hp>0;
    if(this.phase>cycle){
      if(epic&&this.hp>0){
        const stage=1+Math.floor((6-this.hp)/2);
        if(stage!==this.stage)host.sound('vault-roar');
        this.stage=stage;
      }
      this.phase=0;this.revealing=this.struck=this.hitWave=false;
    }
    boss.scale.setScalar(epic?Math.max(.001,(1.36+this.stage*.1+recoil*.24)*(1-this.end*.86)):!this.hp?.55:this.struck?.86:1);
    this.panel.textContent=t(this.kind.key)+(epic?'   /   '+t(this.stage===1?'phaseCall':this.stage===2?'phaseWave':'phaseSplit'):'')+'   ·   '+t('shells',{n:this.hp,s:this.shields})+'   ·   '+t('retreat');
    this.tip.textContent=t(!this.hp?(this.kind===watcher?'bossWon':'trialWon'):!this.shields?'retryWave':!this.started?(epic?'startHunt':'startWave'):
      this.phase<warning?(this.stage===3?'splitSoon':hasWave?'waveSoon':'aimSoon'):this.phase<impact?'dodgeNow':
      this.revealing?'fireNow':this.struck?(hasWave?'waveSoon':'hitNow'):'pingNow');
    if(epic){
      this.camera!.update(frameDt,this.look.x,this.look.y,zoom,p);
    }else{
      cam.position.set(0,17,14).multiplyScalar(Math.max(1,1.25/cam.aspect));
      cam.lookAt(0,0,0);
    }
    cam.updateMatrixWorld();
  }
  private close(){
    this.view?.dispose();this.view=undefined;
    this.panel.hidden=this.tip.hidden=true;
  }
  dispose(){this.close();this.panel.remove();this.tip.remove();}
}

import {faunaPart} from '../creatures/Fauna.ts';
