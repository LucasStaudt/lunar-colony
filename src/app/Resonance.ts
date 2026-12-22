import {NestAmbush} from './NestAmbush.ts';
import { DamageResponse, impactTiming } from '../player/DamageResponse.ts';
import {Scene,Group,Color,HemisphereLight,DirectionalLight,MeshBasicMaterial,MeshLambertMaterial,
  ShaderMaterial,CylinderGeometry,TorusGeometry,Mesh,Vector3,type PerspectiveCamera} from 'three';
import {buildVaultSky} from '../world/VaultSky.ts';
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
  readonly muzzle=this.suit.mountLance();
  readonly sites:Vector3[]=[];
  readonly lens=new ShaderMaterial({
    uniforms:{clock:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 normalV;
      void main(){normalV=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec3 normalV;
      void main(){
        float rim=pow(1.-abs(normalize(normalV).z),2.);
        float sweep=pow(.5+.5*cos(gl_FragCoord.y*.067-clock*5.),8.);
        gl_FragColor=vec4(.12,.92,1.,.07+.39*rim+.23*sweep);
      }`
  });
  readonly shellScan=new Group();
  readonly beast=new Group();
  readonly heart=heartSeed();
  private readonly hideColors=new Map<Color,Color>();
  emerge(age:number){
    const k=Math.min(1,Math.max(0,(age-.62)/1.48));
    const reveal=k*k*(3-2*k);
    for(const [color,original] of this.hideColors)color.copy(original).multiplyScalar(.006+.994*reveal);
    this.heart.visible=age>.91;
    if(k===1)this.hideColors.clear();
    return 1-reveal;
  }
  readonly eye=new MeshBasicMaterial({color:0xffb971});
  readonly warning=ring(0xff583a,2.45);
  readonly scan=ring(0x62ffdb,1);
  readonly wave=ring(0xffc456,1);
  readonly beam=new Mesh(new CylinderGeometry(.085,.085,1,7),new MeshBasicMaterial({color:0xb9fff4}));
  readonly vault?:EchoVault;
  readonly ambush?:NestAmbush;
  readonly wings:Group[]=[];
  constructor(kind:Monster){
    const wing=kind===trials[0],spike=kind===trials[1];
    const scene=this.scene;
    scene.background=new Color(wing?0x142840:spike?0x391e36:0x080513);
    const light=new DirectionalLight(0xffdbb2,2.6);
    light.position.set(-6,12,5);
    scene.add(light,new HemisphereLight(0xb5e2ff,0xac7dcd,kind===watcher?1.08:1.7),this.suit.root,this.beast,this.beam);
    this.suit.seedSuit.setStage(kind===watcher?1:2);
    this.suit.setPulsadorVisible(true);
    const rock=new MeshLambertMaterial({color:wing?0x316184:spike?0x874366:0x262038,flatShading:true});
    const floor=new Mesh(new CylinderGeometry(10,10,.7,48),rock);
    floor.position.y=-.36;scene.add(floor);
    for(const r of [this.scan,this.warning,this.wave,ring(0x72dacf,9.5),ring(0x8677ab,4)]){
      r.rotation.x=-Math.PI/2;scene.add(r);r.position.y=.035;
    }
    const body=this.beast;
    const species=wing?'wing':spike?'spine':'eater';
    buildVaultSky(scene,species);
    const shell=faunaPart(body,species,this.eye);
    // Anchor each fracture to an actual vertex in the Blender shell.
    const vertices=shell.geometry.getAttribute('position');
    const probe=new Vector3();
    for(const [x,y] of [[-.94,.65],[.98,-.42],[-.82,-.56],[.9,.75],[0,1.24],[0,-.66]] as const){
      const site=new Vector3();
      let best=Infinity;
      for(let i=0;i<vertices.count;i++){
        probe.fromBufferAttribute(vertices,i);
        const cost=(probe.x-x)**2+(probe.y-y)**2+.13*(probe.z-1.7)**2;
        if(cost<best){best=cost;site.copy(probe);}
      }
      this.sites.push(site);
    }
    this.shellScan.add(new Mesh(shell.geometry,this.lens));
    this.shellScan.scale.setScalar(1.006);
    this.shellScan.userData.noMerge=true;
    body.add(this.shellScan);
    for(const side of [-1,1]){
      const fin=new Group();
      fin.position.set(side*1.3,.4,0);
      body.add(fin);
      this.wings.push(fin);
      faunaPart(fin,species+(side===1?'R':'L'));
    }
    if(kind===watcher){
      this.vault=new EchoVault(scene,body);
      this.ambush=new NestAmbush(scene);
      scene.add(this.heart);
      body.traverse(o=>{
        if(o instanceof Mesh&&o.material.isMeshPhongMaterial){
          const color:Color=o.material.color;
          this.hideColors.set(color,color.clone());
        }
      });
    }
    mergeStaticMeshes(body);
  }
  dispose(){this.vault?.dispose();disposeObject3D(this.scene);}
}

// The suit stays tethered to the root at the nest while the player fights.
export class Resonance{
  private readonly damage = new DamageResponse();
  private view?:Arena;
  private camera?:CameraRig;
  private readonly feet=new Footfalls();
  private readonly runner=new PlayerController({...astronautConfig,spawn:{x:0,z:5,facing:Math.PI}},
    {heightAt:()=>0,obstacles:[],boundsRadius:9.25});
  private readonly look={x:0,y:0};
  private readonly intent:MoveIntent={moveX:0,moveZ:0,run:false,jumpHeld:false,jumpPressed:false};
  private move(dt:number,input:InputManager,rig:CameraRig,host:GameServices){
    const player=this.runner;
    readMoveInput(input,rig.forwardX,rig.forwardZ,{locked:false,reading:false,driving:false},this.intent);
    const steps=Math.ceil(dt*60);
    for(let i=0;i<steps;i++){
      const grounded=player.grounded;
      player.fixedUpdate(dt/steps,this.intent);
      this.feet.after(player,grounded,dt/steps,'vault-step',host.sound);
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
  private sight=document.createElement('div');
  private mark=document.createElement('div');
  private cursorX=0;
  private cursorY=0;
  private missUntil=0;
  private pulseAt=-2;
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
  private readonly focusPoint=new Vector3();
  private readonly releasePoint=new Vector3();
  private complete(host:GameServices){
    const epic=this.kind===watcher;
    this.close();
    if(epic)host.hud.showTransmission('Henrique · C-07',t('quietRoots'),5400);
    else host.hud.showTransmission('Gabriel · C-07',t(this.kind===trials[0]?'eastAir':'westAir'),4600);
  }
  private conductor?:AudioEngine;
  get active(){return !!this.view;}
  get scene(){return this.view?.scene;}
  constructor(container:HTMLElement){
    this.panel.className='hollow-bar';
    this.tip.className='hollow-line';
    this.panel.hidden=this.tip.hidden=true;
    this.mark.className='orla-mark';
    this.sight.className='orla-sight';
    this.mark.hidden=this.sight.hidden=true;
    container.append(this.panel,this.tip,this.mark,this.sight);
  }
  start(id:string){
    this.kind=encounters.find(p=>p.id===id)!;
    this.view=new Arena(this.kind);
    this.view.suit.seedSuit.bindDamage(this.damage);
    this.reset();
  }
  private reset(){
    this.view?.ambush?.clear();
    this.damage.reset();
    this.started=this.revealing=this.struck=this.hitWave=false;
    this.phase=this.time=this.x=0;this.z=5;
    this.runner.teleport(0,5);
    this.runner.grounded=true;
    this.runner.facing=this.runner.previousFacing=Math.PI;
    this.camera=undefined;
    this.jumpAt=this.scanAt=this.shotAt=-2;
    this.stage=1;this.intro=this.end=0;
    this.missUntil=this.cursorX=this.cursorY=0;
    this.pulseAt=-2;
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
    this.sight.hidden=this.mark.hidden=true;
    if(!locked){
      if(epic)audio.hunt('paused',this.stage,0);
      return;
    }
    if(input.consumePress('mute'))audio.cycleMode();
    const won=this.hp===0;
    if(won){
      const before=this.end;
      this.end+=dt;
      if(use||leave||this.end>=(epic?4.6:3.1)){
        this.complete(host);return;
      }
      if(before<.76&&this.end>=.76){
        v.suit.scanPulse();
        this.scanAt=this.time+dt;
        v.scan.position.set(this.x,.11,this.z);
        host.sound('gardenSong');
      }
      if(epic){
        for(const beat of [2.14,2.38,3.04]){
          if(before<beat&&this.end>=beat)host.sound(beat===3.04?'bellTwo':'bellOne');
        }
      }
    }else if(leave){
      this.close();return;
    }
    if(!won&&!this.shields&&use){
      this.reset();
      this.intro=2.5;
    }
    const frameDt=dt;
    this.damage.advance(dt);
    this.camera??=worldRig.arenaCamera();
    if(epic){
      this.conductor=audio;
      this.intro+=dt;

      if(!won&&ping)this.intro=Math.max(2.5,this.intro);
    }
    if(!epic&&!this.intro){
      this.intro=1;
      host.sound(this.kind===trials[0]?'wing-call':'spine-call');
    }
    if(!this.started&&ping)this.started=true;
    const live=this.started&&this.hp>0&&this.shields>0;
    // Stop attacks on victory, not the avatar, camera or visual effects.
    if(!live&&!won)dt=0;
    this.time+=dt;
    const ambush=live && !!v.ambush?.active;
    const attacking=live && !ambush;
    if(attacking)this.phase+=dt;
    const wing=this.kind===trials[0],spike=this.kind===trials[1];
    const warning=wing?.83:spike?1.12:1.38-.18*(this.stage-1);
    const impact=warning+1.24;
    const hasWave=spike||this.stage>=2;
    const cycle=impact+(wing?1.65:2.5);
    if(epic)audio.hunt(!this.hp?'won':!this.shields?'lost':live?'fighting':'waiting',this.stage,cycle);
    if(live&&this.phase>=warning&&this.phase-dt<warning)
      host.sound(epic?'vault-lock':wing?'wing-call':'spine-call');
    if(epic){
      const moving=won||this.shields>0;
      this.move(moving?frameDt:0,input,this.camera!,host);
    }else{
      const dir=(key:Parameters<InputManager['isDown']>[0])=>Number(input.isDown(key));
      const dx=dir('right')-dir('left'),dz=dir('back')-dir('forward');
      const speed=7.5/Math.max(1,Math.hypot(dx,dz));
      this.x += dx * speed * dt + this.damage.stepX;
      this.z = Math.max(-1, this.z + dz * speed * dt + this.damage.stepZ);
      const r=Math.max(1,Math.hypot(this.x,this.z)/9.1);
      this.x/=r;this.z/=r;
      if(jump&&this.time-this.jumpAt>.89)this.jumpAt=this.time;
      this.runner.velocity.x=dx*speed;this.runner.velocity.z=dz*speed;
    }
    const h=epic?this.runner.position.y:1.8*Math.sin(Math.min(1,(this.time-this.jumpAt)/.9)*Math.PI);
    const p={x:this.x,y:h,z:this.z};
    const boss=v.beast;
    boss.position.set(wing?4*Math.sin(this.time*1.85):0,2+.22*Math.cos(this.time*3),-5);
    const age=this.phase-impact+this.end,hit=this.time-this.shotAt;
    const lunge=Math.max(0,1-Math.abs(age)*2.6);
    const recoil=Math.max(0,1-hit*2.5);
    if(epic){
      const hidden=v.emerge(this.intro);
      const clock=this.time+this.intro*.14;
      boss.position.set(Math.sin(clock*1.8)*(.36+.51*this.stage),3.05+.18*Math.cos(clock*3)-lunge*.48+recoil*.8,-5.6-2.86*hidden+lunge*2.44-recoil-this.end*2);
      const call=v.ambush?.call??0;
      boss.rotation.x=.085+.21*hidden+lunge*.23-recoil*.44-.28*call;
      boss.rotation.z=.068*Math.sin(clock*1.8)+.12*Math.sin(clock*4)*lunge;
      v.vault!.draw(boss,clock,this.stage,this.aimX,this.aimZ,age,hit,this.end,call);
    }
    if(won&&!epic){
      const u=Math.min(1,this.end/1.75);
      boss.position.copy(this.releasePoint);
      if(wing){
        boss.position.y+=u*(1-u)*6;
        boss.position.z-=u*u*6;
        boss.rotation.z=-u*.78;
      }else{
        boss.position.y-=u*u*3;
        boss.rotation.x=u*.55;
      }
    }
    boss.rotation.y=Math.atan2(this.x-boss.position.x,this.z+5)*.55;
    v.wings.forEach((g,i)=>g.rotation.z=(i?1:-1)*Math.sin((this.time+(epic?this.intro*.23:0))*(wing?8:3))*(wing?.54:.16));
    const facing=Math.atan2(boss.position.x-this.x,-5-this.z);
    if(epic){
      if(Math.hypot(this.runner.velocity.x,this.runner.velocity.z)<.15||fire)this.runner.facing=facing;
      v.suit.update(this.runner,1,frameDt);
    }else v.suit.update({position:p,previousPosition:p,velocity:this.runner.velocity,grounded:h<.1,landingSpeed:0,facing,previousFacing:facing},1,dt);
    if(won){
      v.suit.victoryPose(this.end,epic);
      if(!epic&&Math.hypot(this.runner.velocity.x,this.runner.velocity.z)>.1){
        v.suit.root.rotation.y=Math.atan2(this.runner.velocity.x,this.runner.velocity.z);
      }
    }
    if(this.phase<warning){this.aimX=this.x;this.aimZ=this.z;}
    v.warning.position.set(this.aimX,.09,this.aimZ);
    v.warning.visible=attacking&&this.phase<impact;
    v.warning.material.color.setHex(this.phase<warning?0xffb650:0xff4433);
    const harm = (dx: number, dz: number, intensity: number) => {
      const hit = this.damage.receive(dx, dz, intensity, () => {
        if (this.shields <= 0) return false;
        this.shields--;
        return true;
      });
      if (!hit) return;
      if (epic) this.runner.knockback(hit.x, hit.z, 5.5 * intensity, 0.65);
      this.camera?.addTrauma(hit.shake);
      host.freeze(impactTiming.freeze);
      host.sound('shield-hit');
    };
    if(ambush && v.ambush?.step(dt,p,fire,host,harm))v.suit.playPush();
    if(!this.shields)v.ambush?.clear();
    if (attacking && this.phase >= impact && this.phase - dt < impact) {
      host.sound('boss-slam');
      const dx = this.x - this.aimX, dz = this.z - this.aimZ;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.01) harm(this.x, this.z + 5, 1.35);
      else if (distance < 2.45) harm(dx, dz, 1.35);
      else if (this.stage === 3 && Math.abs(dx) < 0.75) harm(dx || 1, 0, 1.15);
    }
    const radius=(this.phase-impact)*8;
    v.wave.visible=live&&hasWave&&radius>0&&radius<17;
    v.wave.position.set(0,.24,-5);v.wave.scale.setScalar(Math.max(.01,radius));
    if(v.wave.visible&&!this.hitWave&&Math.abs(Math.hypot(this.x,this.z+5)-radius)<.6&&h<.44){
      this.hitWave=true;
      harm(this.x, this.z + 5, 0.95);
    }
    const open=live&&this.shields>0&&this.phase>=impact&&!this.struck;
    if(attacking&&this.shields>0&&!this.struck&&ping){
      if(!this.revealing)this.cursorX=this.cursorY=0;
      this.scanAt=this.time;this.revealing=true;
      v.suit.scanPulse();host.sound('radar');
      v.scan.position.set(this.x,.11,this.z);
    }
    v.scan.visible=this.time-this.scanAt<.62;
    v.scan.scale.setScalar(.15+16*(this.time-this.scanAt));
    v.eye.color.setHex(this.revealing?0x55ffe2:open?0xf4ffff:epic?0xff2009:0xff7744);
    const fade=Math.max(0,1-this.end/(epic?1.16:1.75));
    boss.visible=fade>0;
    boss.scale.setScalar(Math.max(.001,fade*(epic?1.36+this.stage*.1+recoil*.24:this.struck&&!won?.86:1)));
    if(epic){
      // Carry the shard out of the shell before the collapsing beast vanishes.
      const crystal=v.heart,release=Math.min(1,this.end*1.45);
      crystal.position.set(0,1.39,1.19);
      boss.localToWorld(crystal.position);
      crystal.position.lerp(new Vector3(0,2.2,-3.2),release);
      crystal.scale.setScalar(.62+.42*release+.045*Math.sin(this.intro*5));
      crystal.rotation.y=this.intro*1.7;
    }
    if(epic&&won&&this.end>.7){
      const u=Math.min(1,(this.end-.7)/1.35);
      const ease=u*u*(3-2*u);
      v.heart.position.lerp(this.focusPoint.set(this.x,1.63,this.z-.91),ease);
      v.heart.position.y+=Math.sin(u*Math.PI)*1.64;
      v.heart.scale.setScalar(Math.max(.001,1-ease*.58-Math.max(0,this.end-2.45)*1.24));
      if(this.end>=2.45&&this.end-dt<2.45){
        v.suit.scanPulse();this.scanAt=this.time;
        v.scan.position.set(this.x,.11,this.z);
      }
    }
    if(epic){
      const rig=this.camera!;
      if(this.revealing){
        const yaw=Math.atan2(this.x-boss.position.x,this.z-boss.position.z)-rig.yaw;
        const ease=1-Math.exp(-frameDt*7);
        rig.yaw+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*ease;
        rig.pitch+=(.12-rig.pitch)*ease;
      }
      rig.update(frameDt,this.revealing?0:this.look.x,this.revealing?0:this.look.y,zoom,p);
    }else{
      cam.position.set(0,17,14).multiplyScalar(Math.max(1,1.25/cam.aspect));
      const focus=won?Math.min(1,this.end/1.4):0;
      const zoomIn=focus*focus*(3-2*focus);
      cam.position.lerp(this.focusPoint.set(this.x,3.3,this.z+6),zoomIn);
      cam.lookAt(this.x*zoomIn,1.15*zoomIn,this.z*zoomIn);
      this.camera.applyShake(frameDt);
    }
    cam.updateMatrixWorld();
    const scanning=live&&this.shields>0&&this.revealing;
    v.shellScan.visible=scanning;
    v.lens.uniforms.clock!.value=this.time;
    let aligned=false;
    if(scanning){
      const point=boss.localToWorld(v.sites[(epic?6:wing?4:5)-this.hp]!.clone());
      const ndc=point.clone().project(cam);
      const w=window.innerWidth,hgt=window.innerHeight;
      const reach=Math.min(42,Math.max(23,hgt*.04));
      this.cursorX=Math.max(-w*.49,Math.min(w*.49,this.cursorX+this.look.x));
      this.cursorY=Math.max(-hgt*.49,Math.min(hgt*.49,this.cursorY+this.look.y));
      const tx=ndc.x*w*.5,ty=-ndc.y*hgt*.5;
      const visible=Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1;
      aligned=visible&&Math.hypot(tx-this.cursorX,ty-this.cursorY)<=reach;
      this.mark.hidden=!visible;
      this.sight.hidden=false;
      this.mark.style.cssText='left:'+(w/2+tx)+'px;top:'+(hgt/2+ty)+'px;width:'+reach*2+'px;height:'+reach*2+'px';
      this.mark.className='orla-mark'+(open?' open':'')+(aligned&&open?' aligned':'');
      this.sight.style.cssText='left:'+(w/2+this.cursorX)+'px;top:'+(hgt/2+this.cursorY)+'px';
      if(fire&&open&&this.time-this.pulseAt>.18){
        this.pulseAt=this.time;
        v.suit.playPush();host.sound('push');
        const from=v.muzzle.getWorldPosition(new Vector3());
        const dest=aligned?point:new Vector3(2*this.cursorX/w,-2*this.cursorY/hgt,ndc.z).unproject(cam);
        const d=dest.sub(from);
        v.beam.position.copy(from).addScaledVector(d,.5);
        v.beam.scale.y=d.length();
        v.beam.quaternion.setFromUnitVectors(new Vector3(0,1,0),d.normalize());
        v.beam.material.color.setHex(aligned?0x99fffb:0xff915f);
        if(aligned){
          host.sound('vault-break');
          this.hp--;this.struck=true;this.revealing=false;
          this.shotAt=this.time;
          this.mark.hidden=this.sight.hidden=true;
          if(!this.hp){
            this.damage.reset();
            this.releasePoint.copy(boss.position);
            this.camera?.addTrauma(.34);
            v.wave.visible=v.shellScan.visible=false;
            host.state.setFlag(this.kind.id);
          }
        }else this.missUntil=this.time+.48;
      }
    }
    v.beam.visible=this.time-this.pulseAt<.155;
    if(!live&&!won)v.beam.visible=false;
    if(!this.hp||!this.shields)this.mark.hidden=this.sight.hidden=true;
    if(attacking&&this.shields>0&&this.hp>0&&this.phase>cycle){
      const nextStage=1+Math.floor((6-this.hp)/2);
      if(epic && nextStage>this.stage){
        this.stage=nextStage;
        v.ambush?.start(this.stage,p,host);
        v.warning.visible=v.wave.visible=v.shellScan.visible=false;
      }
      this.phase=0;this.revealing=this.struck=this.hitWave=false;
    }
    this.panel.textContent=t(this.kind.key)+(epic?'   /   '+t(this.stage===1?'phaseCall':this.stage===2?'phaseWave':'phaseSplit'):'')+'   ·   '+t('shells',{n:this.hp,s:this.shields})+'   ·   '+t('retreat');
    this.tip.textContent=t(!this.hp?(this.kind===watcher?'bossWon':'trialWon'):!this.shields?'retryWave':v.ambush?.active?'repelPack':!this.started?(epic?'startHunt':'startWave'):
      this.phase<warning?(this.stage===3?'splitSoon':hasWave?'waveSoon':'aimSoon'):this.phase<impact?'dodgeNow':
      this.revealing?aligned?'lockOrla':this.time<this.missUntil?'missOrla':'fireNow':this.struck?(hasWave?'waveSoon':'hitNow'):'pingNow');
    if(!this.hp)this.panel.textContent=t(this.kind.key)+'   ·   '+t('projectionClear');
    if(!won&&scanning&&!open&&this.phase<warning&&this.stage===1&&!spike)this.tip.textContent=t('shieldOrla');
  }
  private close(){
    this.damage.reset();
    this.mark.hidden=this.sight.hidden=true;
    this.conductor?.leaveHunt();
    this.conductor=undefined;
    this.view?.dispose();this.view=undefined;
    this.panel.hidden=this.tip.hidden=true;
  }
  dispose(){this.close();this.panel.remove();this.tip.remove();this.mark.remove();this.sight.remove();}
}

import {faunaPart} from '../creatures/Fauna.ts';

import {heartSeed} from '../world/HeartSeed.ts';

import {Footfalls} from '../audio/Footfalls.ts';
