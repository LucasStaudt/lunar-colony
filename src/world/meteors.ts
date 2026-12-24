/**
 * Meteor showers from the broken Earth (rules only; author's idea, 30/11/2026).
 * Every so often a shower of Earth debris falls around the player: a radio
 * warning, then impacts announced by a ground marker a moment before, and
 * fragments of Earth material left behind (iron, sometimes scrap) to collect.
 * Pure and deterministic given `random`: tested in tests/meteors.test.ts.
 */
export const meteorConfig = {
  /** First shower this long after the meteor clock starts (reaching the base). */
  firstDelay: 95,
  /** Then one every [min, max] seconds. */
  gap: [240, 360] as const,
  /** Radio warning this long before the first impact. */
  warning: 8,
  /** The very first time the radio line lasts 2 s and the sky must answer at once. */
  firstWarning: 3.2,
  /** Impacts spread over this many seconds. */
  duration: 16,
  /** Impacts per shower [min, max]. */
  impacts: [7, 11] as const,
  /** Distance of impacts from the player [min, max] (m). */
  ring: [8, 42] as const,
  /** Never closer than this to the base centre (no damage to the base yet). */
  baseClear: 24,
  /** The ground marker shows this long before the hit (time to step aside). */
  markerLead: 1.8,
  /** Most fragments lying around at once (oldest go first). */
  fragmentsMax: 14,
  /** Iron per fragment [min, max], and the chance of a bit of scrap too. */
  iron: [1, 2] as const,
  scrapChance: 0.3,
  /** Within this distance an impact shoves the player. */
  pushRadius: 4.5,
} as const;

export interface Impact {
  x: number;
  z: number;
  /** Seconds after the shower starts. */
  at: number;
  marked: boolean;
}

export interface Fragment {
  id: number;
  x: number;
  z: number;
  iron: number;
  scrap: number;
}

export interface MeteorState {
  /** Seconds until the next shower's warning. */
  untilNext: number;
  phase: 'idle' | 'warning' | 'falling';
  /** Seconds into the current phase. */
  phaseTime: number;
  impacts: Impact[];
  fragments: Fragment[];
  nextFragmentId: number;
  /** Nobody has seen a shower yet: short warning. */
  first?: boolean;
}

export const warningTime = (s: MeteorState): number => (s.first ? meteorConfig.firstWarning : meteorConfig.warning);

export type MeteorEvent =
  | { type: 'warning' }
  | { type: 'start' }
  | { type: 'marker'; impact: Impact }
  | { type: 'impact'; impact: Impact; fragment: Fragment }
  | { type: 'end' };

/** Where things may land: inside the world and not inside a rock or a building. */
export interface ShowerArea {
  baseX: number;
  baseZ: number;
  boundsRadius: number;
  forward?: () => {x:number; z:number};
  isFree(x: number, z: number): boolean;
}

export function newMeteorState(): MeteorState {
  return { untilNext: meteorConfig.firstDelay, phase: 'idle', phaseTime: 0, impacts: [], fragments: [], nextFragmentId: 1 };
}

const between = (random: () => number, [min, max]: readonly [number, number]): number => min + random() * (max - min);

/** Impact spots and times around (px, pz). Spots failing the area checks are skipped. */
export function planShower(px: number, pz: number, area: ShowerArea, random: () => number): Impact[] {
  const c = meteorConfig;
  const count = Math.round(between(random, c.impacts));
  const impacts: Impact[] = [];
  const view=area.forward?.();
  for (let tries = 0; impacts.length < count && tries < count * 8; tries++) {
    const a = view && impacts.length < count*.6 && tries < count*3
      ? Math.atan2(view.x,view.z)+(random()-.5)*1.25 : random()*Math.PI*2;
    const r = between(random, c.ring);
    const x = px + Math.sin(a) * r;
    const z = pz + Math.cos(a) * r;
    if (Math.hypot(x - area.baseX, z - area.baseZ) < c.baseClear || Math.hypot(x+15,z-24)<19) continue;
    if (Math.hypot(x, z) > area.boundsRadius - 3) continue;
    if (!area.isFree(x, z)) continue;
    impacts.push({ x, z, at: c.markerLead + random() * c.duration, marked: false });
  }
  impacts.sort((p, q) => p.at - q.at);
  const opening = impacts[0];
  if (!opening) return impacts;
  // No dead time: the first marker shows the moment the shower starts...
  const early = opening.at - c.markerLead;
  for (const i of impacts) i.at = i === opening ? c.markerLead : i.at - early;
  // ...and that first hit is one the player is already looking at.
  if (view) {
    const facing = Math.atan2(view.x, view.z);
    const score = (i: Impact): number => {
      const off = Math.atan2(i.x - px, i.z - pz) - facing;
      return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * 25 + Math.abs(Math.hypot(i.x - px, i.z - pz) - 18);
    };
    const best = impacts.reduce((a, b) => (score(b) < score(a) ? b : a));
    const { x, z } = opening;
    opening.x = best.x;
    opening.z = best.z;
    if (best !== opening) {
      best.x = x;
      best.z = z;
    }
  }
  return impacts;
}

/** What an impact leaves. Adds it to the state, dropping the oldest past the cap. */
export function addFragment(state: MeteorState, x: number, z: number, random: () => number): Fragment {
  const c = meteorConfig;
  const fragment: Fragment = {
    id: state.nextFragmentId++,
    x,
    z,
    iron: Math.round(between(random, c.iron)),
    scrap: random() < c.scrapChance ? 1 : 0,
  };
  state.fragments.push(fragment);
  while (state.fragments.length > c.fragmentsMax) state.fragments.shift();
  return fragment;
}

export function removeFragment(state: MeteorState, id: number): Fragment | undefined {
  const i = state.fragments.findIndex((f) => f.id === id);
  return i < 0 ? undefined : state.fragments.splice(i, 1)[0];
}

/**
 * One step. `active` = the meteor clock runs (after reaching the base).
 * `px, pz` = where the player is when a shower begins (it falls around them).
 */
export function tickMeteors(s: MeteorState, dt: number, active: boolean, px: number, pz: number, area: ShowerArea, random: () => number): MeteorEvent[] {
  const c = meteorConfig;
  const events: MeteorEvent[] = [];
  if (!active) return events;
  if (s.phase === 'idle') {
    s.untilNext -= dt;
    if (s.untilNext <= warningTime(s)) {
      s.phase = 'warning';
      s.phaseTime = warningTime(s) - Math.max(0, s.untilNext);
      events.push({ type: 'warning' });
    }
    return events;
  }
  s.phaseTime += dt;
  if (s.phase === 'warning') {
    if (s.phaseTime < warningTime(s)) return events;
    s.phase = 'falling';
    s.phaseTime = 0;
    s.impacts = planShower(px, pz, area, random);
    if(!s.impacts.length){
      s.phase='idle';
      s.untilNext=c.warning+8;
      return events;
    }
    events.push({ type: 'start' });
  }
  for (const impact of s.impacts) {
    if (!impact.marked && s.phaseTime >= impact.at - c.markerLead) {
      impact.marked = true;
      events.push({ type: 'marker', impact });
    }
  }
  while (s.impacts.length > 0 && s.impacts[0]!.at <= s.phaseTime) {
    const impact = s.impacts.shift()!;
    events.push({ type: 'impact', impact, fragment: addFragment(s, impact.x, impact.z, random) });
  }
  if (s.impacts.length === 0) {
    s.phase = 'idle';
    s.phaseTime = 0;
    s.untilNext = between(random, c.gap);
    events.push({ type: 'end' });
  }
  return events;
}

/**
 * Sleeping skips time: a shower due in that window still falls (quietly,
 * around the base) and leaves its fragments. Returns how many landed.
 */
export function skipMeteors(s: MeteorState, seconds: number, area: ShowerArea, random: () => number, onLand?:(impact:Impact)=>void): number {
  if(seconds<=0)return 0;
  if(s.phase==='falling'){
    const pending=s.impacts;
    s.impacts=[];s.phase='idle';s.phaseTime=0;
    for(const impact of pending){
      addFragment(s,impact.x,impact.z,random);
      onLand?.(impact);
    }
    s.untilNext=between(random,meteorConfig.gap);
    return pending.length;
  }
  if (s.phase !== 'idle') {
    s.phase = 'idle';
    s.impacts = [];
    s.untilNext = 0;
  }
  s.untilNext -= seconds;
  if (s.untilNext > 0) return 0;
  const impacts = planShower(area.baseX, area.baseZ, area, random);
  for (const i of impacts){addFragment(s,i.x,i.z,random);onLand?.(i);}
  s.untilNext = between(random, meteorConfig.gap);
  return impacts.length;
}

/** From a save: the countdown and the fragments still lying around (a shower in progress is dropped). */
export function restoreMeteors(raw: unknown): MeteorState {
  const s = newMeteorState();
  if (typeof raw !== 'object' || raw === null) return s;
  const r = raw as { untilNext?: unknown; fragments?: unknown };
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (num(r.untilNext)) s.untilNext = Math.min(meteorConfig.gap[1], Math.max(meteorConfig.warning + 5, r.untilNext));
  if (Array.isArray(r.fragments)) {
    for (const f of r.fragments.slice(-meteorConfig.fragmentsMax)) {
      if (typeof f !== 'object' || f === null) continue;
      const g = f as Partial<Fragment>;
      if (!num(g.x) || !num(g.z)) continue;
      s.fragments.push({
        id: s.nextFragmentId++,
        x: g.x,
        z: g.z,
        iron: num(g.iron) ? Math.min(5, Math.max(1, Math.round(g.iron))) : 1,
        scrap: g.scrap === 1 ? 1 : 0,
      });
    }
  }
  return s;
}

type Point = [number, number, number];

/**
 * Path of a streak far away, for the eyes only. It always ends on the ground:
 * the Moon has no air, so nothing may burst or go out in the middle of the sky
 * (23/12). The ridges hide the last stretch when there are any.
 */
export function farStreak(
  eye: { x: number; y: number; z: number },
  view: { x: number; z: number },
  count: number,
  earth: { x: number; z: number },
  heightAt: (x: number, z: number) => number,
  random: () => number = Math.random,
): { from: Point; to: Point } {
  // The first falls dead ahead; the others spread over the view.
  const side = count % 2 ? 1 : -1;
  const a = Math.atan2(view.x, view.z) + (count === 0 ? 0.04 : side * (0.1 + random() * 0.5));
  const d = 170 + random() * 70, fx = Math.sin(a), fz = Math.cos(a);
  // They sweep sideways, always from the side of the broken Earth.
  const from = Math.sign(earth.x * fz - earth.z * fx) || 1;
  const sweep = d * (0.32 + random() * 0.2) * from;
  const x = eye.x + fx * d, z = eye.z + fz * d;
  return { from: [x + fz * sweep, eye.y + d * (0.58 + random() * 0.12), z - fx * sweep], to: [x, heightAt(x, z), z] };
}
