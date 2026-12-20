import type {PerspectiveCamera} from 'three';
import type {GameServices} from './services.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {NariContact} from './NariContact.ts';
import {Resonance} from './Resonance.ts';
import {contact,watcher,trials,archiveTarget,mirrors,turnsLeft,core,tree,gardens,receiver} from '../progression/archive.ts';
import {ArchiveView} from '../world/ArchiveView.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {capsuleCollider} from '../world/collision.ts';
import {t} from '../ui/strings.ts';

import {nearPolar,records,organ,iri,south,sequence,recorded} from '../progression/polar.ts';
import {PolarView} from '../world/PolarView.ts';

export class Archive{
  private polar?:PolarView;
  private playAt=-10;
  private now=0;
  private lastNote=-1;
  private step=0;
  scan(x:number,z:number){
    const {state:s,hud}=this.host;
    if(!nearPolar(s,x,z))return false;
    const ice=records.find(p=>Math.hypot(p.x-x,p.z-z)<3);
    if(ice){
      this.host.sound(ice.note);
      if(s.setFlag(ice.id)&&recorded(s))hud.showTransmission('Iri',t('northReady'));
      else hud.showToast(t('northFound',{n:records.filter(p=>s.hasFlag(p.id)).length}));
      return true;
    }
    if(!recorded(s)||s.hasFlag(south.id))return false;
    this.step=0;this.playAt=this.now;this.lastNote=-1;
    hud.showToast(t('pipeClue'));
    return true;
  }
  private polarUpdate(x:number,z:number,time:number){
    const s=this.host.state;
    if(!s.hasFlag(tree.id))return;
    if(!this.polar){
      this.polar=new PolarView();
      this.host.scene.add(this.polar.root);
      for(const p of [...records,...organ]){
        const y=terrainHeight(p.x,p.z);
        this.host.addSolid([capsuleCollider(p.id,{...p,y},{...p,y:y+2.7},.81)]);
      }
    }
    this.now=time;
    const elapsed=time-this.playAt,index=Math.floor(elapsed/.97);
    const note=sequence[index];
    if(note!==undefined&&this.lastNote!==index){
      this.lastNote=index;
      this.host.sound((['bellOne','bellTwo','bellThree'] as const)[note]);
    }
    this.polar.draw(s,x,z,time,elapsed% .97<.68?(note??-1):-1);
    this.label.hidden=!recorded(s)||s.hasFlag(south.id)||Math.hypot(x,z-south.z)>=11;
    if(!this.label.hidden)this.label.textContent=t('pipeHelp');
  }
  private host:GameServices;
  private audio:AudioEngine;
  private view?:ArchiveView;
  private label=document.createElement('div');
  private age=-1;
  private solid=new Set<string>();
  private talk:NariContact;
  private battle:Resonance;
  get scene(){return this.talk.scene??this.battle.scene;}
  get active(){return this.age>=0||this.talk.active||this.battle.active;}
  constructor(container:HTMLElement,host:GameServices,audio:AudioEngine){
    this.talk=new NariContact(container);
    this.battle=new Resonance(container);
    this.host=host;
    this.audio=audio;
    this.label.className='landing-caption';
    this.label.hidden=true;
    container.append(this.label);
  }
  interactables():Interactable[]{
    return [receiver,...mirrors,contact,watcher,core,tree,...gardens,...trials,...organ,iri].map(p=>({...p,y:terrainHeight(p.x,p.z)+.7,range:3}));
  }
  isAvailable(id:string){
    const s=this.host.state;
    const m=mirrors.find(p=>p.id===id);
    if(m)return s.hasFlag(receiver.id)&&turnsLeft(s,m)>0;
    if(id===iri.id)return s.hasFlag(south.id)&&!s.hasFlag(id);
    if(organ.some(p=>p.id===id))return recorded(s)&&!s.hasFlag(south.id);
    if(gardens.some(p=>p.id===id))return s.hasFlag(tree.id)&&!s.hasFlag(id);
    if(trials.some(p=>p.id===id))return s.hasFlag(tree.id)&&!s.hasFlag(id);
    if([receiver.id,contact.id,watcher.id,core.id,tree.id].some(key=>key===id))return archiveTarget(s)?.id===id;
    return;
  }
  use(id:string){
    if(!this.isAvailable(id))return false;
    const {state:s,hud}=this.host;
    const m=mirrors.find(p=>p.id===id);
    if(m){
      s.setFlag(id+'-'+turnsLeft(s,m));
      const n=mirrors.filter(p=>!turnsLeft(s,p)).length;
      this.host.sound(turnsLeft(s,m)?'bellOne':n===3?'gardenSong':'bellThree');
      hud.showToast(t(turnsLeft(s,m)?'tryTurn':'lightCount',{n}));
      return true;
    }
    if(id===iri.id){
      s.setFlag(id);this.host.sound('gardenSong');
      this.host.celebrate({stamp:'IRI',name:t('iriVisit'),description:t('iriEnd'),hints:[t('iriReward')]});
      return true;
    }
    const tube=organ.findIndex(p=>p.id===id);
    if(tube>=0){
      this.playAt=-10;
      this.host.sound((['bellOne','bellTwo','bellThree'] as const)[tube]!);
      if(tube!==sequence[this.step]){
        this.step=0;hud.showToast(t('pipeMiss'));return true;
      }
      if(++this.step===sequence.length){
        s.setFlag(south.id);this.host.sound('gardenSong');
        hud.showTransmission('Iri',t('polarLog'));
      }else hud.showToast(t('pipeCount',{n:this.step}));
      return true;
    }
    if(id===contact.id){
      this.audio.stopRadio();
      this.talk.start();
      this.host.sound('reply');
      return true;
    }
    const fight=[watcher,...trials].find(p=>p.id===id);
    if(fight){
      this.battle.start(fight.id);
      this.host.sound('burn');
      return true;
    }
    s.setFlag(id);
    if(id===receiver.id){
      this.audio.radio('pilot');
      hud.showTransmission('Bia · LUNA-1',t('flightLine'),6400);
    }else if(id===core.id){
      this.audio.radio('earthLog');
      hud.showTransmission(t('echoTitle'),t('earthLine'),13000);
    }else if(id===tree.id){
      this.age=0;
      this.host.sound('gardenSong');
      this.audio.radio('answer');
    }else{
      this.host.sound('gardenSong');
      hud.showToast(t('groveReady',{n:gardens.filter(p=>s.hasFlag(p.id)).length}));
    }
    return true;
  }
  update(time:number,x:number,z:number){
    const s=this.host.state;
    if(!s.hasFlag(receiver.id))return;
    if(!this.view){
      this.view=new ArchiveView();
      this.host.scene.add(this.view.root);
    }
    for(const p of [core,...mirrors,tree,...gardens]){
      if(this.solid.has(p.id)||(p===tree?!s.hasFlag(core.id):gardens.some(g=>g.id===p.id)&&!s.hasFlag(tree.id)))continue;
      const y=terrainHeight(p.x,p.z);
      this.host.addSolid([capsuleCollider(p.id,{x:p.x,y,z:p.z},{x:p.x,y:y+1.6,z:p.z},.49)]);
      this.solid.add(p.id);
    }
    if(s.hasFlag(tree.id)&&!this.solid.has('garden-bench')&&!this.active){
      const x=tree.x+1.75,z=tree.z-1,y=terrainHeight(x,z)+.4;
      this.host.addSolid([capsuleCollider('garden-bench',{x:x-.53,y,z:z-.4},{x:x+.53,y,z:z+.4},.3)]);
      this.solid.add('garden-bench');
    }
    if(!this.active)this.polarUpdate(x,z,time);
    this.view.update(s,time,x,z,this.age);
  }
  frame(dt:number,input:InputManager,cam:PerspectiveCamera,rig:import('../rendering/CameraRig.ts').CameraRig){
    if(this.talk.active)return this.talk.frame(dt,input,cam,this.host,this.audio);
    if(this.battle.active)return this.battle.frame(dt,input,cam,this.host,this.audio,rig);
    const locked=input.pointerLocked;
    input.consumeLook({x:0,y:0});input.consumeZoom();
    for(const key of ['jump','scan','tool','journal','inventory','rotate','slide','page1','page2','page3'] as const)input.consumePress(key);
    if(input.consumePress('mute')&&locked)this.audio.cycleMode();
    const skip=input.consumePress('interact');
    const prev=this.age;
    if(locked)this.age+=dt;
    const a=this.age,{x,z}=tree,y=terrainHeight(x,z);
    if(prev<4.6&&a>=4.6){
      this.audio.radio('lastPilot');
      this.host.rings.spawn(x,y+.6,z,0,1,0,12,2,{color:0x77ffd0});
    }
    if(prev<9.6&&a>=9.6)this.audio.radio('keeperEnd');
    if(a>=16||(locked&&skip)){
      this.audio.stopRadio();
      this.age=-1;
      this.label.hidden=true;
      this.update(0,x,z);
      this.host.celebrate({stamp:'COLLINS',name:t('afterTitle'),description:t('groveStory'),hints:[t('airGrove')]});
      return;
    }
    this.update(a,x,z);
    this.label.hidden=!locked;
    this.label.textContent=t(a<4.6?'replyLine':a<9.6?'pilotLine':a<12.5?'keeperEnd':'archiveCredits')+'   ·   '+t('skipPort');
    const r=6+Math.min(a,9)*.57,b=-.78+Math.min(a,12)*.061;
    cam.position.set(x+Math.sin(b)*r,y+1.55+a*.42,z+Math.cos(b)*r);
    cam.lookAt(x,y+.7+Math.min(1,a/4)*2,z);
    cam.updateMatrixWorld();
  }
  dispose(){this.polar?.dispose();this.talk.dispose();this.battle.dispose();this.view?.dispose();this.label.remove();}
}
