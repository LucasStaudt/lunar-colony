import type { P3 } from './duel.ts';

/**
 * The last rain: the rocks the Echo Eater kept hanging over the Moon are loose
 * and fall on Collins. The player aims the Lance on LUNA-1's nose; Daiana
 * flies. Three waves: loose stones, stones that split or blow up, and the
 * sister of the rock that took the Earth.
 *
 * Pure rules (no meshes, no DOM): tests/rain.test.ts plays it with bots.
 */
export type RockKind = 'small' | 'big' | 'amber' | 'shard' | 'giant';
export type RainAct = 'fight' | 'breath' | 'lost' | 'won';
export type RainEvent = { readonly type: 'hit' | 'break' | 'split' | 'blast' | 'strike' | 'vein' | 'wave' | 'lost' | 'won'; readonly at: P3; readonly size: number };

/** Seen from the camera, which sits at the origin and looks towards -Z. */
export const rainConfig = {
  /** Where every rock is going. */
  collins: { x: 0, y: -10.6, z: -34 } as P3,
  /** Reach of the root's dome: rocks burst on it. */
  dome: 4.2,
  shields: 3,
  shotEvery: 0.2,
  /** How far off the sight (radians) still counts. */
  assist: 0.02,
  /** Blast radius of an amber stone. */
  blast: 26,
  breath: 3.4,
  veins: 4,
  veinHits: 7,
  coreHits: 16,
  /** The giant is only a shadow for this long: time to look at it. */
  entrance: 5,
  /** Aim limits: yaw to each side, pitch down and up. */
  aim: { yaw: 0.8, down: -0.34, up: 0.5 },
} as const;

const stats: Record<RockKind, { hp: number; radius: number }> = {
  small: { hp: 1, radius: 2.8 }, shard: { hp: 1, radius: 2.2 }, big: { hp: 3, radius: 5.2 }, amber: { hp: 1, radius: 3.2 }, giant: { hp: 999, radius: 17 },
};

export interface Rock extends P3 {
  readonly id: number;
  readonly kind: RockKind;
  readonly radius: number;
  readonly from: P3;
  readonly seconds: number;
  hp: number;
  /** 0 = just seen, 1 = on Collins. */
  t: number;
  x: number;
  y: number;
  z: number;
}

/** [second, kind, x, y, seconds to land] */
type Drop = readonly [number, RockKind, number, number, number];
export const waves: readonly (readonly Drop[])[] = [
  // One at a time, then in pairs from both sides.
  [
    [0.4, 'small', 10, 44, 9], [2.8, 'small', -34, 40, 9], [5, 'small', 46, 36, 9], [7, 'small', -8, 52, 8.6],
    [9, 'small', -56, 34, 8.6], [9.5, 'small', 58, 40, 8.6], [12, 'small', 24, 50, 8.2], [12.6, 'small', 36, 46, 8.2], [14.6, 'small', -26, 48, 8],
  ],
  // Big ones split in three. An amber one takes its neighbours along.
  [
    [0.4, 'big', -20, 46, 11], [4, 'big', 38, 42, 11],
    [7.4, 'small', -52, 38, 9.5], [7.6, 'amber', -44, 44, 9.8], [7.9, 'small', -36, 38, 9.9], [8.1, 'small', -46, 52, 9.9],
    [12, 'big', 4, 52, 11], [13.4, 'small', 60, 34, 9],
    [16.6, 'small', 24, 40, 9.2], [16.8, 'amber', 34, 46, 9.5], [17.1, 'small', 44, 42, 9.6], [17.3, 'small', 34, 56, 9.7], [17.6, 'big', -48, 40, 11.5],
  ],
  // The sister of 2061 QK, and what it drags along.
  [
    [0, 'giant', 5, 46, 62],
    [9, 'small', -48, 36, 9.5], [16, 'small', 52, 38, 9.5], [23, 'small', -54, 44, 9.2], [23.6, 'small', 50, 34, 9.2],
    [31, 'amber', -40, 40, 9.5], [31.4, 'small', -48, 46, 9.6], [38, 'small', 46, 44, 9], [44, 'small', -50, 36, 9], [44.5, 'small', 54, 40, 9],
  ],
];

const farAway = -140;
const zero: P3 = { x: 0, y: 0, z: 0 };
/** Fixed directions on the giant's face, in the order they open. */
export const veinAt: readonly P3[] = [{ x: -0.5, y: 0.28, z: 0.82 }, { x: 0.55, y: -0.12, z: 0.82 }, { x: -0.18, y: -0.55, z: 0.81 }, { x: 0.36, y: 0.52, z: 0.77 }, { x: 0, y: 0, z: 1 }];

export type Struck = { readonly kind: RockKind | 'vein' | 'core' | 'shell'; readonly at: P3; readonly broke: boolean } | null;

export class Rain {
  act: RainAct = 'fight';
  wave = 0;
  shields: number = rainConfig.shields;
  /** Rocks that got through, over the whole flight. */
  leaks = 0;
  readonly rocks: Rock[] = [];
  /** Veins of the giant already open, and hits on the current one. */
  veins = 0;
  veinHits = 0;
  clock = 0;
  private next = 0;
  private serial = 0;
  private events: RainEvent[] = [];

  /** `wave` other than 0 is a preview (`&ato=`). */
  constructor(wave = 0) {
    this.wave = Math.max(0, Math.min(waves.length - 1, wave));
  }

  get giant(): Rock | undefined {
    return this.rocks.find((r) => r.kind === 'giant');
  }

  /** Where to shoot the giant now. */
  get vein(): P3 | undefined {
    const g = this.giant;
    if (!g || this.clock < rainConfig.entrance) return undefined;
    const v = veinAt[Math.min(this.veins, rainConfig.veins)]!, r = g.radius * 0.93;
    return { x: g.x + v.x * r, y: g.y + v.y * r, z: g.z + v.z * r };
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.act === 'breath' && this.clock >= rainConfig.breath) this.begin(this.wave + 1);
    if (this.act !== 'fight') return;
    const script = waves[this.wave]!;
    for (let d = script[this.next]; d && d[0] <= this.clock; d = script[++this.next]) this.add(d[1], { x: d[2], y: d[3], z: farAway }, d[4]);
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i]!;
      r.t += dt / r.seconds;
      this.place(r);
      if (r.t < 1) continue;
      this.rocks.splice(i, 1);
      this.strike(r);
      if (this.lost) return;
    }
    if (this.next >= script.length && !this.rocks.length) {
      if (this.wave === waves.length - 1) this.finish(zero);
      else {
        this.act = 'breath';
        this.clock = 0;
        this.shields = Math.min(rainConfig.shields, this.shields + 1);
      }
    }
  }

  get lost(): boolean {
    return this.act === 'lost';
  }

  /** Same wave again, dome whole. The leaks stay counted. */
  retry(): void {
    if (!this.lost) return;
    this.shields = rainConfig.shields;
    this.begin(this.wave);
  }

  /** `dir` is a unit vector from the camera. Returns what was hit, if anything. */
  shoot(dir: P3): Struck {
    if (this.act !== 'fight') return null;
    let best: Rock | undefined, gap = Infinity;
    for (const r of this.rocks) {
      if (r.kind === 'giant') continue;
      const off = angle(dir, r) - Math.asin(Math.min(1, r.radius / length(r)));
      if (off > rainConfig.assist) continue;
      // The closest to landing wins when two are under the sight.
      const cost = off + (1 - r.t) * 0.02;
      if (cost < gap) {
        gap = cost;
        best = r;
      }
    }
    if (best) return this.damage(best);
    const g = this.giant;
    if (!g || angle(dir, g) > Math.asin(Math.min(1, g.radius / length(g)))) return null;
    return this.crackGiant(g, dir);
  }

  /** What happened since the last call. */
  flush(): RainEvent[] {
    const list = this.events;
    this.events = [];
    return list;
  }

  private begin(wave: number): void {
    this.wave = wave;
    this.act = 'fight';
    this.clock = this.next = this.veins = this.veinHits = 0;
    this.rocks.length = 0;
    this.say('wave', rainConfig.collins, wave);
  }

  private add(kind: RockKind, from: P3, seconds: number): void {
    const s = stats[kind], r: Rock = { id: ++this.serial, kind, radius: s.radius, hp: s.hp, from, seconds, t: 0, x: from.x, y: from.y, z: from.z };
    this.rocks.push(r);
  }

  private place(r: Rock): void {
    const c = rainConfig.collins, k = r.kind === 'giant' ? r.t * 0.62 : r.t ** 1.25;
    r.x = r.from.x + (c.x - r.from.x) * k;
    r.y = r.from.y + (c.y - r.from.y) * k;
    r.z = r.from.z + (c.z - r.from.z) * k;
  }

  private strike(r: Rock): void {
    this.leaks++;
    this.shields = r.kind === 'giant' ? 0 : this.shields - 1;
    this.say('strike', rainConfig.collins, r.radius);
    if (this.shields > 0) return;
    this.shields = 0;
    this.act = 'lost';
    this.clock = 0;
    this.rocks.length = 0;
    this.say('lost', rainConfig.collins, 0);
  }

  private damage(r: Rock): Struck {
    const at = { x: r.x, y: r.y, z: r.z };
    r.hp--;
    if (r.hp > 0) {
      this.say('hit', at, r.radius);
      return { kind: r.kind, at, broke: false };
    }
    this.breakUp(r);
    return { kind: r.kind, at, broke: true };
  }

  private breakUp(r: Rock): void {
    const i = this.rocks.indexOf(r);
    if (i < 0) return;
    this.rocks.splice(i, 1);
    const at = { x: r.x, y: r.y, z: r.z };
    if (r.kind === 'big') {
      this.say('split', at, r.radius);
      this.scatter(at, Math.max(3.6, (1 - r.t) * r.seconds * 1.15));
    } else if (r.kind === 'amber') {
      this.say('blast', at, rainConfig.blast);
      for (const o of [...this.rocks]) {
        if (o.kind === 'giant' || Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z) > rainConfig.blast) continue;
        this.breakUp(o);
      }
    } else this.say('break', at, r.radius);
  }

  /** Three pieces open like a fan and go on falling. */
  private scatter(at: P3, seconds: number): void {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + this.serial * 0.7;
      this.add('shard', { x: at.x + Math.cos(a) * 11, y: at.y + Math.sin(a) * 7 + 3, z: at.z }, seconds + i * 0.35);
    }
  }

  private crackGiant(g: Rock, dir: P3): Struck {
    const v = this.vein ?? g, core = this.veins >= rainConfig.veins;
    const reach = Math.atan2(g.radius * (core ? 0.42 : 0.26), length(v)) + rainConfig.assist;
    if (this.clock < rainConfig.entrance || angle(dir, v) > reach) {
      const d = length(g) - g.radius * 0.9;
      return { kind: 'shell', at: { x: dir.x * d, y: dir.y * d, z: dir.z * d }, broke: false };
    }
    this.veinHits++;
    const need = core ? rainConfig.coreHits : rainConfig.veinHits;
    if (this.veinHits < need) return { kind: core ? 'core' : 'vein', at: v, broke: false };
    this.veinHits = 0;
    if (core) {
      this.finish(g);
      return { kind: 'core', at: v, broke: true };
    }
    this.veins++;
    // Each crack throws it back a little and sheds pieces.
    g.t = Math.max(0, g.t - 0.05);
    this.say('vein', v, g.radius * 0.5);
    this.scatter(v, 8.5);
    return { kind: 'vein', at: v, broke: true };
  }

  private finish(at: P3): void {
    const p = { x: at.x, y: at.y, z: at.z };
    this.rocks.length = 0;
    this.act = 'won';
    this.clock = 0;
    this.say('won', p, 40);
  }

  private say(type: RainEvent['type'], at: P3, size: number): void {
    this.events.push({ type, at: { x: at.x, y: at.y, z: at.z }, size });
  }
}

const length = (p: P3): number => Math.hypot(p.x, p.y, p.z);
/** Between a unit vector and a point, both from the camera. */
export function angle(dir: P3, p: P3): number {
  return Math.acos(Math.max(-1, Math.min(1, (dir.x * p.x + dir.y * p.y + dir.z * p.z) / Math.max(1e-6, length(p)))));
}
/** Unit vector for a sight turned `yaw` to the right and `pitch` up. */
export function heading(yaw: number, pitch: number): P3 {
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
}
