import { type CapsuleCollider, type ColumnCollider, resolveSphere } from '../world/collision.ts';

/**
 * The Base Collins rover (rules only, no rendering). Arcade driving: it
 * hugs climbs and ripples, and off a real ridge it flies for about a second.
 * Pure: tested in tests/rover.test.ts.
 */
export const roverConfig = {
  /** m/s² of throttle, and of braking when pushing against the motion. */
  accel: 14,
  brake: 28,
  /** Top speeds (m/s). */
  maxForward: 22,
  maxReverse: 6,
  /** Rolling drag (fraction of speed lost per second with no throttle). */
  drag: 1.15,
  /** Steering (rad/s) at full speed; less when slow, none when stopped. */
  turnRate: 2.05,
  /**
   * What pulls the rover down (m/s²). Not the Moon's 1.62: at 22 m/s every ripple
   * became a flight of up to six seconds with the wheels off the ground (playtest 24/12).
   * Its downward thrusters are the excuse; the astronaut keeps lunar gravity.
   */
  gravity: 9,
  /** Fastest it can be thrown up by a crest (m/s). */
  launch: 2.4,
  /** The same two on other worlds, where the pull is at least this. */
  farGravity: 4,
  farLaunch: 3.2,
  /** Climbing speed the suspension swallows before a crest can throw it (m/s). */
  absorb: 1.2,
  /** The suspension keeps the wheels down over drops smaller than this (m). */
  stick: 0.5,
  /** Share of the steering, and of the throttle, that still works in the air. */
  airSteer: 0.8,
  airThrottle: 0.35,
  /** Body as a sphere for collisions (m). */
  radius: 1.5,
  /** A hit slows it to this fraction. */
  bumpKeep: 0.35,
} as const;

export interface RoverState {
  x: number;
  y: number;
  z: number;
  /** Heading: forward = (sin yaw, cos yaw). */
  yaw: number;
  /** Signed speed along the heading (m/s). */
  speed: number;
  /** Vertical speed (m/s). */
  vy: number;
  grounded: boolean;
  /** Landing speed of this step (for dust and shake); 0 if it did not land. */
  landed: number;
  /** True if it bumped into something this step. */
  bumped: boolean;
}

export interface RoverWorld {
  heightAt(x: number, z: number): number;
  /** Everything hard: rocks, buildings, people. (Soft things, crates and creatures, are shoved by the caller.) */
  obstacles: readonly CapsuleCollider[];
  /** Flat-topped columns (the mesa, the LUNA-3 boulder): walls to the rover. */
  columns?: readonly ColumnCollider[];
  boundsRadius: number;
  /** Other worlds: their own pull, and cliffs the wheels cannot take. */
  gravity?: number;
  steepLimit?: number;
}

export interface RoverInput {
  /** -1 (back) .. 1 (forward). */
  throttle: number;
  boost?:boolean;
  /** Top speed multiplier earned on Véspera. */
  tune?:number;
  hop?:boolean;
  /** -1 (left) .. 1 (right), from the driver's seat. */
  steer: number;
}

export function newRover(x: number, z: number, yaw: number, world: RoverWorld): RoverState {
  return { x, y: world.heightAt(x, z), z, yaw, speed: 0, vy: 0, grounded: true, landed: 0, bumped: false };
}

const scratchV = { x: 0, y: 0, z: 0 };
const scratchP = { x: 0, y: 0, z: 0 };

export function stepRover(r: RoverState, dt: number, input: RoverInput, world: RoverWorld): void {
  const c = roverConfig, top = c.maxForward * (input.tune ?? 1);
  r.landed = 0;
  r.bumped = false;

  // Full grip with the wheels down; in the air the thrusters still turn it, with less push.
  const wheels = r.grounded;
  {
    const previousSpeed=r.speed;
    const t = Math.max(-1, Math.min(1, input.throttle));
    if (t !== 0 && Math.sign(t) !== Math.sign(r.speed) && Math.abs(r.speed) > 0.2) {
      r.speed += Math.sign(t) * c.brake * dt * (wheels ? 1 : c.airThrottle);
    } else {
      r.speed += t*c.accel*dt*(input.boost&&t>0?1.5:1)*(wheels?1:c.airThrottle);
    }
    if (t === 0 && wheels) r.speed *= Math.max(0, 1 - c.drag * dt);
    if (Math.abs(r.speed) < 0.05 && t === 0) r.speed = 0;
    r.speed = Math.max(-c.maxReverse, Math.min(input.boost?top*1.5:Math.max(top,previousSpeed-9*dt),r.speed));
    // Steering scales with speed and flips in reverse, like a real car.
    const grip = Math.min(1, Math.abs(r.speed) / 4) * Math.sign(r.speed);
    // +steer = right. Yaw grows towards +X, which is the driver's LEFT
    // (forward +Z, up +Y), so right turns lower the yaw.
    r.yaw -= Math.max(-1, Math.min(1, input.steer)) * c.turnRate * grip * (wheels ? 1 : c.airSteer) * dt;
  }

  const prevGround = world.heightAt(r.x, r.z);
  if (world.steepLimit !== undefined && r.speed !== 0) {
    const way = Math.sign(r.speed), probe = 1.4 + Math.abs(r.speed) * dt;
    const ahead = world.heightAt(r.x + Math.sin(r.yaw) * way * probe, r.z + Math.cos(r.yaw) * way * probe);
    if (ahead - r.y > world.steepLimit * probe) {
      r.speed *= -c.bumpKeep * 0.5;
      r.bumped = true;
    }
  }
  r.x += Math.sin(r.yaw) * r.speed * dt;
  r.z += Math.cos(r.yaw) * r.speed * dt;

  // Bump into rocks and buildings: pushed out, most of the speed lost.
  scratchP.x = r.x;
  scratchP.y = r.y + c.radius * 0.7;
  scratchP.z = r.z;
  scratchV.x = Math.sin(r.yaw) * r.speed;
  scratchV.y = 0;
  scratchV.z = Math.cos(r.yaw) * r.speed;
  if (resolveSphere(scratchP, scratchV, c.radius, world.obstacles, null, 0)) {
    r.x = scratchP.x;
    r.z = scratchP.z;
    r.speed *= c.bumpKeep;
    r.bumped = true;
  }
  if (world.columns && pushOutOfColumns(r, world.columns)) {
    r.speed *= c.bumpKeep;
    r.bumped = true;
  }

  // Stay inside the world.
  const d = Math.hypot(r.x, r.z);
  const max = world.boundsRadius - c.radius;
  if (d > max) {
    r.x *= max / d;
    r.z *= max / d;
    r.speed *= c.bumpKeep;
    r.bumped = true;
  }

  // Véspera and Nívea were laid out around longer jumps (the embers): they keep more of them.
  const away = world.gravity !== undefined, launch = away ? c.farLaunch : c.launch, absorb = away ? 0 : c.absorb;
  const pull = away ? Math.max(world.gravity!, c.farGravity) : c.gravity;
  // The hop keeps its old height whatever pulls it down, so it is just quicker.
  const hopping = !!input.hop && wheels && r.y <= prevGround + 0.001;
  if (hopping) r.vy = 1.85 * Math.sqrt(pull / (world.gravity ?? 1.62));
  // Vertical: ballistic in the air, glued to the ground while it climbs.
  const ground = world.heightAt(r.x, r.z);
  const slope = (ground - prevGround) / dt;
  r.vy -= pull * dt;
  r.y += r.vy * dt;
  const drop = r.y - ground;
  if (drop <= 0 || (wheels && !hopping && drop < c.stick && r.vy < launch * 0.6)) {
    // A real fall (not just following a slope down) counts as a landing.
    if (!wheels && r.vy < -1) r.landed = -r.vy;
    r.y = ground;
    // Climbing gives upward speed; over a crest it carries the rover off the ground.
    r.vy = Math.min(launch, Math.max(0, slope - absorb));
    r.grounded = true;
  } else {
    r.grounded = false;
  }
}

/** Columns are walls up to their top: pushed out sideways. True if it hit one. */
function pushOutOfColumns(r: RoverState, columns: readonly ColumnCollider[]): boolean {
  const reach = roverConfig.radius * 0.8;
  let hit = false;
  for (const col of columns) {
    if (r.y >= col.top - 0.2) continue;
    const dx = r.x - col.x;
    const dz = r.z - col.z;
    const min = col.radius + reach;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 0.0001;
    const nx = d2 > 0 ? dx / d : -Math.sin(r.yaw);
    const nz = d2 > 0 ? dz / d : -Math.cos(r.yaw);
    r.x = col.x + nx * min;
    r.z = col.z + nz * min;
    hit = true;
  }
  return hit;
}

/** Pitch and roll (radians) of the body from the ground under it, for looks. */
export function roverTilt(r: Readonly<RoverState>, heightAt: (x: number, z: number) => number): { pitch: number; roll: number } {
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  const half = 1.3;
  const front = heightAt(r.x + fx * half, r.z + fz * half);
  const back = heightAt(r.x - fx * half, r.z - fz * half);
  const right = heightAt(r.x + fz * 0.9, r.z - fx * 0.9);
  const left = heightAt(r.x - fz * 0.9, r.z + fx * 0.9);
  return { pitch: Math.atan2(back - front, half * 2), roll: Math.atan2(right - left, 1.8) };
}
