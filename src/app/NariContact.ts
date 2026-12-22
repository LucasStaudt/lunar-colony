import type {PerspectiveCamera} from 'three';
import type {GameServices} from './services.ts';
import type {InputManager} from '../input/InputManager.ts';
import type {AudioEngine} from '../audio/AudioEngine.ts';
import {t} from '../ui/strings.ts';
import {NariView} from '../world/NariView.ts';
import {memories,contact} from '../progression/archive.ts';

const finale=['nariLast','heartOrigin','heartFear','heartPromise','heartPlan','heartSight'] as const;
export class NariContact{
  private view?:NariView;
  private spoken='';
  private topic=-1;
  private page=0;
  private time=0;
  private card=document.createElement('section');
  private heading=document.createElement('strong');
  private body=document.createElement('div');
  private hint=document.createElement('span');
  get active(){return !!this.view;}
  get scene(){return this.view?.scene;}
  constructor(container:HTMLElement){
    this.card.className='nari-contact';
    this.card.hidden=true;
    this.card.append(this.heading,this.body,this.hint);
    container.append(this.card);
  }
  start(){
    this.view=new NariView();
    this.time=0;
    this.spoken='';
    this.topic=-1;
    this.page=0;
  }
  frame(dt:number,input:InputManager,cam:PerspectiveCamera,host:GameServices,audio:AudioEngine){
    const {state}=host;
    this.card.hidden=!input.pointerLocked;
    input.consumeLook({x:0,y:0});input.consumeZoom();
    for(const key of ['jump','tool','journal','inventory','rotate','slide'] as const)input.consumePress(key);
    const choices=(['page1','page2','page3'] as const).map(key=>input.consumePress(key));
    const use=input.consumePress('interact'),scan=input.consumePress('scan');
    if(input.pointerLocked){
      if(input.consumePress('mute'))audio.cycleMode();
      this.time+=dt;
      if(this.topic===3){
        if(use&&this.page<finale.length-1){
          this.page++;
          host.sound(this.page===3?'radar':'reply');
        }else if(use){
          state.setFlag(contact.id);
          host.celebrate({stamp:t('heartKeeper'),name:t('orlaGear'),description:t('orlaManual'),hints:[t('bossGoal')]});
          host.sound('gardenSong');
          audio.hush();audio.endCutscene();
          this.close();return;
        }
      }else if(this.topic<0){
        const pick=choices.indexOf(true);
        if(pick>=0){
          this.topic=pick;
          this.page=0;
          host.sound('glyph');
        }else if(scan&&memories.every(m=>state.hasFlag(m.id))){
          this.topic=3;this.page=0;
          host.sound('gardenSong');
        }else if(use){
          audio.hush();audio.endCutscene();
          this.close();return;
        }
      }else if(use){
        const m=memories[this.topic]!;
        if(this.page===0){
          this.page=1;
          state.setFlag(m.id);
          host.sound('reply');
        }else this.topic=-1;
      }
    }
    audio.cutscene('contact',this.time);
    const line=this.topic===3?finale[this.page]!:this.topic<0?undefined:this.page?memories[this.topic]!.second:memories[this.topic]!.first;
    if((line??'')!==this.spoken){
      this.spoken=line??'';
      if(line)audio.speak(line,.35);else audio.hush();
    }
    this.view!.draw(cam,this.topic,this.time);
    if(this.topic===3){
      this.heading.textContent=t(this.page===0?'nariAnswer':this.page===3?'heartPlayer':'heartKeeper');
      this.body.textContent=t(finale[this.page]!);
      this.hint.textContent=t(this.page===finale.length-1?'nariClose':'nariMore');
    }else if(this.topic<0){
      this.heading.textContent=t('nariMenu');
      this.body.textContent=memories.map((m,i)=>(state.hasFlag(m.id)?'✓ ':'')+(i+1)+'   '+t(m.question)).join('\n');
      this.hint.textContent=(memories.every(m=>state.hasFlag(m.id))?t('nariPulse'):t('nariChoose'))+'     ·     '+t('nariLeave');
    }else{
      const m=memories[this.topic]!;
      this.heading.textContent=t(m.question);
      this.body.textContent=t(this.page?m.second:m.first);
      this.hint.textContent=t(this.page?'nariBack':'nariMore');
    }
  }
  private close(){
    this.card.hidden=true;
    this.view?.dispose();
    this.view=undefined;
  }
  dispose(){this.close();this.card.remove();}
}
