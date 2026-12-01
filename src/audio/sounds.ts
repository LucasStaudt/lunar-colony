import type { SoundKit } from './AudioEngine.ts';

/**
 * The game's sounds, each one a small synthesis recipe (oscillators and
 * filtered noise with envelopes). Nothing is sampled or copied.
 *
 * Direction: there is no air on the Moon, so what you hear is what reaches
 * you through the suit: dull, low thumps through the boots, muffled blasts,
 * and the clean beeps of the helmet's own electronics.
 */
export type SoundCue =
  | 'step'
  | 'takeoff'
  | 'land'
  | 'pulse-jump'
  | 'push'
  | 'push-hit'
  | 'pickup'
  | 'warning'
  | 'radio'
  | 'discovery'
  | 'ui-open'
  | 'ui-close'
  | 'build'
  | 'built'
  | 'door'
  | 'sleep'
  | 'plant'
  | 'air-alarm'
  | 'air-refill'
  | 'blackout'
  | 'meteor-rumble'
  | 'meteor-incoming'
  | 'meteor-impact'
  | 'creature-chirp'
  | 'creature-hurt'
  | 'creature-defeat'
  | 'creature-capture'
  | 'emerge';

type Recipe = (kit: SoundKit, intensity: number) => void;

interface ToneSpec {
  type?: OscillatorType;
  freq: number;
  /** Glide to this frequency over the decay. */
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  /** Also feed the helmet echo. */
  echo?: number;
}

interface NoiseSpec {
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  echo?: number;
}

function envelope(kit: SoundKit, at: number, attack: number, decay: number, peak: number, echo = 0): GainNode {
  const g = kit.ctx.createGain();
  const t0 = kit.now + at;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  g.connect(kit.out);
  if (echo > 0) {
    const send = kit.ctx.createGain();
    send.gain.value = echo;
    g.connect(send).connect(kit.echo);
  }
  return g;
}

function tone(kit: SoundKit, s: ToneSpec): void {
  const at = s.at ?? 0;
  const attack = s.attack ?? 0.005;
  const osc = kit.ctx.createOscillator();
  osc.type = s.type ?? 'sine';
  const t0 = kit.now + at;
  osc.frequency.setValueAtTime(s.freq, t0);
  if (s.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, s.to), t0 + attack + s.decay);
  osc.connect(envelope(kit, at, attack, s.decay, s.gain, s.echo));
  osc.start(t0);
  osc.stop(t0 + attack + s.decay + 0.05);
}

function noise(kit: SoundKit, s: NoiseSpec): void {
  const at = s.at ?? 0;
  const attack = s.attack ?? 0.005;
  const src = kit.ctx.createBufferSource();
  src.buffer = kit.noise;
  // Start somewhere random in the buffer so repeats never sound identical.
  const offset = kit.random() * (kit.noise.duration - 1);
  const filter = kit.ctx.createBiquadFilter();
  filter.type = s.filter;
  filter.Q.value = s.q ?? 0.8;
  const t0 = kit.now + at;
  filter.frequency.setValueAtTime(s.freq, t0);
  if (s.to !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, s.to), t0 + attack + s.decay);
  src.connect(filter).connect(envelope(kit, at, attack, s.decay, s.gain, s.echo));
  src.start(t0, offset);
  src.stop(t0 + attack + s.decay + 0.05);
}

/** A little random spread around 1 (pitch variation). */
const vary = (kit: SoundKit, amount: number): number => 1 + (kit.random() - 0.5) * 2 * amount;

export const soundRecipes: Record<SoundCue, Recipe> = {
  // --- Body (heard through the boots)
  step: (kit) => {
    const v = vary(kit, 0.12);
    noise(kit, { filter: 'lowpass', freq: 380 * v, to: 140, decay: 0.09, gain: 0.16 });
    tone(kit, { freq: 72 * v, to: 50, decay: 0.08, gain: 0.12 });
  },
  takeoff: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 500, to: 1100, q: 1.2, attack: 0.02, decay: 0.16, gain: 0.08 });
    tone(kit, { freq: 85, to: 60, decay: 0.1, gain: 0.08 });
  },
  land: (kit, k) => {
    noise(kit, { filter: 'lowpass', freq: 300 + 300 * k, to: 90, decay: 0.18 + 0.15 * k, gain: 0.12 + 0.2 * k });
    tone(kit, { freq: 95, to: 38, decay: 0.2 + 0.15 * k, gain: 0.12 + 0.28 * k });
  },

  // --- Pulsador
  'pulse-jump': (kit) => {
    tone(kit, { freq: 150, to: 44, decay: 0.38, gain: 0.42 });
    noise(kit, { filter: 'bandpass', freq: 900, to: 180, q: 1.4, decay: 0.32, gain: 0.22 });
    tone(kit, { type: 'triangle', freq: 420, to: 640, decay: 0.12, gain: 0.04, echo: 0.3 });
  },
  push: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 1700, to: 260, q: 1.1, decay: 0.38, gain: 0.36 });
    tone(kit, { freq: 120, to: 46, decay: 0.32, gain: 0.34 });
    tone(kit, { type: 'square', freq: 58, to: 40, decay: 0.07, gain: 0.05 });
  },
  'push-hit': (kit) => {
    const v = vary(kit, 0.1);
    tone(kit, { type: 'triangle', freq: 190 * v, to: 115 * v, decay: 0.16, gain: 0.22 });
    noise(kit, { filter: 'lowpass', freq: 900, to: 200, decay: 0.12, gain: 0.16 });
  },

  // --- Helmet electronics and interface
  pickup: (kit) => {
    tone(kit, { type: 'triangle', freq: 660, decay: 0.12, gain: 0.09 });
    tone(kit, { type: 'triangle', freq: 990, at: 0.07, decay: 0.18, gain: 0.08 });
  },
  warning: (kit) => {
    tone(kit, { type: 'triangle', freq: 330, decay: 0.16, gain: 0.09 });
    tone(kit, { type: 'triangle', freq: 247, at: 0.14, decay: 0.22, gain: 0.09 });
  },
  radio: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 2600, q: 2.5, attack: 0.01, decay: 0.28, gain: 0.1 });
    tone(kit, { freq: 1240, at: 0.05, decay: 0.05, gain: 0.07, echo: 0.4 });
    tone(kit, { freq: 1240, at: 0.14, decay: 0.05, gain: 0.07, echo: 0.4 });
    noise(kit, { filter: 'bandpass', freq: 1900, q: 3, at: 0.22, decay: 0.12, gain: 0.04 });
  },
  discovery: (kit) => {
    // Rising pentatonic arpeggio over a soft low note, with echo.
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => tone(kit, { type: 'triangle', freq: f, at: i * 0.085, decay: 0.55, gain: 0.08, echo: 0.55 }));
    tone(kit, { freq: 261.63, attack: 0.08, decay: 1.4, gain: 0.08, echo: 0.3 });
  },
  'ui-open': (kit) => tone(kit, { freq: 520, to: 760, decay: 0.07, gain: 0.05 }),
  'ui-close': (kit) => tone(kit, { freq: 700, to: 480, decay: 0.07, gain: 0.05 }),

  // --- Machines
  build: (kit) => {
    noise(kit, { filter: 'lowpass', freq: 600, to: 120, decay: 0.35, gain: 0.32 });
    tone(kit, { type: 'sawtooth', freq: 70, to: 140, attack: 0.05, decay: 1.2, gain: 0.05 });
  },
  built: (kit) => {
    tone(kit, { type: 'triangle', freq: 220, decay: 0.3, gain: 0.14 });
    tone(kit, { type: 'triangle', freq: 330, at: 0.09, decay: 0.45, gain: 0.12, echo: 0.4 });
    noise(kit, { filter: 'lowpass', freq: 500, to: 100, decay: 0.25, gain: 0.14 });
  },
  door: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 1100, to: 300, q: 0.9, attack: 0.05, decay: 0.9, gain: 0.12 });
    tone(kit, { freq: 80, to: 45, at: 0.75, decay: 0.3, gain: 0.25 });
  },
  sleep: (kit) => {
    tone(kit, { freq: 392, to: 262, attack: 0.3, decay: 1.6, gain: 0.06, echo: 0.4 });
    tone(kit, { freq: 196, attack: 0.4, decay: 1.8, gain: 0.05 });
  },

  plant: (kit) => {
    noise(kit, { filter: 'lowpass', freq: 700, to: 200, decay: 0.2, gain: 0.1 });
    tone(kit, { type: 'triangle', freq: 440, to: 660, at: 0.08, decay: 0.2, gain: 0.06, echo: 0.3 });
  },

  'air-alarm': (kit) => {
    tone(kit, { type: 'square', freq: 1480, decay: 0.08, gain: 0.04 });
    tone(kit, { type: 'square', freq: 1480, at: 0.14, decay: 0.08, gain: 0.04 });
  },
  'air-refill': (kit) => {
    noise(kit, { filter: 'highpass', freq: 1800, to: 3200, attack: 0.15, decay: 1.2, gain: 0.07 });
    tone(kit, { type: 'triangle', freq: 523, to: 784, at: 0.6, decay: 0.3, gain: 0.05 });
  },
  blackout: (kit) => {
    tone(kit, { freq: 220, to: 55, attack: 0.1, decay: 1.6, gain: 0.12 });
    noise(kit, { filter: 'lowpass', freq: 400, to: 60, decay: 1.4, gain: 0.08 });
  },

  // --- Meteor showers (felt through the ground more than heard)
  'meteor-rumble': (kit) => {
    noise(kit, { filter: 'lowpass', freq: 160, to: 60, attack: 0.8, decay: 2.5, gain: 0.25 });
    tone(kit, { freq: 41, to: 33, attack: 0.8, decay: 2.4, gain: 0.18 });
  },
  'meteor-incoming': (kit) => {
    noise(kit, { filter: 'bandpass', freq: 2400, to: 300, q: 2, attack: 0.3, decay: 1.4, gain: 0.08 });
  },
  'meteor-impact': (kit) => {
    tone(kit, { freq: 110, to: 30, decay: 0.9, gain: 0.5 });
    noise(kit, { filter: 'lowpass', freq: 1200, to: 80, decay: 1.1, gain: 0.45 });
    noise(kit, { filter: 'bandpass', freq: 3000, to: 900, q: 1, at: 0.05, decay: 0.5, gain: 0.08, echo: 0.3 });
  },

  // --- Creatures (cute: short pitch-up chirps)
  'creature-chirp': (kit) => {
    const v = vary(kit, 0.15);
    tone(kit, { freq: 720 * v, to: 1350 * v, decay: 0.1, gain: 0.07 });
    if (kit.random() < 0.4) tone(kit, { freq: 900 * v, to: 1600 * v, at: 0.11, decay: 0.08, gain: 0.05 });
  },
  'creature-hurt': (kit) => {
    tone(kit, { freq: 1300, to: 520, decay: 0.16, gain: 0.08 });
    noise(kit, { filter: 'lowpass', freq: 700, decay: 0.1, gain: 0.08 });
  },
  'creature-defeat': (kit) => {
    tone(kit, { freq: 900, to: 260, decay: 0.45, gain: 0.08 });
    noise(kit, { filter: 'lowpass', freq: 500, to: 120, at: 0.1, decay: 0.3, gain: 0.12 });
  },
  'creature-capture': (kit) => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(kit, { freq: f, to: f * 1.06, at: i * 0.07, decay: 0.16, gain: 0.07, echo: 0.4 }));
  },
  emerge: (kit) => {
    noise(kit, { filter: 'lowpass', freq: 220, to: 70, attack: 0.15, decay: 1.2, gain: 0.3 });
    tone(kit, { freq: 52, to: 36, attack: 0.2, decay: 1.1, gain: 0.2 });
  },
};
