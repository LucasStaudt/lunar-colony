import { type CollisionWorld, type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { playerConfig } from '../player/PlayerConfig.ts';

/**
 * A rescued survivor walking on her own (M7). Uses the same kinematic
 * controller as the player, driven by a tiny state machine instead of input:
 * follow at a comfortable distance, hop over small obstacles, stop and wait
 * if the player runs off, or walk to a spot and stand there.
 */
export type SurvivorMode = 'trapped' | 'following' | 'waiting' | 'walking' | 'idle';

export const survivorConfig = {
  /** Stops this close to the player. */
  followDistance: 3.2,
  /** Runs when farther than this. */
  runDistance: 7,
  /** Too far: stops and calls out. */
  waitDistance: 26,
  /** Starts following again when the player is back within this. */
  resumeDistance: 11,
  /** No progress for this long while trying to move → hop. */
  stuckSeconds: 0.45,
  arriveDistance: 0.7,
} as const;

export interface SurvivorEvents {
  /** Just switched to waiting (Game shows the call-out). */
  startedWaiting: boolean;
  /** Reached the spot given to walkTo(). */
  arrived: boolean;
}

export class Survivor {
  readonly controller: PlayerController;
  mode: SurvivorMode = 'trapped';
  private target = { x: 0, z: 0 };
  private stuckTimer = 0;
  private jumpHold = 0;
  private readonly lastPos = { x: 0, z: 0 };
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };

  /** `speedScale` < 1 for someone hurt (Valentina's ankle). */
  constructor(x: number, z: number, facing: number, world: CollisionWorld, speedScale = 1) {
    this.controller = new PlayerController(
      { ...playerConfig, walkSpeed: playerConfig.walkSpeed * speedScale, runSpeed: playerConfig.runSpeed * speedScale, spawn: { x, z, facing } },
      world,
    );
    this.lastPos.x = x;
    this.lastPos.z = z;
  }

  get position(): Readonly<{ x: number; y: number; z: number }> {
    return this.controller.position;
  }

  /** Steps out of the pod at (x, z) and starts following. */
  release(x: number, z: number, facing: number): void {
    const c = this.controller;
    c.teleport(x, z);
    c.facing = facing;
    this.lastPos.x = x;
    this.lastPos.z = z;
    this.mode = 'following';
  }

  /** Loading a save: stand at (x, z) in the given mode, no animation. */
  place(x: number, z: number, mode: Exclude<SurvivorMode, 'trapped'>, facing = 0): void {
    this.controller.teleport(x, z);
    this.controller.facing = facing;
    this.lastPos.x = x;
    this.lastPos.z = z;
    this.mode = mode === 'walking' ? 'idle' : mode;
  }

  follow(): void {
    this.mode = 'following';
  }

  walkTo(x: number, z: number): void {
    this.target = { x, z };
    this.mode = 'walking';
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number): SurvivorEvents {
    const events: SurvivorEvents = { startedWaiting: false, arrived: false };
    if (this.mode === 'trapped') return events;
    const c = this.controller;
    const p = c.position;
    const toPlayer = Math.hypot(playerX - p.x, playerZ - p.z);
    let goalX = p.x;
    let goalZ = p.z;
    let stopAt = 0;

    if (this.mode === 'following') {
      if (toPlayer > survivorConfig.waitDistance) {
        this.mode = 'waiting';
        events.startedWaiting = true;
      } else {
        goalX = playerX;
        goalZ = playerZ;
        stopAt = survivorConfig.followDistance;
      }
    } else if (this.mode === 'waiting') {
      if (toPlayer < survivorConfig.resumeDistance) this.mode = 'following';
    } else if (this.mode === 'walking') {
      goalX = this.target.x;
      goalZ = this.target.z;
      stopAt = survivorConfig.arriveDistance;
    }

    const dx = goalX - p.x;
    const dz = goalZ - p.z;
    const d = Math.hypot(dx, dz);
    const moving = (this.mode === 'following' || this.mode === 'walking') && d > stopAt;
    const intent = this.intent;
    intent.moveX = moving ? dx / d : 0;
    intent.moveZ = moving ? dz / d : 0;
    intent.run = moving && d > survivorConfig.runDistance;

    // Hop when walking into something (rocks, the trench lip...).
    this.stuckTimer = moving ? this.stuckTimer + dt : 0;
    intent.jumpPressed = false;
    if (this.stuckTimer >= survivorConfig.stuckSeconds) {
      const progressed = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z);
      this.lastPos.x = p.x;
      this.lastPos.z = p.z;
      this.stuckTimer = 0;
      if (progressed < 0.35 && c.grounded) {
        intent.jumpPressed = true;
        this.jumpHold = 0.35;
      }
    }
    this.jumpHold = Math.max(0, this.jumpHold - dt);
    intent.jumpHeld = this.jumpHold > 0;
    c.fixedUpdate(dt, intent);

    if (this.mode === 'walking' && Math.hypot(this.target.x - p.x, this.target.z - p.z) <= survivorConfig.arriveDistance) {
      this.mode = 'idle';
      events.arrived = true;
    }
    // Standing around: look at the player when they come close.
    if ((this.mode === 'idle' || this.mode === 'waiting') && toPlayer < 9) c.facing = Math.atan2(playerX - p.x, playerZ - p.z);
    return events;
  }
}
