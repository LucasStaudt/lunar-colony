import type { StringKey } from '../ui/strings.ts';
import { type Instrument, strike } from './instruments.ts';
import type { VoiceBox } from './VoiceBox.ts';

/** [second, line, cut at]. Houston's last word is cut by the impact itself. */
const lines: readonly (readonly [at: number, key: StringKey, end: number])[] = [
  [.65,'labOne',4.05],[4.05,'labTwo',5.8],[6.62,'labThree',8.27],
  [8.27,'labFour',11.25],[11.25,'labReply',13.4],
  [14.05,'introLine2',17.18],[17.18,'introLine3',19.22],
  [19.22,'introAlarm',21.3],[21.3,'introBreak',23.6],
  [37.38,'introCall',41.2],[41.48,'introWitness',44.38],
];

type Note = [at:number,kind:Instrument,midi:number,duration:number,level:number,pan?:number];
/**
 * Four movements: the lab (curiosity), the fall (a ticking clock that speeds
 * up), waking up (almost nothing), and the Earth. The score stops dead at
 * 44.38 s, with the impact: three seconds of silence, then the title.
 */
function compose(): Note[] {
  const notes: Note[] = [];
  const chord=(at:number,length:number,keys:number[],kind:Instrument='pad',level=.05)=>
    keys.forEach((key,i)=>notes.push([at+i*.055,kind,key,length-i*.055,level,(i/(keys.length-1)-.5)*.7]));
  // The observatory. Houston's three notes, then the answer that should not exist.
  chord(0,5.4,[38,45,53,64]);
  chord(5.7,5.2,[34,41,50,57]);
  for(const [at,space] of [[.15,.63],[11.4,.42]] as const)
    [74,81,76].forEach((key,i)=>notes.push([at+i*space,'bell',key,2,.062],[at+i*space+.34,'felt',key-12,1.6,.04]));
  chord(8.3,2.8,[46,53,58,62],'strings',.045);
  notes.push([8.3,'boom',29,2,.2]);
  chord(11.25,2,[41,48,57,64],'strings',.05);
  notes.push([12.35,'rise',45,1.2,.055]);
  // The fall.
  let beat=0;
  for(let t=13.65;t<25.9;t+=Math.max(.17,.5-.03*(t-13.65))){
    const bass=t<17?41:t<21.6?33:32;
    if(beat%2===0)notes.push([t,'bass',bass,.26,.17]);
    notes.push([t,'pulse',bass+[24,31,36,38][beat%4]!,.2,.05+.004*(t-13.65),beat%2?.32:-.32]);
    beat++;
  }
  chord(13.65,3.3,[41,53,60,65],'strings',.034);
  chord(16.9,2.4,[45,52,57,64],'strings',.045);
  notes.push([18.25,'boom',28,2,.3]);
  chord(19.2,2.1,[44,51,56,62],'strings',.055);
  chord(21.3,2.6,[44,50,56,63],'strings',.066);
  notes.push([21.3,'boom',27,2,.32],[23.7,'rise',44,2.35,.1]);
  // Alive. One low breath of strings and a few notes that do not dare yet.
  chord(30.6,6.4,[38,45,57],'strings',.024);
  for(const [at,key] of [[31.6,69],[33.4,65],[35.1,64]] as const)notes.push([at,'felt',key,2,.07]);
  chord(37.3,6.9,[34,46,53,58,65],'strings',.036);
  notes.push([41.4,'rise',46,2.92,.075]);
  // Silence. Then the three notes again, slower, in a minor key.
  chord(47.55,5,[38,45,53,60,64],'strings',.045);
  notes.push([47.55,'bass',26,4.6,.17]);
  [74,81,76].forEach((key,i)=>notes.push([47.7+i*1.13,'felt',key,2.4,.11],[47.7+i*1.13+.02,'bell',key,2.4,.03]));
  return notes.sort((a,b)=>a[0]-b[0]);
}
const score = compose();

export class OpeningScore {
  private readonly ctx: AudioContext;
  private readonly music: GainNode;
  private readonly voices: VoiceBox;
  private note = 0;
  private line = 0;

  constructor(ctx: AudioContext, music: AudioNode, voices: VoiceBox) {
    this.ctx=ctx;
    this.voices=voices;
    this.music=ctx.createGain();
    this.music.connect(music);
  }

  update(t:number): void {
    const now=this.ctx.currentTime;
    while(this.note<score.length && score[this.note]![0]<=t+.09){
      const [at,kind,key,duration,level,pan]=score[this.note++]!;
      if(at<t-.15) continue;
      strike(this.ctx,this.music,kind,key,now+Math.max(0,at-t),duration,level,pan);
    }
    while(this.line<lines.length && lines[this.line]![0]<=t){
      const [,key,end]=lines[this.line++]!;
      if(end-t>.15)this.voices.line(key,0,end-t);
    }
  }

  stop(): void {
    this.voices.stop();
    this.music.gain.setTargetAtTime(0,this.ctx.currentTime,.2);
    setTimeout(()=>this.music.disconnect(),1400);
  }
}
