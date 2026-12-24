import {Devourer} from './Devourer.ts';
import { DamageResponse, impactTiming } from '../player/DamageResponse.ts';
import {Scene,Group,Color,HemisphereLight,DirectionalLight,MeshBasicMaterial,MeshLambertMaterial,
  ShaderMaterial,CylinderGeometry,TorusGeometry,Mesh,Vector3,type PerspectiveCamera} from 'three';
import {buildVaultSky} from '../world/VaultSky.ts';
import type {GameServices} from './services.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import {t} from '../ui/strings.ts';
import {LeaveGuard} from '../ui/LeaveGuard.ts';
import {watcher,trials} from '../progression/archive.ts';
import {PlayerModel} from '../player/PlayerModel.ts';
import {disposeObject3D} from '../utils/dispose.ts';
import {mergeStaticMeshes} from '../rendering/mergeStatic.ts';

import type {CameraRig} from '../rendering/CameraRig.ts';

type Monster=typeof trials[number];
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
  readonly eye=new MeshBasicMaterial({color:0xffb971});
  readonly warning=ring(0xff583a,2.45);
  readonly scan=ring(0x62ffdb,1);
  readonly wave=ring(0xffc456,1);
  readonly beam=new Mesh(new CylinderGeometry(.085,.085,1,7),new MeshBasicMaterial({color:0xb9fff4}));
  readonly wings:Group[]=[];
  constructor(kind:Monster){
    const wing=kind===trials[0];
    const scene=this.scene;
    scene.background=new Color(wing?0x142840:0x391e36);
    const light=new DirectionalLight(0xffdbb2,2.6);
    light.position.set(-6,12,5);
    scene.add(light,new HemisphereLight(0xb5e2ff,0xac7dcd,1.7),this.suit.root,this.beast,this.beam);
    this.suit.seedSuit.setStage(2);
    this.suit.setPulsadorVisible(true);
    const rock=new MeshLambertMaterial({color:wing?0x316184:0x874366,flatShading:true});
    const floor=new Mesh(new CylinderGeometry(10,10,.7,48),rock);
    floor.position.y=-.36;scene.add(floor);
    for(const r of [this.scan,this.warning,this.wave,ring(0x72dacf,9.5),ring(0x8677ab,4)]){
      r.rotation.x=-Math.PI/2;scene.add(r);r.position.y=.035;
    }
    const body=this.beast;
    const species=wing?'wing':'spine';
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
    mergeStaticMeshes(body);
  }
  dispose(){disposeObject3D(this.scene);}
}

// The two trials of the seed gates. The Echo Eater has its own file (Devourer.ts).
export class Resonance{
  private readonly damage = new DamageResponse();
  private view?:Arena;
  private camera?:CameraRig;
  private readonly velocity={x:0,y:0,z:0};
  private readonly duel:Devourer;
  private readonly guard=new LeaveGuard();
  private readonly look={x:0,y:0};
  private kind:Monster=trials[0];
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
  private struck=false;
  private revealing=false;
  private hitWave=false;
  private started=false;
  private called=false;
  private end=0;
  private readonly focusPoint=new Vector3();
  private readonly releasePoint=new Vector3();
  private complete(host:GameServices){
    this.close();
    host.hud.showTransmission('Gabriel · C-07',t(this.kind===trials[0]?'eastAir':'westAir'),4600);
  }
  get active(){return !!this.view||this.duel.active;}
  get scene(){return this.duel.scene??this.view?.scene;}
  constructor(container:HTMLElement){
    this.panel.className='hollow-bar';
    this.tip.className='hollow-line';
    this.panel.hidden=this.tip.hidden=true;
    this.mark.className='orla-mark';
    this.sight.className='orla-sight';
    this.mark.hidden=this.sight.hidden=true;
    container.append(this.panel,this.tip,this.mark,this.sight);
    this.duel=new Devourer(container);
  }
  start(id:string){
    if(id===watcher.id){this.duel.start();return;}
    this.kind=trials.find(p=>p.id===id)!;
    this.view=new Arena(this.kind);
    this.view.suit.seedSuit.bindDamage(this.damage);
    this.reset();
  }
  private reset(){
    this.damage.reset();
    this.started=this.revealing=this.struck=this.hitWave=false;
    this.phase=this.time=this.x=0;this.z=5;
    this.camera=undefined;
    this.jumpAt=this.scanAt=-2;
    this.called=false;this.end=0;
    this.missUntil=this.cursorX=this.cursorY=0;
    this.pulseAt=-2;
    this.shields=3;
    this.hp=this.kind===trials[0]?4:5;
  }
  frame(dt:number,input:InputManager,cam:PerspectiveCamera,host:GameServices,audio:AudioEngine,worldRig:CameraRig){
    if(this.duel.active){this.duel.frame(dt,input,cam,host,audio,worldRig);return;}
    const v=this.view!;
    const locked=input.pointerLocked;
    this.panel.hidden=this.tip.hidden=!locked;
    input.consumeLook(this.look);
    input.consumeZoom();
    for(const key of ['journal','inventory','slide','page1','page2','page3'] as const)input.consumePress(key);
    const jump=input.consumePress('jump'),ping=input.consumePress('scan'),fire=input.consumePress('tool'),use=input.consumePress('interact'),leave=input.consumePress('rotate');
    this.sight.hidden=this.mark.hidden=true;
    if(!locked)return;
    if(input.consumePress('mute'))audio.cycleMode();
    const won=this.hp===0;
    if(won){
      const before=this.end;
      this.end+=dt;
      if(use||leave||this.end>=3.1){
        this.complete(host);return;
      }
      if(before<.76&&this.end>=.76){
        v.suit.scanPulse();
        this.scanAt=this.time+dt;
        v.scan.position.set(this.x,.11,this.z);
        host.sound('gardenSong');
      }
    }else if(!this.shields?leave:this.guard.step(dt,leave)){
      this.close();return;
    }
    if(!won&&!this.shields&&use){
      this.reset();
    }
    const frameDt=dt;
    this.damage.advance(dt);
    this.camera??=worldRig.arenaCamera();
    if(!this.called){
      this.called=true;
      host.sound(this.kind===trials[0]?'wing-call':'spine-call');
    }
    if(!this.started&&ping)this.started=true;
    const live=this.started&&this.hp>0&&this.shields>0;
    // Stop attacks on victory, not the avatar, camera or visual effects.
    if(!live&&!won)dt=0;
    this.time+=dt;
    if(live)this.phase+=dt;
    const wing=this.kind===trials[0],spike=this.kind===trials[1];
    const warning=wing?.83:1.12;
    const impact=warning+1.24;
    const hasWave=spike;
    const cycle=impact+(wing?1.65:2.5);
    if(live&&this.phase>=warning&&this.phase-dt<warning)
      host.sound(wing?'wing-call':'spine-call');
    const dir=(key:Parameters<InputManager['isDown']>[0])=>Number(input.isDown(key));
    const dx=dir('right')-dir('left'),dz=dir('back')-dir('forward');
    const speed=7.5/Math.max(1,Math.hypot(dx,dz));
    this.x += dx * speed * dt + this.damage.stepX;
    this.z = Math.max(-1, this.z + dz * speed * dt + this.damage.stepZ);
    const r=Math.max(1,Math.hypot(this.x,this.z)/9.1);
    this.x/=r;this.z/=r;
    if(jump&&this.time-this.jumpAt>.89)this.jumpAt=this.time;
    this.velocity.x=dx*speed;this.velocity.z=dz*speed;
    const h=1.8*Math.sin(Math.min(1,(this.time-this.jumpAt)/.9)*Math.PI);
    const p={x:this.x,y:h,z:this.z};
    const boss=v.beast;
    boss.position.set(wing?4*Math.sin(this.time*1.85):0,2+.22*Math.cos(this.time*3),-5);
    if(won){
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
    v.wings.forEach((g,i)=>g.rotation.z=(i?1:-1)*Math.sin(this.time*(wing?8:3))*(wing?.54:.16));
    const facing=Math.atan2(boss.position.x-this.x,-5-this.z);
    v.suit.update({position:p,previousPosition:p,velocity:this.velocity,grounded:h<.1,landingSpeed:0,facing,previousFacing:facing},1,dt);
    if(won){
      v.suit.victoryPose(this.end,false);
      if(Math.hypot(this.velocity.x,this.velocity.z)>.1){
        v.suit.root.rotation.y=Math.atan2(this.velocity.x,this.velocity.z);
      }
    }
    if(this.phase<warning){this.aimX=this.x;this.aimZ=this.z;}
    v.warning.position.set(this.aimX,.09,this.aimZ);
    v.warning.visible=live&&this.phase<impact;
    v.warning.material.color.setHex(this.phase<warning?0xffb650:0xff4433);
    const harm = (dx: number, dz: number, intensity: number) => {
      const hit = this.damage.receive(dx, dz, intensity, () => {
        if (this.shields <= 0) return false;
        this.shields--;
        return true;
      });
      if (!hit) return;
      this.camera?.addTrauma(hit.shake);
      host.freeze(impactTiming.freeze);
      host.sound('shield-hit');
    };
    if (live && this.phase >= impact && this.phase - dt < impact) {
      host.sound('boss-slam');
      const dx = this.x - this.aimX, dz = this.z - this.aimZ;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.01) harm(this.x, this.z + 5, 1.35);
      else if (distance < 2.45) harm(dx, dz, 1.35);
    }
    const radius=(this.phase-impact)*8;
    v.wave.visible=live&&hasWave&&radius>0&&radius<17;
    v.wave.position.set(0,.24,-5);v.wave.scale.setScalar(Math.max(.01,radius));
    if(v.wave.visible&&!this.hitWave&&Math.abs(Math.hypot(this.x,this.z+5)-radius)<.6&&h<.44){
      this.hitWave=true;
      harm(this.x, this.z + 5, 0.95);
    }
    const open=live&&this.shields>0&&this.phase>=impact&&!this.struck;
    if(live&&!this.struck&&ping){
      if(!this.revealing)this.cursorX=this.cursorY=0;
      this.scanAt=this.time;this.revealing=true;
      v.suit.scanPulse();host.sound('radar');
      v.scan.position.set(this.x,.11,this.z);
    }
    v.scan.visible=this.time-this.scanAt<.62;
    v.scan.scale.setScalar(.15+16*(this.time-this.scanAt));
    v.eye.color.setHex(this.revealing?0x55ffe2:open?0xf4ffff:0xff7744);
    const fade=Math.max(0,1-this.end/1.75);
    boss.visible=fade>0;
    boss.scale.setScalar(Math.max(.001,fade*(this.struck&&!won?.86:1)));
    cam.position.set(0,17,14).multiplyScalar(Math.max(1,1.25/cam.aspect));
    const focus=won?Math.min(1,this.end/1.4):0;
    const zoomIn=focus*focus*(3-2*focus);
    cam.position.lerp(this.focusPoint.set(this.x,3.3,this.z+6),zoomIn);
    cam.lookAt(this.x*zoomIn,1.15*zoomIn,this.z*zoomIn);
    this.camera.applyShake(frameDt);
    cam.updateMatrixWorld();
    const scanning=live&&this.shields>0&&this.revealing;
    v.shellScan.visible=scanning;
    v.lens.uniforms.clock!.value=this.time;
    let aligned=false;
    if(scanning){
      const point=boss.localToWorld(v.sites[(wing?4:5)-this.hp]!.clone());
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
    if(live&&this.shields>0&&this.hp>0&&this.phase>cycle){
      this.phase=0;this.revealing=this.struck=this.hitWave=false;
    }
    this.panel.textContent=t(this.kind.key)+'   ·   '+t('shells',{n:this.hp,s:this.shields})+'   ·   '+t('retreat');
    this.tip.textContent=this.guard.question||t(!this.hp?'trialWon':!this.shields?'retryWave':!this.started?'startWave':
      this.phase<warning?(hasWave?'waveSoon':'aimSoon'):this.phase<impact?'dodgeNow':
      this.revealing?aligned?'lockOrla':this.time<this.missUntil?'missOrla':'fireNow':this.struck?(hasWave?'waveSoon':'hitNow'):'pingNow');
    if(!this.hp)this.panel.textContent=t(this.kind.key)+'   ·   '+t('projectionClear');
    if(!won&&scanning&&!open&&this.phase<warning&&!spike)this.tip.textContent=t('shieldOrla');
  }
  private close(){
    this.damage.reset();
    this.mark.hidden=this.sight.hidden=true;
    this.view?.dispose();this.view=undefined;
    this.panel.hidden=this.tip.hidden=true;
  }
  dispose(){this.duel.dispose();this.close();this.panel.remove();this.tip.remove();this.mark.remove();this.sight.remove();}
}

import {faunaPart} from '../creatures/Fauna.ts';
