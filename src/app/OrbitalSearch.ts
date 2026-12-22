import { AmbientLight, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Group, Points, PointsMaterial, Scene } from 'three';
import type {GameServices} from './services.ts';
import type {DayNight} from './systems/DayNight.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import type {Renderer} from '../rendering/Renderer.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {completeStep,orbitSites,orbitTarget,drift,signalStrength} from '../progression/orbit.ts';
import {buildArk} from '../rendering/OrbitModels.ts';
import {LunaDebris} from '../world/LunaDebris.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {disposeObject3D} from '../utils/dispose.ts';
import {t} from '../ui/strings.ts';

class Scope {
  scene=new Scene();
  ark=new Group();
  label=buildArk(this.ark);
  constructor(){
    this.scene.background=new Color(0x040d21);
    const sun=new DirectionalLight(0xffe1b0,3);
    sun.position.set(-6,7,4);
    const stars=[];
    for(let i=0;i<1800;i++)stars.push(Math.random()*340-170,Math.random()*160-80,-46);
    const sky=new BufferGeometry();
    sky.setAttribute('position',new Float32BufferAttribute(stars,3));
    this.scene.add(new Points(sky,new PointsMaterial({color:0xc3e6ff,size:.14})),this.ark,sun,new AmbientLight(0xb4dcff,1.8));
  }
  dispose(){this.label.dispose();disposeObject3D(this.scene);}
}

export class OrbitalSearch {
  private readonly host:GameServices;
  private readonly clock:DayNight;
  private readonly audio:AudioEngine;
  private readonly debris=new LunaDebris();
  private readonly overlay=document.createElement('div');
  private readonly hint=document.createElement('strong');
  private readonly ring=document.createElement('div');
  private scope?:Scope;
  private time=0;
  private lock=0;
  private aimX=0;
  private aimY=0;
  private call=-1;
  private dropAge=-1;
  private cargoSolid=false;
  get active(){return !!this.scope;}
  constructor(container:HTMLElement,host:GameServices,clock:DayNight,audio:AudioEngine){
    this.host=host;this.clock=clock;this.audio=audio;
    host.scene.add(this.debris.root);
    host.addSolid(this.debris.solids);
    this.overlay.className='orbit-scope';
    this.overlay.hidden=true;
    this.overlay.append(this.ring,this.hint);
    container.append(this.overlay);
  }
  restore(){
    if(this.host.state.hasFlag(orbitSites.dish.id)){
      this.dropAge=8;
      this.enableCargoCollision();
    }
  }
  private enableCargoCollision(){
    if(this.cargoSolid)return;
    const {bodies,top}=this.debris.landedCargo();
    this.host.addSolid(bodies,[top]);
    this.cargoSolid=true;
  }
  interactables():Interactable[]{
    return Object.values(orbitSites).map(p=>({...p,y:terrainHeight(p.x,p.z)+.7,range:3.5}));
  }
  isAvailable(id:string){
    if(!Object.values(orbitSites).some(p=>p.id===id))return undefined;
    return orbitTarget(this.host.state)?.id===id && (id!==orbitSites.cargo.id || this.dropAge>=7);
  }
  promptFor(id:string){
    if(id===orbitSites.dish.id&&!this.clock.isNight)return 'orbitWait' as const;
  }
  use(id:string){
    if(!this.isAvailable(id))return false;
    const {state,hud}=this.host;
    if(id===orbitSites.recorder.id){
      completeStep(state,'recorder');
      this.audio.speak('wreckWords',.3);
      hud.showDiscovery({stamp:'LUNA-2',name:t('wreckLog'),description:t('wreckWords'),hints:[t('dishHint')]});
    }else if(id===orbitSites.dish.id){
      this.clock.waitForOrbit();
      this.scope=new Scope();
      this.time=this.lock=this.aimX=this.aimY=0;
      this.call=-1;
    }else{
      completeStep(state,'cargo');
      this.host.sound('gardenSong');
      this.host.celebrate({stamp:'LUNA-1',name:t('airGift'),description:t('airGiftBody'),hints:[t('discoveryJournalHint')]});
    }
    return true;
  }
  update(dt:number,time:number,x:number,z:number){
    if(this.dropAge>=0&&this.dropAge<7){
      this.dropAge+=dt;
      if(this.dropAge>=7){
        this.enableCargoCollision();
        const p=orbitSites.cargo;
        this.host.sound('hull');
        this.host.rings.spawn(p.x,terrainHeight(p.x,p.z)+.12,p.z,0,1,0,5,.8);
      }
    }
    this.debris.update(time,x,z,this.host.state.hasFlag(orbitSites.recorder.id),this.dropAge);
  }
  frame(dt:number,input:InputManager,renderer:Renderer){
    const view=this.scope;
    if(!view)return;
    const locked=input.pointerLocked;
    this.overlay.hidden=!locked;
    const look={x:0,y:0};
    input.consumeLook(look);input.consumeZoom();
    for(const key of ['jump','tool','journal','inventory','rotate','slide','page1','page2','page3'] as const)input.consumePress(key);
    if(input.consumePress('mute')&&locked)this.audio.cycleMode();
    const use=input.consumePress('interact'),scan=input.consumePress('scan');
    if(!locked)dt=0;
    this.time+=dt;
    const pos=drift(this.time);
    if(this.call<0 && locked){
      const down=(key:Parameters<InputManager['isDown']>[0])=>Number(input.isDown(key));
      const clamp=(v:number)=>Math.max(-.34,Math.min(.34,v));
      this.aimX=clamp(this.aimX+(down('right')-down('left'))*.29*dt+look.x*.00065);
      this.aimY=clamp(this.aimY+(down('forward')-down('back'))*.29*dt-look.y*.00065);
      this.lock=signalStrength(this.lock,Math.hypot(pos.x-this.aimX,pos.y-this.aimY),dt);
      if(scan&&this.lock===1){this.call=0;this.audio.play('uplink');this.audio.speak('orbitReply',.5);}
    }
    if(this.call>=0){
      this.audio.cutscene('orbit',this.call);
      if(this.call<5&&this.call+dt>=5)this.audio.speak('orbitSupply');
      if(this.call<10.5&&this.call+dt>=10.5)this.audio.speak('orbitField');
      this.call+=dt;
    }
    if((locked&&use)||this.call>=16.5){
      if(this.call>=0&&completeStep(this.host.state,'dish')){
        this.dropAge=0;this.host.sound('separate');
      }
      this.audio.hush();this.audio.endCutscene();
      this.overlay.hidden=true;view.dispose();this.scope=undefined;return;
    }
    const zoom=Math.min(1,Math.max(0,this.call/1.8));
    const cam=renderer.camera;
    cam.position.set(0,0,45);cam.lookAt(0,0,0);
    const height=90*Math.tan(cam.fov*Math.PI/360);
    view.ark.position.set((pos.x-this.aimX)*height*(1-zoom),(pos.y-this.aimY)*height*(1-zoom),0);
    view.ark.scale.setScalar(height*(.009+.034*zoom));
    view.ark.rotation.set(.16*Math.cos(this.time*.4),.23*Math.sin(this.time*.38),.16-.12*zoom);
    this.ring.hidden=this.call>=0;
    this.ring.style.borderColor=this.lock===1?'#74ffd4':'#ffcc74';
    this.hint.textContent=this.call>=0?'LUNA-1  /  '+t(this.call<5?'orbitReply':this.call<10.5?'orbitSupply':'orbitField'):
      (this.lock===1?t('orbitSend'):t('orbitAim')+'  '+Math.floor(this.lock*100)+'%')+'     ·     '+t('orbitExit');
    renderer.render(this.time,view.scene);
  }
  dispose(){this.scope?.dispose();this.debris.dispose();this.overlay.remove();}
}
