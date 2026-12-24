/**
 * When wild creatures fight back (rules only; GAME_DESIGN §13, DECISIONS 19/12).
 *
 * Moonhold is cozy: nothing ever kills the astronaut. But a hit that costs
 * nothing teaches nothing, so an angry Saltador lunges at you. It telegraphs
 * first (crouches, eyes go red), you can step aside or Pulse it, and if it
 * connects it knocks you back and punctures the suit: you lose air. Run out
 * and the usual blackout happens (wake up at the base, minus half the raw
 * materials). The Pedrisco is timid and never attacks.
 *
 * What makes a Saltador angry:
 *  - being hit by the Pulsador without being stunned (it was provoked);
 *  - the night: wild Saltadores that come close get territorial.
 */
import type { Temperament } from './species.ts';

export const aggressionConfig = {
  /** Seconds a provoked Saltador stays angry. */
  provokedSeconds: 14,
  /** At night, a wild Saltador this close to you gets angry on its own. */
  nightRange: 7,
  /** It lunges from this far (m). */
  lungeRange: 6.5,
  /** Crouch with red eyes before the lunge (the tell; s). */
  windup: 0.6,
  /** Horizontal speed of the lunge once off the ground (m/s). */
  lungeSpeed: 6,
  /** The hit lands if it gets this close (centre to centre, m). */
  reach: 1.25,
  /** Air lost per hit, in seconds of walking (the tank is 300, 480 upgraded). */
  airLoss: 15,
  /** A scrape costs half a direct hit. No further cost until the bodies separate. */
  contactLoss: 10,
  /** Knock-back given to the astronaut (m/s, horizontal / up). */
  knockBack: 5.5,
  knockUp: 0.65,
  /** After a lunge (hit or miss) it backs off this long before the next one. */
  cooldown: 3.5,
  /** Hits in a row before it calms down and leaves you alone. */
  hitsToCalm: 3,
} as const;

export interface Anger {
  /** Seconds of anger left (0 = calm). Night anger is refreshed every step. */
  seconds: number;
  /** Seconds before it can lunge again. */
  cooldown: number;
  /** Hits landed since it got angry. */
  hits: number;
}

export function newAnger(): Anger {
  return { seconds: 0, cooldown: 0, hits: 0 };
}

/** Only the curious ones fight back; the timid run away. */
export function canFight(temperament: Temperament): boolean {
  return temperament === 'curious';
}

/** Pulsed without being stunned: angry for a while (if it is the fighting kind). */
export function provoke(a: Anger, temperament: Temperament): void {
  if (!canFight(temperament)) return;
  a.hits = 0;
  a.seconds = Math.max(a.seconds, aggressionConfig.provokedSeconds);
}

/** One step: timers, plus the night making close ones territorial. */
export function tickAnger(a: Anger, dt: number, temperament: Temperament, night: boolean, toPlayer: number): void {
  const c = aggressionConfig;
  a.cooldown = Math.max(0, a.cooldown - dt);
  a.seconds = Math.max(0, a.seconds - dt);
  if (night && canFight(temperament) && toPlayer < c.nightRange && a.hits < c.hitsToCalm) a.seconds = Math.max(a.seconds, 1);
  // Calmed down after enough hits: it stays calm until you have walked away.
  if (a.seconds <= 0 && toPlayer > c.nightRange * 2) a.hits = 0;
}

export function isAngry(a: Readonly<Anger>): boolean {
  return a.seconds > 0;
}

/** Ready to lunge now (angry, rested, in range). */
export function wantsLunge(a: Readonly<Anger>, toPlayer: number): boolean {
  return isAngry(a) && a.cooldown <= 0 && toPlayer <= aggressionConfig.lungeRange && toPlayer > 0.4;
}

/** The lunge ended (it hit or it missed): back off; enough hits and it calms down. */
export function afterLunge(a: Anger, hit: boolean): void {
  a.cooldown = aggressionConfig.cooldown;
  if (!hit) return;
  a.hits++;
  if (a.hits >= aggressionConfig.hitsToCalm) a.seconds = 0;
}
