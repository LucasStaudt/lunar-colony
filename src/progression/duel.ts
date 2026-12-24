/**
 * The fight with the Echo Eater (rules only, no rendering): three acts.
 *
 *  1. `armor`  — on the floor of its nest. It hunts; each attack that misses
 *     leaves it stuck for a moment with a crack open, every time on another
 *     side of the shell, so the way in is to run round it.
 *  2. `field`  — it goes down, and gets up with its field on (LORE: the pull
 *     that bent 2061 QK). The floor is now pieces in orbit; they drop under
 *     the player, a wave runs through them, and it throws rocks that have to
 *     be sent back, one more exchange each time, to break the field.
 *  3. `giant`  — it calls down a mountain, as it did on the Earth. Send it back.
 *
 * Losing starts the act again, not the fight. Pure and always the same (it can
 * be learnt): played from end to end by a bot in tests/duel.test.ts.
 */
export const duelConfig = {
  shields: 3,
  /** The player here: heavier than on the Moon outside, so a jump is an answer and not a trip. */
  player: { gravity: 7, jumpSpeed: 6.3, airAcceleration: 22, runSpeed: 8.6, walkSpeed: 5.6 },
  /** Hits to end act one and act two. */
  armor: 3,
  field: 3,
  floorRadius: 9.6,
  slam: { track: 0.95, lock: 0.52, radius: 2.5 },
  chain: { track: 0.42, lock: 0.42, radius: 2.1, count: 3 },
  wave: { speed: 8.2, width: 0.55, clear: 0.55 },
  sweep: { seconds: 4.2, from: 1.1, to: 2.5, clear: 0.8, width: 0.5 },
  /** How long it stays stuck with the crack open. */
  stuck: 3.1,
  slabs: 7,
  orbit: { radius: 9.6, spin: 0.1, size: 2.35 },
  /** A marked slab drops after this, and is back after that. */
  drop: { warn: 1.55, away: 4.4 },
  rock: { windup: 1.75, again: 0.5, speed: 10, faster: 1.7, back: 24, reach: 6.8, perfect: 3.9, harm: 1.35 },
  /** The heart stays bare this long once the field breaks. */
  bare: 4,
  /**
   * Every shot counts, even with nothing open: on the shell or on the field it
   * adds heat, and at 1 the thing gives way there and then, for a shorter time.
   */
  heat: { shell: 1 / 18, ward: 1 / 26, stuck: 2.6, bare: 2.6 },
  /** `charge`: shots that stop the mountain in the air; `shove`: shots that then push it back; `slip`: how fast it recovers (per second) if they stop. */
  giant: { first: 8, again: 7, open: 1.6, charge: 22, shove: 13, slip: 0.14 },
  /** The downfall between acts one and two. */
  fall: 8.4,
} as const;

export interface P3 { x: number; y: number; z: number }
export type Act = 'armor' | 'fall' | 'field' | 'giant' | 'won';
export type Move = 'prowl' | 'slam' | 'chain' | 'wave' | 'sweep' | 'stuck' | 'reel' | 'calm' | 'drop' | 'pulse' | 'sling' | 'bare' | 'call';
/** What happened in a step, for sounds, shakes and effects. */
export type DuelEvent =
  | 'lock' | 'slam' | 'wave' | 'sweep' | 'stuck' | 'crack' | 'downfall' | 'field-on' | 'mark' | 'drop' | 'pulse'
  | 'overheat' | 'windup' | 'throw' | 'parry' | 'volley' | 'broken' | 'heart' | 'giant' | 'giant-near' | 'giant-stall' | 'giant-slip' | 'giant-back' | 'harm' | 'lost';

export interface Slab {
  /** Where it is (a ColumnCollider the player stands on). */
  id: string;
  x: number;
  z: number;
  radius: number;
  top: number;
  angle: number;
  height: number;
  /** Seconds since it was marked; negative = nobody marked it. */
  marked: number;
  gone: boolean;
}

export interface Ripple { x: number; z: number; r: number; spent: boolean }
export interface Rock extends P3 { stage: 'windup' | 'in' | 'back'; t: number; from: P3; speed: number }
export interface Sight { from: P3; dir: P3 }
export type Shot = 'miss' | 'shell' | 'ward' | 'crack' | 'chip' | 'parry' | 'perfect' | 'heart' | 'shove' | 'giant';

const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const ease = (v: number): number => { const k = clamp01(v); return k * k * (3 - 2 * k); };

/** Cracks in the shell, one per hit: over the eyes, on its left flank, behind. (local: +z = where it looks) */
export const cracks: readonly P3[] = [{ x: 0, y: 0.95, z: 2.3 }, { x: 2.6, y: 1.15, z: 0.25 }, { x: 0, y: 0.8, z: -1.8 }];
export const heartAt: P3 = { x: 0, y: 0.1, z: 2.75 };

/**
 * What it tries, by how many hits it has taken. Always in this order: it can
 * be learnt. Only the last one of each list leaves it stuck.
 */
export const hunts: readonly (readonly Move[])[] = [['slam', 'wave', 'slam'], ['chain', 'wave', 'slam'], ['sweep', 'wave', 'chain']];
export const storms: readonly (readonly Move[])[] = [['drop', 'sling'], ['drop', 'pulse', 'sling'], ['drop', 'pulse', 'drop', 'sling']];

export class Duel {
  act: Act = 'armor';
  move: Move = 'prowl';
  /** Seconds into the act, and into the current move. */
  clock = 0;
  t = 0;
  hits = 0;
  shields: number = duelConfig.shields;
  /** The beast: centre of the body, where it looks. */
  readonly boss = { x: 0, y: 3, z: -6, yaw: 0 };
  readonly aim = { x: 0, z: 0, radius: 0, locked: false };
  strikes = 0;
  readonly ripples: Ripple[] = [];
  sweepAngle = 0;
  readonly slabs: Slab[] = [];
  spin = 1;
  rock: Rock | null = null;
  /** Rocks sent back in this rally. */
  volleys = 0;
  /** 0–1: how close the shell, the field or the mountain is to giving way under the shots. */
  heat = 0;
  private bareFor: number = duelConfig.bare;
  private stuckFor: number = duelConfig.stuck;
  /** 0 = far away … 1 = here. */
  giant = 0;
  giantTime: number = duelConfig.giant.first;
  /** Held in the air by the Lance: 0 = coming down, up to 1 = on its way back. */
  shoved = 0;
  /** Somebody else has the stage (the ambush): everything waits. */
  held = false;
  private step = 0;
  private events: DuelEvent[] = [];
  private from = { x: 0, z: -6 };

  constructor() {
    for (let i = 0; i < duelConfig.slabs; i++) this.slabs.push({ id: `duel-slab-${i}`, x: 0, z: 0, radius: duelConfig.orbit.size, top: 0, angle: (i / duelConfig.slabs) * TAU, height: 0.55 + 0.75 * Math.sin(i * 2.4), marked: -1, gone: false });
    this.placeSlabs();
  }

  get goal(): number {
    return this.act === 'armor' ? duelConfig.armor : this.act === 'field' ? duelConfig.field : 1;
  }

  get lost(): boolean {
    return this.shields <= 0;
  }

  /** The field is up: nothing gets to the shell. */
  get warded(): boolean {
    return this.act === 'field' && this.move !== 'bare';
  }

  /** The place that hurts right now, or null. */
  target(): P3 | null {
    if (this.act === 'armor' && this.move === 'stuck') return this.local(cracks[Math.min(this.hits, cracks.length - 1)]!);
    if (this.act === 'field' && this.move === 'bare') return this.local(heartAt);
    return null;
  }

  local(p: P3): P3 {
    const s = Math.sin(this.boss.yaw), c = Math.cos(this.boss.yaw);
    return { x: this.boss.x + p.x * c + p.z * s, y: this.boss.y + p.y, z: this.boss.z - p.x * s + p.z * c };
  }

  /** Straight to an act, for whoever is testing it (`?capitulo=arena&ato=2`). */
  begin(act: number): void {
    if (act === 2) this.startFall();
    else if (act === 3) this.startGiant();
  }

  /** Lost: the same act again, with the shield full. */
  retry(): void {
    this.shields = duelConfig.shields;
    this.hits = 0;
    this.heat = 0;
    this.ripples.length = 0;
    this.rock = null;
    this.held = false;
    this.step = 0;
    if (this.act === 'armor') {
      this.enter('prowl');
      Object.assign(this.boss, { x: 0, y: 3, z: -6 });
    } else if (this.act === 'giant') this.startGiant();
    else this.startField();
  }

  /** Skips the downfall (seen before, or E). */
  skipFall(): void {
    if (this.act === 'fall') this.clock = duelConfig.fall;
  }

  /** The slab under somebody standing at (x, y, z). */
  under(p: P3, reach = 0.35): Slab | undefined {
    return this.slabs.find((s) => !s.gone && Math.hypot(p.x - s.x, p.z - s.z) < s.radius + 0.25 && Math.abs(p.y - s.top) < reach);
  }

  /** Somewhere to put a player who fell: the nearest slab that is staying. */
  refuge(x: number, z: number): Slab {
    const safe = this.slabs.filter((s) => !s.gone && s.marked < 0), from = safe.length ? safe : this.slabs.filter((s) => !s.gone);
    return from.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
  }

  /** The player lost a shield. */
  hurt(): boolean {
    if (this.lost || this.act === 'fall' || this.act === 'won') return false;
    this.shields--;
    this.events.push('harm');
    if (this.lost) this.events.push('lost');
    return true;
  }

  /**
   * One step. `harm(dx, dz, strength)` is called when something reaches the
   * player (the caller decides whether it counts, then calls `hurt`).
   */
  update(dt: number, p: P3 & { grounded: boolean }, harm: (dx: number, dz: number, strength: number) => void): DuelEvent[] {
    if (this.act === 'won' || this.lost || this.held) return this.flush();
    this.clock += dt;
    this.t += dt;
    this.runRipples(dt, p, harm);
    if (this.act === 'armor') this.hunt(dt, p, harm);
    else if (this.act === 'fall') {
      // Comes round to whoever did it, once it is up.
      if (this.clock > duelConfig.fall * 0.46) this.boss.yaw += wrap(Math.atan2(p.x, p.z) - this.boss.yaw) * Math.min(1, dt * 1.6);
      if (this.clock >= duelConfig.fall) this.startField();
    } else {
      this.moveSlabs(dt);
      if (this.act === 'field') this.storm(dt, p, harm);
      else this.fallGiant(dt, p, harm);
    }
    return this.flush();
  }

  /** What happened since the last time this was asked, shots included. */
  flush(): DuelEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /** The Lance is fired along the sight. */
  shoot(s: Sight, p: P3): Shot {
    if (this.lost || this.held || this.act === 'fall' || this.act === 'won') return 'miss';
    if (this.act === 'giant') {
      // First the shots stop it in the air, then they push it back, a bit each time: nothing happens all at once.
      const g = duelConfig.giant;
      if (!this.shoved) {
        this.heat = Math.min(1, this.heat + 1 / g.charge);
        if (this.heat < 1) return 'chip';
        this.shoved = 1.5 / g.shove;
        this.events.push('giant-stall');
        return 'shove';
      }
      this.shoved += 1 / g.shove;
      if (this.shoved < 1) return 'shove';
      this.shoved = 1;
      this.act = 'won';
      this.events.push('giant-back');
      return 'giant';
    }
    const rock = this.rock;
    if (rock && rock.stage === 'in') {
      const d = Math.hypot(rock.x - p.x, rock.y - p.y - 1, rock.z - p.z);
      // Timing is the test, not marksmanship: roughly towards it is enough.
      if (this.angle(s, rock) < 0.5) {
        if (d > duelConfig.rock.reach) return 'chip';
        // Left to the last moment it goes back twice as hard.
        const perfect = d < duelConfig.rock.perfect;
        this.volleys += perfect ? 2 : 1;
        Object.assign(rock, { stage: 'back', t: 0, speed: duelConfig.rock.back, from: { x: rock.x, y: rock.y, z: rock.z } });
        return perfect ? 'perfect' : 'parry';
      }
    }
    const t = this.target();
    if (t && this.near(s, t) < 0.95 && this.facing(t, p)) {
      this.hits++;
      this.heat = 0;
      // Each blow that lands gives a shield back: going for it is never the wrong idea.
      this.shields = Math.min(duelConfig.shields, this.shields + 1);
      if (this.act === 'armor') {
        if (this.hits >= duelConfig.armor) this.startFall();
        else this.enter('reel');
        return 'crack';
      }
      this.spin *= -1;
      this.step = 0;
      if (this.hits >= duelConfig.field) this.startGiant();
      else this.enter('calm');
      return 'heart';
    }
    if (this.near(s, this.boss) > (this.warded ? 4.4 : 2.9)) return 'miss';
    if (this.warded) {
      // The rock in its hands is part of the field: that has to be sent back.
      if (!this.rock) this.warm(duelConfig.heat.ward);
      return 'ward';
    }
    if (this.act === 'armor' && this.move !== 'stuck' && this.move !== 'reel') this.warm(duelConfig.heat.shell);
    return 'shell';
  }

  private warm(by: number): void {
    this.heat = Math.min(1, this.heat + by);
    if (this.heat < 1) return;
    this.events.push('overheat');
    this.heat = 0;
    if (this.act === 'armor') {
      this.enter('stuck');
      this.stuckFor = duelConfig.heat.stuck;
    } else {
      this.enter('bare');
      this.bareFor = duelConfig.heat.bare;
      this.events.push('broken');
    }
  }

  /**
   * The next shockwave: 0 to 1 while it gathers, then -1 to 0 for the blow
   * itself. Null when none is coming. The picture shows both.
   */
  get swell(): number | null {
    const pulse = this.move === 'pulse' && this.act === 'field';
    if (!pulse && (this.move !== 'wave' || this.act !== 'armor')) return null;
    const first = pulse ? 1 : 1.15, gap = pulse ? 1.5 : 0.95, count = pulse ? Math.max(1, this.hits) : 1 + this.hits, blow = 0.24;
    for (let i = 0; i < count; i++) {
      const at = first + i * gap, lead = i ? gap - blow : first;
      if (this.t < at) return this.t > at - lead ? 1 - (at - this.t) / lead : (this.t - (at - lead)) / blow;
      if (this.t < at + blow) return (this.t - at) / blow - 1;
    }
    return null;
  }

  /** Is this shot lined up with something worth hitting? */
  lined(s: Sight, p: P3): boolean {
    if (this.act === 'giant') return this.shoved > 0;
    if (this.rock?.stage === 'in') return this.angle(s, this.rock) < 0.5 && Math.hypot(this.rock.x - p.x, this.rock.y - p.y - 1, this.rock.z - p.z) <= duelConfig.rock.reach;
    const t = this.target();
    return !!t && this.near(s, t) < 0.95 && this.facing(t, p);
  }

  /** The shell hides a crack from the other side. */
  facing(t: P3, p: P3): boolean {
    const nx = t.x - this.boss.x, nz = t.z - this.boss.z, n = Math.hypot(nx, nz) || 1;
    return ((p.x - this.boss.x) * nx + (p.z - this.boss.z) * nz) / n > -0.2;
  }

  // ---------------------------------------------------------------- act one

  private hunt(dt: number, p: P3, harm: (dx: number, dz: number, k: number) => void): void {
    const b = this.boss, c = duelConfig, before = this.t - dt;
    const face = Math.atan2(p.x - b.x, p.z - b.z);
    if (this.move !== 'stuck' && this.move !== 'sweep') b.yaw += wrap(face - b.yaw) * Math.min(1, dt * 5);
    switch (this.move) {
      case 'prowl': {
        // Slips round to the far side of the player, low over the floor.
        const a = Math.atan2(p.x, p.z) + Math.PI + 0.9 * Math.sin(this.clock * 0.9);
        this.glide(Math.sin(a) * 6.4, 3 + 0.2 * Math.sin(this.clock * 3), Math.cos(a) * 6.4, dt, 2.6);
        if (this.t >= 1.25 - 0.2 * this.hits) this.next(hunts[this.hits]!);
        return;
      }
      case 'slam':
      case 'chain': {
        const m = c[this.move], hit = m.track + m.lock;
        if (this.t < m.track) {
          this.aim.x = p.x;
          this.aim.z = p.z;
          this.glide(b.x, 4.1, b.z, dt, 3);
        } else {
          if (before < m.track) {
            this.aim.locked = true;
            this.from = { x: b.x, z: b.z };
            this.events.push('lock');
          }
          const k = ease((this.t - m.track - m.lock * 0.45) / (m.lock * 0.55));
          b.x = this.from.x + (this.aim.x - this.from.x) * k;
          b.z = this.from.z + (this.aim.z - this.from.z) * k;
          b.y = 4.1 - 2.2 * k * k;
        }
        this.aim.radius = m.radius;
        if (this.t < hit) return;
        this.events.push('slam');
        const dx = p.x - this.aim.x, dz = p.z - this.aim.z;
        if (Math.hypot(dx, dz) < m.radius && p.y < 1.6) harm(dx, dz, 1.3);
        this.strikes++;
        if (this.move === 'chain' && this.strikes < c.chain.count) {
          this.t = 0;
          this.aim.locked = false;
        } else this.finish();
        return;
      }
      case 'wave': {
        this.glide(0, 2.7, 0, dt, 3);
        const count = 1 + this.hits;
        for (let i = 0; i < count; i++) {
          const at = 1.15 + i * 0.95;
          if (before < at && this.t >= at) {
            this.ripples.push({ x: b.x, z: b.z, r: 1.2, spent: false });
            this.events.push('wave');
          }
        }
        if (this.t > 1.15 + (count - 1) * 0.95 + 1.1) this.finish();
        return;
      }
      case 'sweep': {
        this.glide(0, 1.9, 0, dt, 4);
        const w = c.sweep, warm = 1.1;
        if (before === 0 || this.t - dt <= 0) this.sweepAngle = face + Math.PI / 2;
        if (this.t < warm) return;
        if (before < warm) this.events.push('sweep');
        const u = (this.t - warm) / w.seconds;
        this.sweepAngle += (w.from + (w.to - w.from) * u) * dt;
        b.yaw = this.sweepAngle;
        const px = p.x - b.x, pz = p.z - b.z, d = Math.hypot(px, pz);
        // Two arms, low over the floor: jumped, not outrun.
        const off = Math.abs(Math.sin(Math.atan2(px, pz) - this.sweepAngle)) * d;
        if (p.y < w.clear && d < c.floorRadius + 0.5 && off < w.width) harm(Math.cos(this.sweepAngle), -Math.sin(this.sweepAngle), 0.9);
        if (u >= 1) this.finish();
        return;
      }
      case 'stuck':
        this.glide(b.x, 1.75, b.z, dt, 9);
        if (this.t >= this.stuckFor) this.enter('prowl');
        return;
      default:
        this.glide(b.x, 3.3, b.z, dt, 3);
        if (this.t >= 1) this.enter('prowl');
    }
  }

  // ---------------------------------------------------------------- act two

  private startFall(): void {
    this.act = 'fall';
    this.clock = 0;
    this.hits = 0;
    this.heat = 0;
    this.ripples.length = 0;
    this.enter('calm');
    this.events.push('downfall');
  }

  private startField(): void {
    this.act = 'field';
    this.clock = 0;
    this.hits = 0;
    this.heat = 0;
    this.step = 0;
    this.shields = duelConfig.shields;
    Object.assign(this.boss, { x: 0, y: 2.6, z: 0 });
    for (const s of this.slabs) {
      s.gone = false;
      s.marked = -1;
    }
    this.placeSlabs();
    this.enter('calm');
    this.events.push('field-on');
  }

  private storm(dt: number, p: P3 & { grounded: boolean }, harm: (dx: number, dz: number, k: number) => void): void {
    const b = this.boss, before = this.t - dt;
    b.yaw += wrap(Math.atan2(p.x - b.x, p.z - b.z) - b.yaw) * Math.min(1, dt * 4);
    this.glide(0, this.move === 'bare' ? 1.5 : 2.5 + 0.3 * Math.sin(this.clock * 1.7), 0, dt, 2.4);
    switch (this.move) {
      case 'calm':
        if (this.t >= 1.3) this.next(storms[this.hits]!);
        return;
      case 'drop':
        if (before <= 0) this.markUnder(p);
        // From the second hit on it goes after the next one too.
        if (this.hits > 0 && before < 0.75 && this.t >= 0.75) this.markUnder(p);
        if (this.t >= duelConfig.drop.warn + 0.5) this.next(storms[this.hits]!);
        return;
      case 'pulse': {
        const count = Math.max(1, this.hits);
        for (let i = 0; i < count; i++) {
          const at = 1 + i * 1.5;
          if (before < at && this.t >= at) {
            this.ripples.push({ x: 0, z: 0, r: 2.5, spent: false });
            this.events.push('pulse');
          }
        }
        if (this.t >= 1 + count * 1.5) this.next(storms[this.hits]!);
        return;
      }
      case 'sling':
        this.sling(dt, p, harm);
        return;
      case 'bare':
        if (this.t >= this.bareFor) {
          this.step = 0;
          this.enter('calm');
        }
        return;
      default:
        this.enter('calm');
    }
  }

  private markUnder(p: P3): void {
    const s = this.under(p, 3.5) ?? this.refuge(p.x, p.z);
    if (s.marked >= 0 || s.gone) return;
    s.marked = 0;
    this.events.push('mark');
  }

  private sling(dt: number, p: P3, harm: (dx: number, dz: number, k: number) => void): void {
    const c = duelConfig.rock, b = this.boss;
    if (!this.rock) {
      this.volleys = 0;
      this.rock = { x: b.x, y: b.y + 1.4, z: b.z, stage: 'windup', t: 0, from: { x: 0, y: 0, z: 0 }, speed: c.speed };
      this.events.push('windup');
    }
    const r = this.rock;
    r.t += dt;
    if (r.stage === 'windup') {
      // Swung round the beast, faster and faster, and let go from behind it.
      const u = Math.min(1, r.t / c.windup), a = Math.atan2(b.x - p.x, b.z - p.z) - (1 - u * u) * TAU * 1.2;
      const reach = 3.4 + 0.9 * u;
      r.x = b.x + Math.sin(a) * reach;
      r.z = b.z + Math.cos(a) * reach;
      r.y = b.y + 1.2 + 3 * u * u;
      if (u >= 1) this.throwRock(r, c.speed + c.faster * this.volleys);
      return;
    }
    const to = r.stage === 'in' ? { x: p.x, y: p.y + 1, z: p.z } : { x: b.x, y: b.y + 0.6, z: b.z };
    const dx = to.x - r.x, dy = to.y - r.y, dz = to.z - r.z, d = Math.hypot(dx, dy, dz), step = r.speed * dt;
    if (d > step) {
      r.x += (dx / d) * step;
      r.y += (dy / d) * step;
      r.z += (dz / d) * step;
    }
    if (r.stage === 'in') {
      if (d - step > c.harm) return;
      harm(dx || p.x - b.x, dz || p.z - b.z, 1.2);
      this.rock = null;
      this.step = 0;
      this.enter('calm');
      return;
    }
    if (d - step > 2.4) return;
    if (this.volleys > this.hits) {
      this.rock = null;
      this.enter('bare');
      this.events.push('broken');
    } else {
      this.events.push('volley');
      // Caught in the field and swung again, straight away.
      Object.assign(r, { stage: 'windup', t: c.windup * c.again });
    }
  }

  private throwRock(r: Rock, speed: number): void {
    Object.assign(r, { stage: 'in', t: 0, speed, from: { x: r.x, y: r.y, z: r.z } });
    this.events.push('throw');
  }

  // ---------------------------------------------------------------- act three

  private startGiant(): void {
    this.act = 'giant';
    this.clock = 0;
    this.hits = 0;
    this.heat = 0;
    this.rock = null;
    this.ripples.length = 0;
    this.shields = duelConfig.shields;
    this.giant = this.shoved = 0;
    this.giantTime = duelConfig.giant.first;
    Object.assign(this.boss, { x: 0, y: 2.6, z: 0 });
    for (const s of this.slabs) s.marked = -1;
    if (this.slabs.every((s) => s.gone)) for (const s of this.slabs) s.gone = false;
    this.enter('call');
    this.events.push('giant');
  }

  private fallGiant(dt: number, p: P3, harm: (dx: number, dz: number, k: number) => void): void {
    const g = duelConfig.giant, b = this.boss, before = this.giantTime * (1 - this.giant);
    b.yaw += wrap(Math.atan2(p.x, p.z) - b.yaw) * Math.min(1, dt * 3);
    this.glide(0, 2.2 + 0.25 * Math.sin(this.clock * 6), 0, dt, 2);
    if (this.shoved > 0) {
      this.shoved -= g.slip * dt;
      if (this.shoved > 0) return;
      this.shoved = 0;
      this.heat = 0.7;
      this.events.push('giant-slip');
    }
    this.giant = Math.min(1, this.giant + dt / this.giantTime);
    const left = this.giantTime * (1 - this.giant);
    if (before > g.open && left <= g.open) this.events.push('giant-near');
    if (left > 0) return;
    harm(p.x, p.z, 1.5);
    this.giant = 0;
    this.giantTime = g.again;
  }

  // ---------------------------------------------------------------- shared

  private runRipples(dt: number, p: P3 & { grounded: boolean }, harm: (dx: number, dz: number, k: number) => void): void {
    const w = duelConfig.wave;
    for (const r of this.ripples) {
      r.r += w.speed * dt;
      if (r.spent || Math.abs(Math.hypot(p.x - r.x, p.z - r.z) - r.r) > w.width) continue;
      // In orbit every slab has its own height: being off your feet is what counts.
      const low = this.act === 'field' ? p.grounded || !!this.under(p, w.clear) : p.y < w.clear;
      if (!low) continue;
      r.spent = true;
      harm(p.x - r.x, p.z - r.z, 0.95);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) if (this.ripples[i]!.r > 18) this.ripples.splice(i, 1);
  }

  private moveSlabs(dt: number): void {
    const o = duelConfig.orbit, d = duelConfig.drop;
    for (const s of this.slabs) {
      if (this.act === 'field') s.angle += o.spin * this.spin * dt;
      if (s.marked < 0) continue;
      const before = s.marked;
      s.marked += dt;
      if (before < d.warn && s.marked >= d.warn) {
        s.gone = true;
        this.events.push('drop');
      }
      if (s.marked >= d.warn + d.away) {
        s.gone = false;
        s.marked = -1;
      }
    }
    this.placeSlabs();
  }

  private placeSlabs(): void {
    const o = duelConfig.orbit;
    for (const s of this.slabs) {
      s.x = Math.sin(s.angle) * o.radius;
      s.z = Math.cos(s.angle) * o.radius;
      // A slab that dropped is out of reach (and out of the way) until it is back.
      s.top = s.gone ? -60 : s.height + 0.16 * Math.sin(this.clock * 0.9 + s.height * 7);
    }
  }

  private glide(x: number, y: number, z: number, dt: number, rate: number): void {
    const k = 1 - Math.exp(-rate * dt), b = this.boss;
    b.x += (x - b.x) * k;
    b.y += (y - b.y) * k;
    b.z += (z - b.z) * k;
  }

  /** An attack is over: the last of the list tires it out. */
  private finish(): void {
    this.enter(this.step % hunts[this.hits]!.length === 0 ? 'stuck' : 'prowl');
  }

  private next(list: readonly Move[]): void {
    const move = list[this.step % list.length]!;
    this.step++;
    this.enter(move);
  }

  private enter(move: Move): void {
    this.move = move;
    this.t = 0;
    this.strikes = 0;
    this.aim.locked = false;
    if (move === 'stuck') {
      this.stuckFor = duelConfig.stuck;
      this.events.push('stuck');
    }
    if (move === 'bare') this.bareFor = duelConfig.bare;
    if (move === 'reel') this.step = 0;
  }

  private angle(s: Sight, to: P3): number {
    const x = to.x - s.from.x, y = to.y - s.from.y, z = to.z - s.from.z, d = Math.hypot(x, y, z) || 1;
    return Math.acos(Math.max(-1, Math.min(1, (x * s.dir.x + y * s.dir.y + z * s.dir.z) / d)));
  }

  /** How far the line of sight passes from a point (m); far if it is behind. */
  private near(s: Sight, to: P3): number {
    const x = to.x - s.from.x, y = to.y - s.from.y, z = to.z - s.from.z;
    const along = x * s.dir.x + y * s.dir.y + z * s.dir.z;
    return along < 0 ? 99 : Math.hypot(x - s.dir.x * along, y - s.dir.y * along, z - s.dir.z * along);
  }
}
