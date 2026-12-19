import {vaultSamples} from './VaultSamples.ts';

type Voice=keyof typeof vaultSamples;
const cache=new Map<Voice,AudioBuffer>();
const levels=Float32Array.from({length:256},(_,i)=>{
  const x=i-128;
  return Math.sign(x)*(256**(Math.abs(x)/127)-1)/255;
});
function sample(ctx:AudioContext,key:Voice){
  const existing=cache.get(key);
  if(existing)return existing;
  const raw=atob(vaultSamples[key]);
  const buf=ctx.createBuffer(1,raw.length,24000);
  const pcm=buf.getChannelData(0);
  for(let i=0;i<raw.length;i++)pcm[i]=levels[raw.charCodeAt(i)]!;
  cache.set(key,buf);
  return buf;
}
export function voice(ctx:AudioContext,out:AudioNode,key:Voice,at:number,level:number,rate=1,offset=0,span=10,pan=0){
  const src=ctx.createBufferSource();
  src.buffer=sample(ctx,key);
  src.playbackRate.value=rate;
  const amp=ctx.createGain();
  const stop=at+Math.min(span,src.buffer.duration-offset)/rate;
  amp.gain.setValueAtTime(0,at);
  amp.gain.linearRampToValueAtTime(level,at+.003);
  amp.gain.setValueAtTime(level,Math.max(at+.004,stop-.055));
  amp.gain.linearRampToValueAtTime(0,stop);
  src.connect(amp);
  if(pan){
    const p=ctx.createStereoPanner();p.pan.value=pan;
    amp.connect(p).connect(out);
  }else amp.connect(out);
  src.start(at,offset);
  src.stop(stop);
}

const pitch=(semitones:number)=>2**(semitones/12);
type Strike=(key:Voice,gain:number,rate:number,pan:number)=>void;
// Two bars of 5/4 per attack. The gaps leave room for the target lock and scan.
export function scoreStep(stage:number,index:number,play:Strike){
  const step=index%40,bar=Math.floor(index/20)%8,j=step%20;
  const root=[0,0,-2,-2,-4,-4,1,1][bar]!;
  const motif=[0,1,7,6,0,3,1,-2];
  const note=motif[Math.floor(index/5)%8]!;
  if(step===0||step===20){
    play('horn',.275,pitch(root),-.17);
    play('choir',stage===1?.092:.153,pitch(root+7),.24);
    if(stage>1)play('horn',.114,pitch(root+7),.33);
  }
  if(j===0||j===12||j===6||stage===3&&j===16)play('drum',j===0?.51:.345,j===6?1.13:.95,0);
  if(j===3||j===14||stage>1&&[7,10,17,18].includes(j))play('tom',j===14?.29:.18,step%2?.84:1.13,j===3?-.29:.31);
  if(j%2===0){
    const accent=[0,6,12,16].includes(j);
    const low=[0,0,7,0,1,0,0,7,1,0][j/2]!;
    play('cello',accent?.296:.189,pitch(root+low),-.29);
    if(stage>1)play('viola',accent?.183:.12,pitch(root+note),.34);
  }
  if(stage===3&&j%2===1)play('viola',.131,pitch(root+(j%4===1?7:1)),.26);
  if(j===8||j===18||stage===3&&j%4===3)play('steel',j===18?.16:.088,j%2?1.12:.83,.46);
  if(stage===3&&j===12)play('choir',.126,pitch(root+13),-.28);
}

export type HuntState='waiting'|'fighting'|'lost'|'won'|'paused';
export class VaultScore{
  private ctx:AudioContext;
  private music:GainNode;
  private effects:GainNode;
  private next=0;
  private index=0;
  private state?:HuntState;
  private stage=0;
  private duckUntil=0;
  constructor(ctx:AudioContext,music:AudioNode,fx:AudioNode){
    this.ctx=ctx;
    this.music=ctx.createGain();this.music.connect(music);
    this.effects=ctx.createGain();this.effects.connect(fx);
  }
  update(state:HuntState,stage:number,cycle:number){
    const ctx=this.ctx,now=ctx.currentTime;
    const change=this.state!==state;
    if(state==='paused'){
      if(change){
        this.music.gain.setTargetAtTime(0,now,.022);
        this.effects.gain.setTargetAtTime(0,now,.022);
      }
      this.state=state;
      return;
    }
    const resuming=this.state==='paused';
    if(change){
      this.effects.gain.setTargetAtTime(1,now,.035);
      this.music.gain.setTargetAtTime(state==='lost'||state==='won'?0:1,now,.11);
      this.next=now+.025;
      if(!resuming)this.index=0;
    }
    if(!this.stage){
      voice(ctx,this.effects,'roar',now+.01,.96);
      this.duckUntil=now+2.18;
    }else if(stage>this.stage){
      voice(ctx,this.effects,'roar',now+.01,.69,stage===2?1.13:.81,.52,1.82);
      this.duckUntil=now+1.05;
    }
    this.stage=stage;
    this.state=state;
    if(state==='lost'||state==='won'){
      if(change&&!resuming)voice(ctx,this.effects,'roar',now+.01,state==='lost'?.74:.5,state==='lost'?.89:.62,state==='lost'?.52:1.24,1.6);
      return;
    }
    if(this.next<now-.06)this.next=now+.01;
    while(this.next<now+.22){
      const at=Math.max(now+.003,this.next);
      if(state==='waiting'){
        if(this.index%4===0)voice(ctx,this.music,'horn',at,.135,this.index%8===0?.98:1.06);
        if(this.index%2===0)voice(ctx,this.music,'drum',at,.28,.78);
        else voice(ctx,this.music,'tom',at,.112,.64);
        this.next+=this.index%2===0?.29:1.03;
      }else{
        const level=at<this.duckUntil?.44:1;
        scoreStep(stage,this.index,(key,gain,rate,pan)=>voice(ctx,this.music,key,at,gain*level,rate,0,10,pan));
        this.next+=cycle/40;
      }
      this.index++;
    }
  }
  stop(){
    const now=this.ctx.currentTime;
    for(const bus of [this.music,this.effects]){
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0,now,.043);
      window.setTimeout(()=>bus.disconnect(),350);
    }
  }
}
