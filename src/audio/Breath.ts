/**
 * Your own breathing inside the helmet. Silent at rest; you hear it after a
 * run, and louder and faster as the air runs out, with your heartbeat at the
 * end. It says "go home" before you read the gauge.
 */
export interface Vitals {
  readonly running: boolean;
  readonly air: 'ok' | 'low' | 'critical';
  readonly quiet: boolean;
}

/** Effort eases in and out: 0 resting … 1 out of breath. */
export function effort(previous: number, v: Vitals, dt: number): number {
  const goal = v.air === 'critical' ? 1 : v.air === 'low' ? 0.62 : v.running ? 0.45 : 0;
  const speed = goal > previous ? 0.16 : 0.12;
  return previous + Math.max(-speed * dt, Math.min(speed * dt, goal - previous));
}

export class Breath {
  private readonly ctx: AudioContext;
  private readonly out: AudioNode;
  private readonly noise: AudioBuffer;
  private level = 0;
  private next = 0;
  private beat = 0;

  constructor(ctx: AudioContext, out: AudioNode, noise: AudioBuffer) {
    this.ctx = ctx;
    this.out = out;
    this.noise = noise;
  }

  update(v: Vitals, dt: number): void {
    this.level = v.quiet ? 0 : effort(this.level, v, dt);
    const now = this.ctx.currentTime;
    if (this.level < 0.16) {
      this.next = this.beat = Math.max(this.next, now);
      return;
    }
    if (now >= this.next) {
      const cycle = 3.4 - 1.7 * this.level;
      this.puff(now + 0.02, cycle * 0.36, 620, 1180, 0.045 * this.level);
      this.puff(now + 0.02 + cycle * 0.46, cycle * 0.42, 900, 380, 0.06 * this.level);
      this.next = now + cycle;
    }
    if (v.air === 'critical' && now >= this.beat) {
      this.thump(now + 0.02, 0.16);
      this.thump(now + 0.2, 0.1);
      this.beat = now + 0.86;
    }
  }

  private puff(at: number, length: number, from: number, to: number, level: number): void {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(from, at);
    f.frequency.linearRampToValueAtTime(to, at + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + length * 0.45);
    g.gain.linearRampToValueAtTime(0, at + length);
    src.connect(f).connect(g).connect(this.out);
    src.start(at, Math.random());
    src.stop(at + length + 0.02);
  }

  private thump(at: number, level: number): void {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(72, at);
    o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, at + 0.2);
    o.connect(g).connect(this.out);
    o.start(at);
    o.stop(at + 0.22);
  }
}
