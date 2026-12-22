import type { GameState } from '../core/GameState.ts';
import type { InputManager } from '../input/InputManager.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { destination, hollow, interactBelow, withinSite, type Site } from '../progression/hollow.ts';
import { currentLocale, t, type StringKey } from '../ui/strings.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { HollowView } from '../world/HollowView.ts';

const tasks:Record<Site,StringKey>={
  henrique:'belowMeet',west:'belowMine',east:'belowMine',shoal:'belowShoal',
  gabriel:'belowPump',keeper:'belowCall',lift:'belowLeave',
};
const replies:Record<Site,StringKey>={
  henrique:'henriqueBody',west:'belowSample',east:'belowSample',shoal:'sporeBody',
  gabriel:'gabrielBody',keeper:'keeperBody',lift:'belowLeave',
};

// An expedition uses its own local coordinates. The surface astronaut remains
// by the lift, so any save can safely resume at the entrance.
export class Hollow {
  private view?:HollowView;
  private readonly bar=document.createElement('div');
  private readonly task=document.createElement('strong');
  private readonly info=document.createElement('span');
  private readonly line=document.createElement('div');
  private until=0;
  private time=0;
  private x=0;
  private z=9;
  private facing=Math.PI;
  private stride=0;
  private jump=0;
  private speedY=0;
  active=false;

  constructor(container:HTMLElement){
    this.bar.className='hollow-bar';
    this.line.className='hollow-line';
    this.bar.append(this.task,this.info);
    this.bar.hidden=this.line.hidden=true;
    container.append(this.bar,this.line);
  }

  private descent=0;
  enter(){
    this.view??=new HollowView();
    this.active=true;this.descent=1.35;
    this.x=0; this.z=9; this.jump=this.speedY=this.until=0;
  }

  dispose(){
    this.bar.remove(); this.line.remove();
    this.view?.dispose();
    if(this.view)disposeObject3D(this.view.scene);
  }

  frame(dt:number,input:InputManager,state:GameState,renderer:Renderer,audio:AudioEngine){
    const view=this.view!;
    const locked=input.pointerLocked;
    this.bar.hidden=!locked;
    if(!locked)dt=0;
    this.time+=dt;
    this.descent=Math.max(0,this.descent-dt);
    const down=(key:Parameters<InputManager['isDown']>[0])=>Number(locked&&!this.descent&&input.isDown(key));
    const dx=down('right')-down('left'), dz=down('back')-down('forward');
    const speed=(down('run')?7.6:4.3)/Math.max(1,Math.hypot(dx,dz));
    const vx=dx*speed,vz=dz*speed;
    if(dx||dz)this.facing=Math.atan2(dx,dz);
    if(input.consumePress('jump') && locked && !this.descent && this.jump===0){this.speedY=3.5;audio.play('takeoff');}
    const height=this.jump;
    this.speedY-=dt*6;
    this.jump=Math.max(0,this.jump+dt*this.speedY);
    if(!this.jump){
      if(height>0)audio.play('land',{intensity:.42});
      this.speedY=0;
      if(locked&&!this.descent)this.stride+=Math.hypot(vx,vz)*dt;
      if(this.stride>=1.26){this.stride%=1.26;audio.play('vault-step',{intensity:.65});}
    }
    this.x+=vx*dt; this.z+=vz*dt;
    // Keep suits, the pumps and the archive clear of the walking path.
    for (const p of [hollow.henrique,hollow.gabriel,hollow.keeper]){
      const px=this.x-p.x,pz=this.z-p.z,r=Math.hypot(px,pz);
      const gap=p===hollow.keeper?1.55:1.02;
      if(r<gap){this.x=p.x+px*gap/(r||1);this.z=p.z+(r?pz/r:1)*gap;}
      if(p!==hollow.keeper){
        const dx=this.x-p.x-1.45,dz=this.z-p.z,d=Math.hypot(dx,dz);
        if(d<1){this.x=p.x+1.45+dx/(d||1);this.z=p.z+(d?dz/d:1);}
      }
    }
    const limit=Math.max(1,Math.hypot(this.x,this.z)/14);
    this.x/=limit; this.z/=limit;
    input.consumeLook({x:0,y:0}); input.consumeZoom();
    for(const key of ['tool','journal','inventory','rotate','slide','page1','page2','page3'] as const)input.consumePress(key);
    if(input.consumePress('mute') && locked)audio.cycleMode();
    const scan=input.consumePress('scan'),use=input.consumePress('interact');
    if(locked&&!this.descent&&(scan||use)){
      const result=interactBelow(state,this.x,this.z,scan);
      if(result==='lift'){
        this.active=false;
        this.bar.hidden=this.line.hidden=true;
        audio.hush();audio.play('air-refill');
        return;
      }
      if(result){
        if(result==='gabriel'){
          view.collectLens(this.time);
          audio.play('radar');
        }
        if(result==='shoal'||result==='keeper')view.scan(this.time,this.x,this.z);
        audio.play(result==='keeper'?'reply':result==='gabriel'?'gardenSong':result==='shoal'?'glyph':'pickup');
        const words=t(replies[result]);
        this.line.textContent=words;
        audio.say('',words,.45);
        this.until=this.time+(result==='henrique'?12:result==='west'||result==='east'?4:8);
      }else if(scan){
        view.scan(this.time,this.x,this.z);
        audio.play('glyph');
        this.line.textContent=t('belowEcho');
        this.until=this.time+1.5;
      }
    }
    const k=destination(state,this.x,this.z),p=hollow[k];
    const d=Math.ceil(Math.hypot(this.x-p.x,this.z-p.z));
    const pt=currentLocale==='pt-BR';
    const count=Number(state.hasFlag(hollow.east.flag))+Number(state.hasFlag(hollow.west.flag));
    const atLift=withinSite('lift',this.x,this.z);
    const action=atLift?t('belowLeave'):t(tasks[k]);
    const label=action+'  ·  '+(atLift?'':d+' m  ·  ')+(pt?'Shepard / Subsolo':'Shepard / Hollow');
    const stat=(state.hasFlag(hollow.gabriel.flag)?t('belowOnline'):t('belowBag',{n:count,s:Number(state.hasFlag(hollow.shoal.flag))}))+'   ·   WASD / Shift';
    if(this.task.textContent!==label)this.task.textContent=label;
    if(this.info.textContent!==stat)this.info.textContent=stat;
    this.line.hidden=!locked||this.time>=this.until;
    view.update(renderer.camera,state,this.x,this.z,vx,vz,this.facing,this.time,dt,k);
    const kDown=(this.descent/1.35)**2;
    view.player.root.position.y+=this.jump+5*kDown;
    if(this.descent){
      renderer.camera.position.y+=kDown*4;
      renderer.camera.lookAt(this.x,.65+kDown*4,this.z*.87-1);
      this.line.hidden=!locked;
      this.line.textContent=t('downRoot');
    }
    renderer.render(this.time,view.scene);
  }
}
