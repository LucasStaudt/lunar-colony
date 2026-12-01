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
  private chordIndex = 0;
  private nextChordAt = 0;
  private nextPhraseAt = 0;
  private mood: Mood = 'day';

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

  /** Per frame. `daylight` 0..1 from the day cycle. */
  update(daylight: number): void {
    const now = this.ctx.currentTime;
    this.mood = moodFor(daylight);
    // Brighter pad by day, muffled at night.
    this.padFilter.frequency.setTargetAtTime(500 + daylight * 700, now, 3);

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

    if (now + LOOKAHEAD >= this.nextPhraseAt) {
      const notes = phrase(this.mood, Math.random);
      notes.forEach((midi, i) => this.glass(midi, this.nextPhraseAt + i * musicConfig.noteStep));
      this.nextPhraseAt += notes.length * musicConfig.noteStep + phraseDelay(this.mood, Math.random);
    }
    // After a long pause (tab in the background) do not try to catch up.
    if (this.nextPhraseAt < now) this.nextPhraseAt = now + 1;
    if (this.nextChordAt < now) this.nextChordAt = now + 1;
  }

  /** One soft, bell-like note: a sine and its octave, quick attack, long fade. */
  private glass(midi: number, at: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(this.mood === 'night' ? 0.035 : 0.045, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 3);
    g.connect(this.melodyBus);
    for (const [mult, level] of [
      [1, 1],
      [2, 0.25],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = noteHz(midi) * mult;
      const lv = ctx.createGain();
      lv.gain.value = level;
      o.connect(lv).connect(g);
      o.start(at);
      o.stop(at + 3.1);
    }
  }
}
