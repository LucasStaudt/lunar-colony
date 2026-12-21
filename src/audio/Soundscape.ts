export type Terrain='moon'|'vesper'|'nivea'|'vault'|'quiet';
export interface SoundFrame {
  terrain:Terrain;
  jet?:boolean;
  speed?:number;
  airborne?:boolean;
  industry?:number;
}

// Continuous layers share one noise buffer. Parameters glide between targets,
// and the graph sleeps when no layer needs it.
export class Soundscape {
  private readonly ctx:AudioContext;
  private readonly bus:GainNode;
  private readonly targets=new Map<AudioParam,number>();
  private readonly wind:BiquadFilterNode;
  private readonly breeze:GainNode;
  private readonly turbine:OscillatorNode;
  private readonly drive:GainNode;
  private readonly gravel:GainNode;
  private readonly exhaust:GainNode;
  private readonly whine:OscillatorNode;
  private readonly plant:GainNode;
  private readonly sources:AudioScheduledSourceNode[]=[];
  private next=0;
  constructor(ctx:AudioContext,out:AudioNode,noise:AudioBuffer){
    this.ctx=ctx;
    this.bus=ctx.createGain();
    this.bus.connect(out);
    const layer=()=>{
      const g=ctx.createGain();
      g.gain.value=0;
      g.connect(this.bus);
      return g;
    };
    const oscillator=(g:GainNode,hz:number,level:number,type:OscillatorType='sine')=>{
      const o=ctx.createOscillator(),volume=ctx.createGain();
      o.type=type;o.frequency.value=hz;
      volume.gain.value=level;
      o.connect(volume).connect(g);
      o.start();this.sources.push(o);
      return o;
    };
    const air=(g:GainNode,hz:number,q:number)=>{
      const src=ctx.createBufferSource(),f=ctx.createBiquadFilter();
      src.buffer=noise;src.loop=true;
      f.type='bandpass';f.frequency.value=hz;f.Q.value=q;
      src.connect(f).connect(g);
      src.start(0,Math.random());this.sources.push(src);
      return f;
    };
    this.breeze=layer();
    this.wind=air(this.breeze,400,1.1);
    this.drive=layer();
    this.turbine=oscillator(this.drive,62,.65,'triangle');
    this.gravel=layer();
    air(this.gravel,455,.72);
    this.exhaust=layer();
    air(this.exhaust,1300,.54);
    air(this.exhaust,285,1.1);
    this.whine=oscillator(this.exhaust,237,.16);
    this.plant=layer();
    oscillator(this.plant,98,.65);
    oscillator(this.plant,99.3,.34);
    air(this.plant,740,1.5);
  }
  private glide(param:AudioParam,value:number,tau:number){
    if(this.targets.get(param)===value)return;
    this.targets.set(param,value);
    param.setTargetAtTime(value,this.ctx.currentTime,tau);
  }
  update(frame:SoundFrame){
    const now=this.ctx.currentTime;
    this.glide(this.exhaust.gain,frame.jet?.116:0,.045);
    if(now<this.next&&frame.terrain!=='quiet')return;
    this.next=now+.048;
    const speed=frame.speed===undefined?0:Math.min(1,Math.abs(frame.speed)/33);
    const gust=.66+.22*Math.sin(.64*now)+.12*Math.sin(1.4*now);
    const ice=frame.terrain==='nivea',sand=frame.terrain==='vesper';
    this.glide(this.breeze.gain,(ice?.066:sand?.084:frame.terrain==='vault'?.028:0)*gust,.38);
    this.glide(this.wind.frequency,(ice?1230:sand?340:650)*(.58+gust),.42);
    this.glide(this.plant.gain,(frame.industry??0)*.026,.31);
    this.glide(this.drive.gain,frame.speed===undefined?0:.022+.042*speed,.098);
    this.glide(this.turbine.frequency,55+speed*127+(frame.airborne?17:0),.105);
    this.glide(this.gravel.gain,frame.airborne?0:.119*speed,.07);
    if(frame.jet)this.glide(this.whine.frequency,247+gust*37,.16);
  }
  stop(){
    const now=this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0,now,.04);
    for(const s of this.sources)s.stop(now+.28);
    setTimeout(()=>this.bus.disconnect(),400);
  }
}
