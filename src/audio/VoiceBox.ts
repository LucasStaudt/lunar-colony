import { currentLocale, source, type StringKey, t } from '../ui/strings.ts';
import manifest from './voices/manifest.json';
import { type Medium, murmur, type Speaker, speakerOf, timbres } from './speech.ts';

const urls = import.meta.glob<string>('./voices/*.mp3', { eager: true, query: '?url', import: 'default' });

interface Clip {
  who: string;
  medium: string;
  seconds: number;
  /** The Portuguese line when it was recorded. If the text changes, the clip is retired. */
  text: string;
}
const clips = manifest as Record<string, Clip>;

/** Lines whose recording still says what the screen says. */
const current = Object.keys(clips).filter((k) => source(k as StringKey) === clips[k]!.text) as StringKey[];
const opening: readonly string[] = ['labOne', 'labTwo', 'labThree', 'labFour', 'labReply', 'introLine2', 'introLine3', 'introAlarm', 'introBreak', 'introCall', 'introWitness'];

interface Playing {
  readonly key?: string;
  readonly out: GainNode;
  readonly nodes: AudioScheduledSourceNode[];
}

/**
 * Character voices: a recorded line when there is one, a murmur in the
 * person's own pitch when there is not. Each voice goes through what carries
 * it (helmet, radio, old tape, the Nári root). One voice at a time.
 */
export class VoiceBox {
  private readonly ctx: AudioContext;
  private readonly out: AudioNode;
  private readonly room: AudioNode;
  private readonly noise: AudioBuffer;
  private readonly onTalk: (talking: boolean) => void;
  private readonly buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  private playing?: Playing;
  private turn = 0;

  constructor(ctx: AudioContext, out: AudioNode, room: AudioNode, noise: AudioBuffer, onTalk: (talking: boolean) => void) {
    this.ctx = ctx;
    this.out = out;
    this.room = room;
    this.noise = noise;
    this.onTalk = onTalk;
    if (currentLocale !== 'pt-BR') return;
    for (const key of opening) void this.load(key);
    // The rest arrives a little at a time, so it never competes with loading the world.
    const rest = current.filter((k) => !opening.includes(k));
    const next = (): void => {
      const key = rest.shift();
      if (key && ctx.state !== 'closed') void this.load(key).then(() => window.setTimeout(next, 250));
    };
    window.setTimeout(next, 6000);
  }

  /** The recorded line shown on this card, if any. */
  static find(body: string): StringKey | undefined {
    return currentLocale === 'pt-BR' ? current.find((k) => t(k) === body) : undefined;
  }

  static seconds(body: string): number {
    const key = VoiceBox.find(body);
    return key ? clips[key]!.seconds : 0;
  }

  /** A card or a scene line. Header names the speaker when there is no recording. */
  say(header: string, body: string, delay = 0): void {
    const key = VoiceBox.find(body);
    if (key) this.play(key, delay);
    else {
      const who = speakerOf(header, body);
      if (who) this.murmur(body, who, delay);
    }
  }

  line(key: StringKey, delay = 0, cutAfter?: number): void {
    if (currentLocale === 'pt-BR' && current.includes(key)) this.play(key, delay, cutAfter);
    else {
      const clip = clips[key];
      if (clip) this.murmur(t(key), clip.who as Speaker, delay, clip.medium as Medium, cutAfter);
    }
  }

  stop(): void {
    this.turn++;
    const old = this.playing;
    this.playing = undefined;
    if (!old) return;
    const now = this.ctx.currentTime;
    old.out.gain.cancelScheduledValues(now);
    old.out.gain.setTargetAtTime(0, now, 0.012);
    for (const n of old.nodes) {
      n.onended = null;
      n.stop(now + 0.08);
    }
    window.setTimeout(() => old.out.disconnect(), 1500);
    this.onTalk(false);
  }

  private load(key: string): Promise<AudioBuffer | undefined> {
    let found = this.buffers.get(key);
    if (!found) {
      const url = urls[`./voices/${key}.mp3`];
      found = url
        ? fetch(url).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).catch(() => {
            this.buffers.delete(key);
            return undefined;
          })
        : Promise.resolve(undefined);
      this.buffers.set(key, found);
    }
    return found;
  }

  private play(key: string, delay: number, cutAfter?: number): void {
    this.stop();
    const turn = this.turn;
    const asked = this.ctx.currentTime;
    void this.load(key).then((buffer) => {
      // Too late (slow network) or something else is talking: leave it as text.
      if (!buffer || turn !== this.turn || this.ctx.currentTime - asked > 1.5) return;
      const at = Math.max(this.ctx.currentTime + 0.02, asked + delay);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const length = Math.min(buffer.duration, cutAfter ?? Infinity);
      const { gain, nodes } = this.carry(src, clips[key]!.medium as Medium, at, length);
      src.start(at);
      src.stop(at + length);
      this.begin({ key, out: gain, nodes: [src, ...nodes] }, src);
    });
  }

  private begin(p: Playing, last: AudioScheduledSourceNode): void {
    this.playing = p;
    this.onTalk(true);
    last.onended = () => {
      if (this.playing !== p) return;
      this.playing = undefined;
      this.onTalk(false);
      window.setTimeout(() => p.out.disconnect(), 2500);
    };
  }

  /** Puts a voice through what carries it. Returns its gain and the extra noises around it. */
  private carry(src: AudioNode, medium: Medium, at: number, length: number): { gain: GainNode; nodes: AudioScheduledSourceNode[] } {
    const { ctx } = this;
    const gain = ctx.createGain();
    gain.connect(this.out);
    const nodes: AudioScheduledSourceNode[] = [];
    const biquad = (type: BiquadFilterType, freq: number, q = 0.7, db = 0): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      f.gain.value = db;
      return f;
    };
    const send = (level: number): void => {
      const s = ctx.createGain();
      s.gain.value = level;
      gain.connect(s).connect(this.room);
    };
    const hiss = (level: number, freq: number, from: number, to: number): void => {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      const f = biquad('bandpass', freq, 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, from);
      g.gain.linearRampToValueAtTime(level, from + 0.02);
      g.gain.setValueAtTime(level, Math.max(from + 0.03, to - 0.03));
      g.gain.linearRampToValueAtTime(0, to);
      n.connect(f).connect(g).connect(gain);
      n.start(from, Math.random());
      n.stop(to + 0.01);
      nodes.push(n);
    };
    const chain = (...list: AudioNode[]): void => {
      let node = src;
      for (const next of [...list, gain]) node = node.connect(next);
    };
    switch (medium) {
      case 'room':
        chain(biquad('highpass', 90), biquad('highshelf', 5000, 0.7, 1.5));
        send(0.16);
        break;
      case 'helmet':
        // Face to face: suit to suit, close and warm.
        chain(biquad('highpass', 150), biquad('peaking', 1100, 0.9, 2.5), biquad('lowpass', 6200));
        send(0.05);
        break;
      case 'radio': {
        const drive = ctx.createWaveShaper();
        drive.curve = saturation;
        gain.gain.value = 0.86;
        chain(biquad('highpass', 320), biquad('peaking', 1700, 0.8, 5), drive, biquad('lowpass', 3500));
        hiss(0.012, 2600, at - 0.02, at + length + 0.12);
        hiss(0.07, 2100, at + length, at + length + 0.09);
        break;
      }
      case 'tape': {
        const drive = ctx.createWaveShaper();
        drive.curve = saturation;
        gain.gain.value = 0.86;
        chain(biquad('highpass', 210), biquad('peaking', 900, 0.8, 3), drive, biquad('lowpass', 2900));
        hiss(0.02, 3400, at - 0.02, at + length + 0.35);
        if (src instanceof AudioBufferSourceNode) {
          // An old recorder never turns at a perfectly even speed.
          const wow = ctx.createOscillator();
          wow.frequency.value = 0.9;
          const depth = ctx.createGain();
          depth.gain.value = 0.006;
          wow.connect(depth).connect(src.playbackRate);
          wow.start(at);
          wow.stop(at + length + 0.2);
          nodes.push(wow);
        }
        send(0.08);
        break;
      }
      case 'nari': {
        // The voice travels through the root: a second, slower voice follows it.
        chain(biquad('highpass', 110), biquad('peaking', 480, 0.8, 2));
        for (const [time, level] of [[0.031, 0.4], [0.067, 0.3]] as const) {
          const d = ctx.createDelay(0.2);
          d.delayTime.value = time;
          const sway = ctx.createOscillator();
          sway.frequency.value = 0.7 + time * 9;
          const depth = ctx.createGain();
          depth.gain.value = 0.0022;
          sway.connect(depth).connect(d.delayTime);
          sway.start(at);
          sway.stop(at + length + 0.3);
          nodes.push(sway);
          const g = ctx.createGain();
          g.gain.value = level;
          src.connect(d).connect(g).connect(gain);
        }
        gain.gain.value = 0.8;
        send(0.42);
        break;
      }
    }
    return { gain, nodes };
  }

  private murmur(text: string, who: Speaker, delay: number, medium: Medium = who === 'guardian' || who === 'iri' ? 'nari' : 'helmet', limit?: number): void {
    this.stop();
    const syllables = murmur(text, who, limit);
    const last = syllables[syllables.length - 1];
    if (!last) return;
    const { ctx } = this;
    const { pitch, formant } = timbres[who];
    const at = ctx.currentTime + 0.02 + delay;
    const length = last.at + last.length + 0.05;
    const mouth = ctx.createGain();
    mouth.gain.value = 0;
    const throat = ctx.createOscillator();
    throat.type = 'sawtooth';
    const chest = ctx.createGain();
    chest.gain.value = 0.16;
    const first = ctx.createBiquadFilter();
    const second = ctx.createBiquadFilter();
    first.type = second.type = 'bandpass';
    first.Q.value = 5;
    second.Q.value = 9;
    const upper = ctx.createGain();
    upper.gain.value = 0.6;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 420;
    throat.connect(first).connect(mouth);
    throat.connect(second).connect(upper).connect(mouth);
    throat.connect(soft).connect(chest).connect(mouth);
    for (const s of syllables) {
      const a = at + s.at;
      throat.frequency.setTargetAtTime(pitch * s.bend, a, 0.02);
      first.frequency.setTargetAtTime(s.f1 * formant, a, 0.018);
      second.frequency.setTargetAtTime(s.f2 * formant, a, 0.018);
      mouth.gain.setTargetAtTime(0.85 * s.loud, a, 0.012);
      mouth.gain.setTargetAtTime(0, a + s.length * 0.62, 0.02);
    }
    const { gain, nodes } = this.carry(mouth, medium, at, length);
    throat.start(at);
    throat.stop(at + length + 0.05);
    this.begin({ out: gain, nodes: [throat, ...nodes] }, throat);
  }
}

const saturation = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.2) / Math.tanh(2.2) * 0.8);
