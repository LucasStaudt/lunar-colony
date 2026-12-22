/** Small shared orchestra for the score and the cutscenes. Everything is synthesised. */
export type Instrument = 'pad' | 'strings' | 'felt' | 'bell' | 'bass' | 'pulse' | 'boom' | 'rise' | 'choir';

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** A decaying stereo tail. `dark` is the brightness left at the end (Hz). */
export function reverbImpulse(ctx: BaseAudioContext, seconds: number, dark: number, predelay = 0.012): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(seconds * rate);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0;
    let energy = 0;
    // Fixed seed: the room is the same room every time.
    let seed = 9176 + ch * 4099;
    for (let i = Math.floor(predelay * rate); i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      const u = i / length;
      const cutoff = dark + (7200 - dark) * (1 - u) ** 3;
      low += (1 - Math.exp((-2 * Math.PI * cutoff) / rate)) * (seed / 1073741823.5 - 1 - low);
      const v = low * (1 - u) ** 2 * Math.exp(-4.2 * u);
      data[i] = v;
      energy += v * v;
    }
    const scale = 1 / Math.sqrt(energy || 1);
    for (let i = 0; i < length; i++) data[i]! *= scale;
  }
  return buffer;
}

/** Plays one note. `level` is the peak; every node stops by itself. */
export function strike(ctx: BaseAudioContext, out: AudioNode, kind: Instrument, midi: number, at: number, length: number, level: number, pan = 0): void {
  const f = hz(midi);
  const amp = ctx.createGain();
  const g = amp.gain;
  let tail: AudioNode = amp;
  if (pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    amp.connect(p);
    tail = p;
  }
  tail.connect(out);
  const osc = (type: OscillatorType, freq: number, share: number, into: AudioNode, stop: number, detune = 0): OscillatorNode => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    const v = ctx.createGain();
    v.gain.value = share;
    o.connect(v).connect(into);
    o.start(at);
    o.stop(stop);
    return o;
  };
  const filter = (type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode => {
    const n = ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = freq;
    n.Q.value = q;
    n.connect(amp);
    return n;
  };
  const swell = (attack: number, release: number): number => {
    const hold = Math.max(attack, length);
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(level, at + attack);
    g.setValueAtTime(level, at + hold);
    g.setTargetAtTime(0, at + hold, release / 4);
    return at + hold + release;
  };
  const decay = (seconds: number): number => {
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(level, at + 0.006);
    g.exponentialRampToValueAtTime(level * 0.0008, at + seconds);
    return at + seconds + 0.02;
  };
  switch (kind) {
    case 'pad': {
      const end = swell(Math.min(1.4, length * 0.4), 1.8);
      const low = filter('lowpass', Math.min(1500, f * 4));
      for (const d of [-7, 5]) osc('triangle', f, 0.42, low, end, d);
      osc('sine', f / 2, 0.3, low, end);
      break;
    }
    case 'strings':
    case 'choir': {
      const end = swell(Math.min(0.9, length * 0.3), 1.1);
      const low = filter('lowpass', kind === 'choir' ? 1100 : Math.min(2600, f * 5));
      low.frequency.setValueAtTime(low.frequency.value * 0.6, at);
      low.frequency.linearRampToValueAtTime(low.frequency.value * 1.6, at + Math.max(0.4, length * 0.6));
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 5.1;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(6, at + 0.9);
      vibrato.connect(depth);
      vibrato.start(at);
      vibrato.stop(end);
      for (const d of [-11, -3, 4, 10]) {
        const o = osc(kind === 'choir' ? 'triangle' : 'sawtooth', f, 0.2, low, end, d);
        depth.connect(o.detune);
      }
      break;
    }
    case 'felt': {
      // Soft hammer on a string: upper partials die first.
      const end = decay(Math.max(1.1, 3.4 - (midi - 50) * 0.04));
      const low = filter('lowpass', Math.min(5200, f * 7));
      low.frequency.setValueAtTime(Math.min(5200, f * 7), at);
      low.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.6), at + 0.7);
      osc('sine', f, 0.62, low, end);
      osc('triangle', f, 0.24, low, end, 3);
      osc('sine', f * 2.003, 0.17, low, at + 1.1);
      osc('sine', f * 3.01, 0.07, low, at + 0.5);
      osc('sine', f * 5.9, 0.03, low, at + 0.09);
      break;
    }
    case 'bell': {
      const end = decay(3.4);
      osc('sine', f, 0.6, amp, end);
      osc('sine', f * 2.01, 0.2, amp, at + 1.9);
      osc('sine', f * 2.76, 0.09, amp, at + 0.8);
      break;
    }
    case 'bass': {
      const end = swell(0.05, 0.5);
      const low = filter('lowpass', 420);
      osc('sine', f, 0.7, low, end);
      osc('triangle', f * 2, 0.2, low, end);
      break;
    }
    case 'pulse': {
      const end = decay(Math.max(0.16, length));
      const low = filter('lowpass', 900, 2);
      osc('sawtooth', f, 0.35, low, end);
      osc('sine', f, 0.5, low, end);
      break;
    }
    case 'boom': {
      const end = decay(2.6);
      const o = osc('sine', f * 2.2, 1, amp, end);
      o.frequency.setValueAtTime(f * 2.2, at);
      o.frequency.exponentialRampToValueAtTime(f, at + 0.16);
      break;
    }
    case 'rise': {
      g.setValueAtTime(0.0001, at);
      g.exponentialRampToValueAtTime(level, at + length);
      g.linearRampToValueAtTime(0, at + length + 0.05);
      const band = filter('bandpass', f, 1.2);
      band.frequency.setValueAtTime(f, at);
      band.frequency.exponentialRampToValueAtTime(f * 4, at + length);
      for (const d of [-14, 0, 13]) osc('sawtooth', f, 0.33, band, at + length + 0.06, d).frequency.exponentialRampToValueAtTime(f * 2, at + length);
      break;
    }
  }
}
