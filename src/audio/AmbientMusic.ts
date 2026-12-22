import type {Terrain} from './Soundscape.ts';
import { strike } from './instruments.ts';
import { chordAt, type Mood, moodFor, musicConfig, noteHz, phrase, phraseDelay } from './composition.ts';

/** How far ahead (s) notes are scheduled, so a slow frame never cuts them. */
const LOOKAHEAD = 0.25;
/** Seconds for the pad to glide into the next chord. */
const GLIDE = 2.2;

interface Voice {
  readonly a: OscillatorNode;
  readonly b: OscillatorNode;
}

/**
 * The ambient score, synthesised live (no recorded music): a slow pad of
 * four voices that drifts through the chords in composition.ts, and sparse
 * glassy notes with a long echo on top. Day is brighter; at night the chords
 * turn minor, the pad darkens and the notes thin out. Changes happen at the
 * next chord, never mid-note.
 */
export class AmbientMusic {
  private readonly ctx: AudioContext;
  private readonly voices: Voice[] = [];
  private readonly padFilter: BiquadFilterNode;
  private readonly padGain: GainNode;
  private readonly melodyBus: GainNode;
  private terrain:Terrain='moon';
  private filterAt=0;
  private chordIndex = 0;
  private nextChordAt = 0;
  private nextPhraseAt = 0;
  private mood: Mood = 'day';
  /** At Collins: a warm tune that only plays there. */
  private home = false;
  private tense = false;
  private nextPulse = 0;
  private tune = 0;

  constructor(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx;
    const now = ctx.currentTime;

    // Pad: 4 voices × 2 slightly detuned triangles → a soft low-pass that breathes.
    this.padGain = ctx.createGain();
    this.padGain.gain.setValueAtTime(0.0001, now);
    this.padGain.gain.exponentialRampToValueAtTime(0.11, now + 8); // slow fade-in
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 900;
    this.padFilter.Q.value = 0.4;
    this.padFilter.connect(this.padGain).connect(out);
    const breath = ctx.createOscillator();
    breath.frequency.value = 0.05; // one swell every ~20 s
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 250;
    breath.connect(breathDepth).connect(this.padFilter.frequency);
    breath.start(now);

    const first = chordAt(this.mood, 0);
    for (const midi of first) {
      const mix = ctx.createGain();
      mix.gain.value = 0.25;
      mix.connect(this.padFilter);
      const make = (detune: number): OscillatorNode => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = noteHz(midi);
        o.detune.value = detune;
        o.connect(mix);
        o.start(now);
        return o;
      };
      this.voices.push({ a: make(-6), b: make(7) });
    }
    this.nextChordAt = now + musicConfig.chordSeconds;

    // Melody: its own long, dark echo (a big empty crater).
    this.melodyBus = ctx.createGain();
    this.melodyBus.gain.value = 1;
    this.melodyBus.connect(out);
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.48;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.42;
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 1500;
    const send = ctx.createGain();
    send.gain.value = 0.55;
    this.melodyBus.connect(send).connect(delay).connect(dark).connect(feedback).connect(delay);
    dark.connect(out);
    this.nextPhraseAt = now + 4;
  }

  /** Near the base lights / short of air. */
  place(home: boolean, tense: boolean): void {
    if (home !== this.home) {
      this.home = home;
      // Come home and the tune answers at once; walk away and the open space returns.
      this.nextPhraseAt = this.ctx.currentTime + (home ? 0.8 : 3);
      this.tune = 0;
    }
    if (tense !== this.tense) {
      this.tense = tense;
      this.nextPulse = this.ctx.currentTime + 0.3;
      this.filterAt = 0;
    }
  }

  /** Per frame. `daylight` 0..1 from the day cycle. */
  update(daylight: number,terrain:Terrain='moon'): void {
    const now = this.ctx.currentTime;
    if(terrain!==this.terrain){
      this.terrain=terrain;
      this.chordIndex=-1;
      this.nextChordAt=now+.09;
      this.nextPhraseAt=now+1.4;
    }
    if(terrain!=='moon')daylight=terrain==='vesper'?.78:.18;
    this.mood = moodFor(daylight);
    if(this.nextPhraseAt<now-.2)this.nextPhraseAt=now+1.2;
    if(this.nextChordAt<now-.2)this.nextChordAt=now+.1;
    // Brighter pad by day, muffled at night.
    if(now>=this.filterAt){
      this.padFilter.frequency.setTargetAtTime((500+daylight*700+(this.home?260:0))*(this.tense?.45:1),now,this.tense?.8:3);
      this.filterAt=now+.35;
    }

    if (now + LOOKAHEAD >= this.nextChordAt) {
      this.chordIndex++;
      const chord = chordAt(this.mood, this.chordIndex);
      const at = this.nextChordAt;
      this.voices.forEach((v, i) => {
        const hz = noteHz(chord[i]!);
        v.a.frequency.setTargetAtTime(hz, at, GLIDE / 3);
        v.b.frequency.setTargetAtTime(hz, at, GLIDE / 3);
      });
      this.nextChordAt += musicConfig.chordSeconds;
    }

    if (this.tense && now + LOOKAHEAD >= this.nextPulse) {
      const at = Math.max(now, this.nextPulse);
      strike(this.ctx, this.melodyBus, 'bass', 26, at, 0.3, 0.13);
      strike(this.ctx, this.melodyBus, 'pulse', 38, at + 0.45, 0.2, 0.035);
      this.nextPulse = at + 1.5;
    }
    if (now + LOOKAHEAD >= this.nextPhraseAt && terrain === 'moon' && this.home && !this.tense) {
      this.nextPhraseAt += this.homePhrase(this.nextPhraseAt);
    } else if (now + LOOKAHEAD >= this.nextPhraseAt) {
      // The same fourth resolves upward in the desert and falls back on the ice.
      const answer=this.chordIndex%2===1;
      const notes=terrain==='vesper'?(answer?[69,66,64]:[62,69,71,66]):
        terrain==='nivea'?(answer?[81,77,74]:[74,81,84,79]):
        terrain==='vault'?[50,57,64]:phrase(this.mood, Math.random);
      notes.forEach((midi, i) => this.glass(midi, this.nextPhraseAt + (terrain==='moon'?i*musicConfig.noteStep:([0,.45,1.34,2.12][i]??0))));
      this.nextPhraseAt += terrain==='moon'?notes.length*musicConfig.noteStep+phraseDelay(this.mood, Math.random):musicConfig.chordSeconds;
    }
    // After a long pause (tab in the background) do not try to catch up.
    if (this.nextPhraseAt < now) this.nextPhraseAt = now + 1;
    if (this.nextChordAt < now) this.nextChordAt = now + 1;
  }

  /**
   * Collins: four short phrases on felt piano, each opening with Anne's call
   * (two short, one long). At night the same tune, slower and lower.
   */
  private homePhrase(at: number): number {
    const night = this.mood === 'night';
    const phrases = night
      ? [[62, 65, 69], [62, 64, 67], [62, 69, 65], [60, 64, 62]]
      : [[69, 74, 78], [69, 76, 73], [71, 78, 74], [69, 73, 74]];
    const [knock, high, rest] = phrases[this.tune % 4]!;
    const slow = night ? 1.35 : 1;
    const level = night ? 0.075 : 0.095;
    const play = (midi: number, delay: number, k = 1): void => strike(this.ctx, this.melodyBus, 'felt', midi, at + delay * slow, 1, level * k, (midi - 70) * 0.025);
    play(knock!, 0, 0.8);
    play(knock!, 0.28, 0.75);
    play(high!, 0.62);
    play(rest!, 1.75, 0.85);
    play(knock! - 12, 0.62, 0.6);
    play(rest! - 12, 1.75, 0.5);
    if (this.tune % 4 === 3) strike(this.ctx, this.melodyBus, 'strings', night ? 57 : 62, at + 1.8, 3.5, 0.022, -0.3);
    this.tune++;
    // Breathing room: a pair of phrases, then silence.
    return (this.tune % 2 ? 4.6 : 11 + Math.random() * 7) * slow;
  }

  /** One soft, bell-like note: a sine and its octave, quick attack, long fade. */
  private glass(midi: number, at: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(this.mood === 'night' ? 0.035 : 0.045, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 3);
    const pan=ctx.createStereoPanner();
    pan.pan.value=.29*Math.sin(at*.91);
    g.connect(pan).connect(this.melodyBus);
    for (const [mult, level] of [
      [1, 1],
      [2, 0.25],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = this.terrain==='vesper'?'triangle':'sine';
      o.frequency.value = noteHz(midi) * mult;
      const lv = ctx.createGain();
      lv.gain.value = level;
      o.connect(lv).connect(g);
      o.start(at);
      o.stop(at + 3.1);
    }
  }
}
