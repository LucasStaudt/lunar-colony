import { currentLocale } from '../ui/strings.ts';
import { dialogue } from './dialogue.ts';

const lines: [number,string,number][] = [
  [.65,'labOne',4.05],[4.05,'labTwo',5.8],[6.62,'labThree',8.27],
  [8.27,'labFour',11.25],[11.25,'labReply',13.22],
  [14.05,'introLine2',17.18],[17.18,'introLine3',19.22],
  [19.22,'introAlarm',21.3],[21.3,'introBreak',23.43],
  [37.38,'introCall',41.08],[41.48,'introWitness',44.38],
];

// Three notes from the observatory return in half time over the title.
type Note = [at:number,midi:number,duration:number,gain:number,attack:number];
function compose(): Note[] {
  const notes: Note[] = [];
  function chord(at:number, length:number, keys:number[]) {
    keys.forEach((key,i)=>notes.push([at+i*.055,key,length-i*.055,.045,.65]));
  }
  chord(0,6,[38,45,53,64]);
  chord(5.7,5.6,[34,41,50,57]);
  chord(11.25,5.8,[41,48,57,64]);
  chord(16.9,5,[33,40,52,58]);
  chord(21.6,4.45,[32,39,50,57]);
  chord(32.7,6.5,[38,45,52,65]);
  chord(38.9,5.4,[34,41,52,57]);
  chord(47.55,5.3,[38,45,53,60,64]);
  for (const [at,space] of [[.15,.63],[5.7,.86],[11.32,.55],[47.6,1.13]] as const){
    [74,81,76].forEach((key,i)=>{
      const t=at+i*space;
      notes.push([t,key,2.35,.067,.016],[t+.34,key-12,1.85,.029,.035]);
    });
  }
  let beat=0;
  for(let t=13.65;t<25.9;t+=.58-.027*(t-13.65)){
    const bass=t<17?41:t<21.6?33:32;
    notes.push([t,bass+(beat%2)*12,.31,.13,.023],
      [t,bass+[24,31,36,38][beat%4]!,.27,.042,.014]);
    beat++;
  }
  return notes.sort((a,b)=>a[0]-b[0]);
}
const score = compose();

export class OpeningScore {
  private readonly ctx: AudioContext;
  private readonly music: GainNode;
  private readonly speech: GainNode;
  private note = 0;
  private line = 0;

  constructor(ctx: AudioContext, music: AudioNode, effects: AudioNode) {
    this.ctx=ctx;
    this.music=ctx.createGain();
    this.music.connect(music);
    this.speech=ctx.createGain();
    this.speech.connect(effects);
  }

  update(t:number): void {
    const ctx=this.ctx, now=ctx.currentTime;
    while(this.note<score.length && score[this.note]![0]<=t+.09){
      const [at,key,duration,level,attack]=score[this.note++]!;
      if(at<t-.15) continue;
      const start=now+Math.max(0,at-t);
      const osc=ctx.createOscillator(), amp=ctx.createGain();
      osc.frequency.value=440*2**((key-69)/12);
      osc.type=attack>.5 || duration<.4?'triangle':'sine';
      amp.gain.setValueAtTime(0,start);
      amp.gain.linearRampToValueAtTime(level,start+attack);
      if(attack>.5) amp.gain.linearRampToValueAtTime(level*.8,start+duration*.68);
      amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(amp).connect(this.music);
      osc.start(start);
      osc.stop(start+duration);
    }
    while(this.line<lines.length && lines[this.line]![0]<=t){
      const [,key,end]=lines[this.line++]!;
      if(currentLocale!=='pt-BR'||end-t<.15) continue;
      const bytes=atob(dialogue[key]!);
      const buffer=ctx.createBuffer(1,bytes.length,24000);
      const pcm=buffer.getChannelData(0);
      for(let i=0;i<pcm.length;i++){
        const v=bytes.charCodeAt(i)-128;
        pcm[i]=Math.sign(v)*(256**(Math.abs(v)/127)-1)/255;
      }
      const voice=ctx.createBufferSource(), amp=ctx.createGain();
      voice.buffer=buffer;
      const anne=['introLine3','introAlarm','introBreak'].includes(key);
      const rate=anne ? 1.045 : key==='introCall' ? .94 : 1;
      voice.playbackRate.value=rate;
      if(anne) voice.playbackRate.linearRampToValueAtTime(key==='introAlarm'?1.12:1.075,now+buffer.duration);

      const radio=key.startsWith('intro');
      if(radio){
        const low=ctx.createBiquadFilter(), high=ctx.createBiquadFilter();
        low.type='lowpass'; low.frequency.value=3900;
        high.type='highpass'; high.frequency.value=230;
        voice.connect(high).connect(low).connect(amp);
      }else voice.connect(amp);
      const cutoff=now+Math.min(buffer.duration/rate,end-t);
      amp.gain.setValueAtTime(anne ? .89 : .73,cutoff-.015);
      amp.gain.linearRampToValueAtTime(0,cutoff);
      this.music.gain.cancelScheduledValues(now);
      this.music.gain.setTargetAtTime(.54,now,.055);
      this.music.gain.setTargetAtTime(1,cutoff,.38);
      amp.connect(this.speech);
      voice.start(now);
      voice.stop(cutoff);
    }
  }

  stop(): void {
    for(const bus of [this.music,this.speech]){
      bus.gain.cancelScheduledValues(this.ctx.currentTime);
      bus.gain.setTargetAtTime(0,this.ctx.currentTime,.009);
      setTimeout(()=>bus.disconnect(),100);
    }
  }
}
