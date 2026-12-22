import {Mesh,MeshBasicMaterial,OctahedronGeometry,type PerspectiveCamera} from 'three';
import type {PlayerModel} from '../player/PlayerModel.ts';
import type {JetWash} from '../rendering/JetWash.ts';
import type {GameServices} from './services.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {Interactable} from '../interaction/InteractionSystem.ts';
import {NariContact} from './NariContact.ts';
import {chambers} from '../progression/chambers.ts';
import {scope} from '../progression/scope.ts';
import {outerOpen} from '../progression/reach.ts';
import {gates} from '../progression/afterglow.ts';
import {PlanetRun} from './PlanetRun.ts';
import {transitArch} from '../world/Outpost.ts';
import {ChamberRun} from './ChamberRun.ts';
import {vaultGate} from '../world/GravityVault.ts';
import {Resonance} from './Resonance.ts';
import {OuterRegions} from '../world/OuterRegions.ts';
import {LavaTube} from '../world/LavaTube.ts';
import {forks,nestMouth,relics,tubes,glassSites,basaltSites,contact,watcher,trials,archiveTarget,mirrors,turnsLeft,core,tree,gardens,receiver} from '../progression/archive.ts';
import {ArchiveView} from '../world/ArchiveView.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {capsuleCollider,sphereCollider} from '../world/collision.ts';
import {t} from '../ui/strings.ts';

import {nearPolar,records,organ,iri,south,sequence,recorded} from '../progression/polar.ts';
import {PolarView} from '../world/PolarView.ts';

export class Archive{
  private polar?:PolarView;
  private playAt=-10;
  private now=0;
  private lastNote=-1;
  private step=0;
  private regions?:OuterRegions;
  private nest?:LavaTube;
  private activate(site:{id:string;x:number;z:number},glass:boolean){
    const {state,hud,rings}=this.host;
    if(!state.setFlag(site.id))return;
    this.host.sound('gardenSong');
    rings.spawn(site.x,terrainHeight(site.x,site.z)+.2,site.z,0,1,0,6,.9,{color:0x74ffe1});
    // Before the tree the news comes from Cadó: Gabriel may still be underground.
    if(state.hasFlag(tree.id))hud.showTransmission('Gabriel · C-07',t(glass?'glassReady':'basaltReady'),6200);
    else hud.showTransmission(t('sallyName')+' · '+t('sallyRole'),t(glass?'glassEarly':'basaltEarly'),6800);
  }
  scan(x:number,z:number){
    const {state:s,hud}=this.host;
    if(s.hasFlag(tree.id))for(const tube of tubes){
      const mouth=Math.sign(tube.z)*234;
      if(!s.hasFlag(tube.id)){
        const nodes=forks(tube);
        const node=nodes.find(n=>Math.hypot(n.x-x,n.z-z)<3.5);
        if(node){
          const next=nodes.find(n=>!s.hasFlag(n.id));
          if(!next){hud.showToast(t('lensGuide'));return true;}
          if(node.id!==next.id){
            this.host.sound('warning');
            hud.showToast(t(tube===tubes[0]?'bellOrder':'tideOrder'));
          }else{
            s.setFlag(node.id);
            this.host.sound(next===nodes[0]?'bellOne':'gardenSong');
            hud.showToast(t(next===nodes[0]?'toneOne':'lensGuide'));
          }
          return true;
        }
        if(Math.sign(tube.z)*z>238&&Math.abs(x-tube.x)<11&&Math.abs(z)<286){
          const next=nodes.find(n=>!s.hasFlag(n.id));
          const aim=next??tube;
          this.host.rings.spawn(aim.x,terrainHeight(aim.x,aim.z)+.25,aim.z,0,1,0,3,.85,{color:0xaaffdd});
          hud.showToast(t(!next?'lensGuide':tube===tubes[0]?'bellOrder':'tideOrder'));
          return true;
        }
      }
      if(!s.hasFlag(tube.id)&&Math.hypot(x-tube.x,z-mouth)<53){
        const signalZ=Math.abs(z)>234?tube.z:mouth;
        this.host.rings.spawn(tube.x,terrainHeight(tube.x,signalZ)+.32,signalZ,0,1,0,4,1.6,{color:0x8affdf});
        this.regions?.caves?.reveal(tube.id);
        hud.showToast(t('tubeDistance',{n:Math.round(Math.hypot(x-tube.x,z-mouth))}));
        return true;
      }
    }
    const site=glassSites.find(p=>Math.hypot(x-p.x,z-p.z)<=6);
    if(site&&outerOpen(s)){
      if(s.hasFlag(site.id))hud.showToast(t('mapAir'));
      else this.activate(site,true);
      return true;
    }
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
        // The stones stand on a skirt of rocks, wider than the column.
        this.host.addSolid([capsuleCollider(p.id,{...p,y},{...p,y:y+2.7},.81),sphereCollider(p.id+'-base',{x:p.x,y:y-.35,z:p.z},1.3)]);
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
  private readonly container:HTMLElement;
  private run?:ChamberRun;
  private expedition?:PlanetRun;
  private arches:ReturnType<typeof transitArch>[]=[];
  private readonly gates:ReturnType<typeof vaultGate>[]=[];
  private updateGates(time:number) {
    // The Watcher held the Heart. Only the restored tree can grow the gates.
    // Defer both geometry and physics so the dormant sites are clear on old saves.
    if(!this.host.state.hasFlag(tree.id))return;
    const power=this.age<0?1:Math.min(1,Math.max(0,(this.age-4.6)/5));
    if(power<=0)return;
    if(!this.arches.length)for(const gate of gates){
      const arch=transitArch(tree,gate);
      this.arches.push(arch);
      this.host.scene.add(arch.root);
      for(const side of [-1,1]){
        // Two short lengths follow the curve of the ring; the way through stays open.
        const z=gate.z,y=terrainHeight(gate.x,z),x=(r:number)=>gate.x+r*side;
        this.host.addSolid([capsuleCollider(gate.id+side,{x:x(1.75),y:y+.4,z},{x:x(2.4),y:y+1.7,z},.27),
          capsuleCollider(gate.id+side+'-top',{x:x(2.43),y:y+1.8,z},{x:x(2.05),y:y+3.5,z},.27)]);
      }
    }
    for(const arch of this.arches)arch.awaken(power,time);
    chambers.forEach((site,i)=>{
      let gate=this.gates[i];
      if(!gate){
        gate=vaultGate(site,i===0);
        this.gates.push(gate);
        this.host.scene.add(gate.root);
        for(const side of [-1,1]){
          const x=site.x+1.93*side, z=site.z, y=terrainHeight(x,z);
          this.host.addSolid([capsuleCollider(site.id+side,{x,y,z},{x,y:y+4,z},.48)]);
        }
      }
      gate.root.visible=power>=.5;
      gate.root.position.y=terrainHeight(site.x,site.z)-5*Math.max(0,1-(power-.5)*2);
      const done=this.host.state.hasFlag(site.id);
      gate.light.color.setHex(power<1?0x484857:done?0x426377:gate.activeColor);
      gate.key.visible=power===1&&!done;
      gate.key.rotation.y=time;
      gate.key.position.y=2.24+.2*Math.sin(time*2);

    });
  }
  get soundFrame(){return this.expedition?.soundFrame??{terrain:this.run?'vault' as const:'quiet' as const};}
  get scene(){return this.expedition?.scene??this.run?.view.scene??this.talk.scene??this.battle.scene;}
  get active(){return !!this.expedition||!!this.run||this.age>=0||this.talk.active||this.battle.active;}
  private readonly suit:PlayerModel;
  private readonly wash:JetWash;
  private readonly bud=new Mesh(new OctahedronGeometry(.14),new MeshBasicMaterial({color:0x80ffdc}));
  constructor(container:HTMLElement,host:GameServices,audio:AudioEngine,suit:PlayerModel,wash:JetWash){
    this.suit=suit;
    this.wash=wash;
    this.bud.visible=false;
    host.scene.add(this.bud);
    this.container=container;
    this.talk=new NariContact(container);
    this.battle=new Resonance(container);
    this.host=host;
    this.audio=audio;
    this.label.className='landing-caption';
    this.label.hidden=true;
    container.append(this.label);
  }
  interactables():Interactable[]{
    return [...gates,...chambers,receiver,...mirrors,contact,watcher,core,tree,...gardens,...trials,...organ,iri,...relics].map(p=>({...p,y:terrainHeight(p.x,p.z)+.7,range:3}));
  }
  isAvailable(id:string){
    const s=this.host.state;
    const m=mirrors.find(p=>p.id===id);
    if(gates.some(g=>g.id===id))return this.age<0&&s.hasFlag(tree.id);
    if(chambers.some(site=>site.id===id))return this.age<0&&s.hasFlag(tree.id)&&!s.hasFlag(id);
    if(id===watcher.id)return s.hasFlag(contact.id)&&s.hasFlag('nest-entered')&&!s.hasFlag(id)&&!s.hasFlag(core.id);
    if(relics.some(p=>p.id===id))return s.hasFlag(tree.id)&&!s.hasFlag(id);
    if(m)return s.hasFlag(receiver.id)&&turnsLeft(s,m)>0;
    if(id===iri.id)return s.hasFlag(south.id)&&!s.hasFlag(id);
    if(organ.some(p=>p.id===id))return recorded(s)&&!s.hasFlag(south.id);
    if(gardens.some(p=>p.id===id))return scope.cuttings&&s.hasFlag(tree.id)&&!s.hasFlag(id);
    if(trials.some(p=>p.id===id))return s.hasFlag(tree.id)&&!s.hasFlag(id);
    if([receiver.id,contact.id,core.id,tree.id].some(key=>key===id))return archiveTarget(s)?.id===id;
    return;
  }
  use(id:string){
    if(!this.isAvailable(id))return false;
    const gate=gates.find(g=>g.id===id);
    if(gate){
      this.expedition=new PlanetRun(this.container,this.host,gate.site);
      return true;
    }
    const chamber=chambers.find(site=>site.id===id);
    if(chamber){
      this.run=new ChamberRun(this.container,chamber,this.host);
      return true;
    }
    const {state:s,hud}=this.host;
    const m=mirrors.find(p=>p.id===id);
    const relic=relics.find(p=>p.id===id);
    if(relic){
      const tube=tubes.find(p=>p.id===id);
      if(tube&&forks(tube).some(n=>!s.hasFlag(n.id))){
        hud.showToast(t(tube===tubes[0]?'bellOrder':'tideOrder'));
        this.host.sound('warning');
        return true;
      }
      s.setFlag(id);
      const cave=tubes.some(p=>p.id===id);
      this.host.sound(cave?'gardenSong':'bellTwo');
      hud.showTransmission(t(relic.key),t(relic.log),9400);
      this.host.rings.spawn(relic.x,terrainHeight(relic.x,relic.z)+.3,relic.z,0,1,0,4,.8,{color:0x96ffdb});
      return true;
    }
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
      this.audio.hush();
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
      hud.showTransmission('Daiana · LUNA-1',t('flightLine'),6400);
    }else if(id===core.id){
      hud.showTransmission(t('echoTitle'),t('earthLine'),13000,'reveal');
    }else if(id===tree.id){
      this.age=0;
      this.audio.speak('replyLine',.15);
    }else{
      this.host.sound('gardenSong');
      hud.showToast(t('groveReady',{n:gardens.filter(p=>s.hasFlag(p.id)).length}));
    }
    return true;
  }
  /** Glass Valley and Basalt Road: open from the rover repair on. */
  private outer(x:number,z:number,time:number){
    const s=this.host.state;
    this.regions??=new OuterRegions(this.host);
    const gate=basaltSites.find(p=>!s.hasFlag(p.id));
    if(gate&&Math.abs(x-gate.x)<4&&Math.abs(z-gate.z)<1.6)this.activate(gate,false);
    this.regions.update(s,x,z,time,s.hasFlag(tree.id));
  }
  update(time:number,x:number,z:number){
    this.updateGates(time);
    const s=this.host.state;
    if(outerOpen(s)&&!this.active)this.outer(x,z,time);
    if(!s.hasFlag(receiver.id))return;
    if(!this.view){
      this.view=new ArchiveView();
      this.host.scene.add(this.view.root);
    }
    for(const p of [core,...mirrors,tree,...gardens]){
      if(this.solid.has(p.id)||(p===tree?!s.hasFlag(core.id):gardens.some(g=>g.id===p.id)&&!(s.hasFlag(tree.id)&&(scope.cuttings||s.hasFlag(p.id)))))continue;
      const y=terrainHeight(p.x,p.z);
      this.host.addSolid([capsuleCollider(p.id,{x:p.x,y,z:p.z},{x:p.x,y:y+1.6,z:p.z},.49)]);
      this.solid.add(p.id);
    }
    if(s.hasFlag(tree.id)&&!this.solid.has('trials')){
      this.solid.add('trials');
      for(const p of trials){
        const y=terrainHeight(p.x,p.z);
        for(const side of [-1,1])this.host.addSolid([capsuleCollider(p.id+'-ring'+side,{x:p.x,y:y+.5,z:p.z+side*.95},{x:p.x,y:y+2.9,z:p.z+side*1.62},.2)]);
      }
    }
    if(s.hasFlag(tree.id)&&!this.solid.has('garden-bench')&&!this.active){
      const x=tree.x+1.75,z=tree.z-1,y=terrainHeight(x,z)+.4;
      this.host.addSolid([capsuleCollider('garden-bench',{x:x-.53,y,z:z-.4},{x:x+.53,y,z:z+.4},.3)]);
      this.solid.add('garden-bench');
    }
    if(s.hasFlag(contact.id)){
      this.nest??=new LavaTube(this.host,watcher);
      this.nest.update(s,x,z,time);
      if(!s.hasFlag(watcher.id)&&Math.abs(x-nestMouth.x)<5&&z>=nestMouth.z-3&&z<180&&s.setFlag('nest-entered')){
        this.host.sound('wing-call');
        this.host.addTrauma(.21);
        this.host.hud.showTransmission(t('heartKeeper'),t('nestWarning'),5300,'reveal');
      }
    }
    if(s.hasFlag(tree.id)&&!this.active){
      for(const tube of tubes)if(Math.abs(x-tube.x)<6&&z*Math.sign(tube.z)>227&&z*Math.sign(tube.z)<284&&
        !s.hasFlag(tube.id)&&s.setFlag(tube.id+'-entered')){
        this.host.hud.showToast(t(tube===tubes[0]?'bellOrder':'tideOrder'));
      }
    }
    if(!this.active)this.polarUpdate(x,z,time);
    this.view.update(s,time,x,z,this.age);
  }
  // Only the model moves in this shot. The controller stays on its safe landing point.
  private firstIgnition(cam:PerspectiveCamera,dt:number,time:number,prev:number){
    const suit=this.suit,p=suit.root.position;
    const yaw=suit.root.rotation.y,fx=Math.sin(yaw),fz=Math.cos(yaw);
    const travel=Math.min(1,time/1.18),u=travel*travel*(3-2*travel);
    const deploy=Math.min(1,Math.max(0,(time-1.12)/.58));
    const firing=time>=1.75&&time<2.5;
    const hop=Math.max(0,Math.min(1,(time-1.75)/1.54));
    const lift=Math.sin(hop*Math.PI)**2*.85;
    p.y+=lift;
    if(prev<1.18&&time>=1.18){
      this.host.sound('bellThree');
      suit.scanPulse();
    }
    if(prev<1.75&&time>=1.75){
      this.host.sound('jet-on');
      this.host.dust.burst(p.x,p.y+.05,p.z,17,2.2,.45);
    }
    if(prev<3.29&&time>=3.29)this.host.sound('land');
    this.bud.visible=travel<1;
    this.bud.position.set(tree.x+(p.x-fx*.39-tree.x)*u,
      (terrainHeight(tree.x,tree.z)+2.2)*(1-u)+(p.y+1.04)*u+.34*Math.sin(u*Math.PI),
      tree.z+(p.z-fz*.39-tree.z)*u);
    this.bud.rotation.y=time*5;
    this.bud.scale.set(.84,1.6,.84);
    suit.seedSuit.setStage(travel===1?2:1);
    const nozzle=suit.jetVisual(true,firing,1,0,deploy);
    this.wash.update(dt,nozzle,1,terrainHeight,this.host.columns);
    const distance=2.25+Math.min(1,Math.max(0,time-1.28))*1.92;
    const angle=yaw+.71-.37*Math.min(1,time/2);
    cam.position.set(p.x-Math.sin(angle)*distance,p.y+1.44+.32*deploy,p.z-Math.cos(angle)*distance);
    cam.lookAt(p.x,p.y+1.04-.24*deploy,p.z);
    cam.updateMatrixWorld();
    this.label.textContent=t(time<1.75?'jetBind':'jetAward');
  }

  frame(dt:number,input:InputManager,cam:PerspectiveCamera,rig:import('../rendering/CameraRig.ts').CameraRig){
    if(this.expedition){
      if(input.consumePress('mute')&&input.pointerLocked)this.audio.cycleMode();
      if(this.expedition.frame(dt,input,rig)){
        this.expedition.dispose();
        this.expedition=undefined;
      }
      return;
    }
    if(this.run){
      if(input.consumePress('mute')&&input.pointerLocked)this.audio.cycleMode();
      if(this.run.frame(dt,input,rig,this.host)){
        this.run.dispose();
        this.run=undefined;
      }
      return;
    }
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
      this.audio.speak('pilotLine');
      this.host.sound('bloom');
      this.host.rings.spawn(x,y+.6,z,0,1,0,12,2,{color:0x77ffd0});
    }
    if(prev>=0&&a<16)this.audio.cutscene('tree',a);
    if(prev<9.75&&a>=9.75)this.audio.speak('keeperEnd');
    if(locked&&skip&&prev<16){
      this.audio.hush();this.audio.endCutscene();
      this.age=16;
    }
    if(this.age>=16&&this.age<21.2&&!(locked&&prev>=16&&(skip||(this.age>=19.3&&input.isDown('jet'))))){
      this.label.hidden=!locked;
      this.update(this.age,x,z);
      this.firstIgnition(cam,locked?dt:0,this.age-16,prev-16);
      return;
    }
    if(this.age>=16){
      this.bud.visible=false;
      this.audio.hush();this.audio.endCutscene();
      this.age=-1;
      this.label.hidden=true;
      this.update(0,x,z);
      this.host.celebrate({stamp:'COLLINS',name:t('afterTitle'),description:t('groveStory'),hints:[t('signalOpen'),t('guardianGift')]});
      return;
    }
    this.update(a,x,z);
    this.label.hidden=!locked;
    this.label.textContent=t(a<4.6?'replyLine':a<9.6?'pilotLine':a<12.5?'keeperEnd':'archiveCredits')+'   ·   '+t('skipPort');
    const r=6+Math.min(a,9)*.57,b=-.78+Math.min(a,12)*.061;
    cam.position.set(x+Math.sin(b)*r,y+1.55+a*.42,z+Math.cos(b)*r);
    const pan=Math.min(1,Math.max(0,(a-4.6)/5));
    const blend=pan*pan*(3-2*pan);
    cam.position.x+=(x-3-cam.position.x)*blend;
    cam.position.z+=(z+12-cam.position.z)*blend;
    cam.lookAt(x+(gates[0].x-x)*.62*blend,y+.7+Math.min(1,a/4)*2-blend,z+(gates[0].z-z)*.62*blend);
    cam.updateMatrixWorld();
  }
  dispose(){this.bud.removeFromParent();this.bud.geometry.dispose();this.bud.material.dispose();this.expedition?.dispose();this.run?.dispose();this.polar?.dispose();this.talk.dispose();this.battle.dispose();this.view?.dispose();this.label.remove();}
}
