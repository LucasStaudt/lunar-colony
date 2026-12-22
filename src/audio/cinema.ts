import { type Instrument, strike } from './instruments.ts';

/** [second, instrument, midi, length, level, pan?] */
export type Note = readonly [at: number, kind: Instrument, midi: number, length: number, level: number, pan?: number];

export type SceneName = 'rescue' | 'landing' | 'orbit' | 'contact' | 'tree';

/**
 * Two ideas run through every scene, so they feel like one story:
 *  - Houston's three pulses: G, D, C (the first contact, the bells, the tree);
 *  - Anne's coffee call: two short knocks and a long one, always the same rhythm.
 */
export const houston = [67, 74, 72] as const;
export const coffee = [0, 0.21, 0.47] as const;

const chord = (at: number, kind: Instrument, keys: readonly number[], length: number, level: number): Note[] =>
  keys.map((k, i) => [at + i * 0.045, kind, k, length, level, (i / Math.max(1, keys.length - 1) - 0.5) * 0.7]);
const line = (kind: Instrument, level: number, notes: readonly (readonly [number, number, number])[]): Note[] =>
  notes.map(([at, midi, length]) => [at, kind, midi, length, level]);
const knock = (at: number, midi: number, level: number, kind: Instrument = 'felt'): Note[] =>
  coffee.map((t, i) => [at + t, kind, midi, i === 2 ? 1.4 : 0.2, level * (i === 2 ? 1.15 : 0.85)]);

export const scenes: Record<SceneName, { readonly seconds: number; readonly notes: readonly Note[] }> = {
  // Cadó sees Earth. Leave a breath between the question and the reply.
  rescue: {
    seconds: 7.8,
    notes: [
      [0, 'bass', 33, 1.3, 0.12], ...chord(0.1, 'strings', [57, 64], 1.2, 0.05),
      [1.25, 'bass', 38, 3.4, 0.12], ...chord(1.35, 'strings', [54, 57, 62, 66], 3.3, 0.045),
      ...line('felt', 0.13, [[1.45, 62, 1], [1.95, 66, 1], [2.45, 69, .55], [4.78, 61, 2.2]]),
      ...chord(5.2, 'pad', [47, 54, 62], 2.35, 0.034),
    ],
  },
  // LUNA-1 lands (touchdown at 8 s, people out at 14 s, the tape at 28.7 s).
  landing: {
    seconds: 36,
    notes: [
      ...chord(0, 'pad', [45, 52, 57, 64], 3.6, 0.05), ...chord(3.8, 'strings', [43, 50, 59, 62], 3.4, 0.045),
      ...Array.from({ length: 14 }, (_, i): Note => [0.4 + i * 0.52, 'pulse', i % 4 === 3 ? 52 : 45, 0.22, 0.045 + i * 0.003, i % 2 ? 0.3 : -0.3]),
      [6.3, 'rise', 50, 1.6, 0.05], [8, 'boom', 31, 2, 0.32],
      ...chord(9.4, 'strings', [50, 57, 62, 66], 4, 0.05), ...line('felt', 0.12, [[10, 74, 1], [10.6, 76, 1], [11.2, 78, 2], [12.7, 81, 2]]),
      ...chord(14.1, 'pad', [43, 50, 59, 66], 4.5, 0.05), ...chord(18.9, 'pad', [47, 54, 62, 64], 4.6, 0.045),
      ...chord(23.8, 'pad', [45, 52, 61, 64], 4.6, 0.045), ...chord(28.7, 'strings', [38, 45, 54, 57, 64], 5.4, 0.045),
      ...line('felt', 0.1, [[15, 78, 1], [16.1, 74, 2], [20, 69, 1], [21.2, 71, 2], [25, 74, 1], [26.2, 76, 2]]),
      ...knock(30, 74, 0.11), [31.6, 'felt', 78, 2, 0.12],
    ],
  },
  // Calling LUNA-1 from the dish: empty sky, then an answer.
  orbit: {
    seconds: 17,
    notes: [
      ...chord(0.2, 'pad', [38, 45, 52, 57], 4.6, 0.05), ...line('bell', 0.05, [[0.5, 79, 1], [1.1, 86, 1], [1.7, 84, 2]]),
      ...chord(5, 'strings', [43, 50, 59, 62], 5, 0.04), ...chord(10.4, 'strings', [38, 50, 57, 66], 5.4, 0.045),
      ...line('felt', 0.1, [[5.6, 74, 1], [7.4, 78, 2], [11, 69, 1], [12.6, 74, 2], [14.4, 78, 2]]),
    ],
  },
  // The Keeper speaks. Loops while the conversation is open.
  contact: {
    seconds: 32,
    notes: [
      ...chord(0, 'choir', [50, 57, 62, 69], 7, 0.05), ...chord(8, 'choir', [46, 53, 62, 69], 7, 0.05),
      ...chord(16, 'choir', [43, 55, 62, 70], 7, 0.05), ...chord(24, 'choir', [45, 52, 62, 64], 7, 0.05),
      ...line('bell', 0.045, [[2, 79, 1], [3.2, 86, 1], [4.4, 84, 2], [10, 81, 2], [13, 77, 2], [18, 79, 1], [19.2, 86, 1], [20.4, 84, 2], [27, 76, 2]]),
      [0, 'bass', 38, 6, 0.1], [8, 'bass', 34, 6, 0.1], [16, 'bass', 31, 6, 0.1], [24, 'bass', 33, 6, 0.1],
    ],
  },
  // The answer to Houston: his three notes grow into the tree; silence at 9.1 s so
  // "Deu tempo." is heard alone; then Anne's call closes it.
  tree: {
    seconds: 17,
    notes: [
      ...line('felt', 0.14, [[0.3, houston[0], 1], [0.9, houston[1], 1], [1.5, houston[2], 2]]),
      ...chord(0.2, 'strings', [43, 50, 55], 4, 0.035),
      ...chord(4.5, 'strings', [48, 55, 64, 67], 2.3, 0.055), [4.5, 'bass', 36, 2.2, 0.13],
      ...chord(6.9, 'strings', [50, 57, 66, 69, 74], 1.9, 0.06), [6.9, 'bass', 38, 1.8, 0.14],
      ...line('bell', 0.06, [[4.7, 79, 1], [5.3, 86, 1], [5.9, 84, 1], [7, 90, 1.6]]),
      ...knock(11.5, 74, 0.13), ...chord(12.3, 'strings', [38, 50, 57, 62, 66], 3, 0.05), [12.3, 'bass', 38, 3, 0.13],
      ...line('felt', 0.12, [[13.1, 78, 1], [13.7, 81, 2]]),
    ],
  },
};

/** Follows a cutscene's own clock, so pausing or skipping never leaves music behind. */
export class ScenePlayer {
  readonly name: SceneName;
  private readonly ctx: AudioContext;
  private readonly bus: GainNode;
  private readonly notes: readonly Note[];
  private index = 0;
  private lap = 0;

  constructor(ctx: AudioContext, out: AudioNode, name: SceneName) {
    this.ctx = ctx;
    this.name = name;
    this.bus = ctx.createGain();
    this.bus.connect(out);
    this.notes = [...scenes[name].notes].sort((a, b) => a[0] - b[0]);
  }

  update(time: number): void {
    const { seconds } = scenes[this.name];
    if (this.name === 'contact') {
      const lap = Math.floor(time / seconds);
      if (lap !== this.lap) {
        this.lap = lap;
        this.index = 0;
      }
      time -= lap * seconds;
    }
    const now = this.ctx.currentTime;
    for (let n = this.notes[this.index]; n && n[0] <= time + 0.1; n = this.notes[++this.index]) {
      if (n[0] < time - 0.25) continue;
      strike(this.ctx, this.bus, n[1], n[2], now + Math.max(0, n[0] - time), n[3], n[4], n[5]);
    }
  }

  stop(fade = 0.6): void {
    this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
    window.setTimeout(() => this.bus.disconnect(), fade * 1000 + 200);
  }
}
