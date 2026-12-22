import type { SoundCue } from '../audio/sounds.ts';
import { type RoverState, type RoverWorld, newRover, roverConfig, roverTilt, stepRover } from '../vehicle/roverPhysics.ts';
import { RoverModel } from '../vehicle/RoverModel.ts';
import { moveLongCollider, movingSphereCollider, overlapsAny } from '../world/collision.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { embers, overEmbers, tunnelLimits } from '../world/vesperLand.ts';

export interface FieldRoverMods { hop: boolean; drive: boolean; tuned: boolean }

/**
 * The rover LUNA-1 brings to Véspera once the colony stands. Same body and
 * same driving as the one on the Moon, under this planet's gravity. It waits
 * by the arch on every visit, so it can never be lost.
 */
export class FieldRover {
  readonly model = new RoverModel();
  driving = false;
  private readonly rover: RoverState;
  private readonly body = movingSphereCollider('field-rover', 1.28);
  private readonly world: RoverWorld;
  private readonly sound: (cue: SoundCue) => void;
  private look = 0;

  constructor(world: RoverWorld, spot: { x: number; z: number; yaw: number }, sound: (cue: SoundCue) => void) {
    this.world = world;
    this.sound = sound;
    this.rover = newRover(spot.x, spot.z, spot.yaw, world);
    this.model.setStuck(false);
    this.model.setDriver(false);
    this.model.pilot.seedSuit.setStage(2);
    this.park();
  }

  get solid() { return this.body; }
  get x() { return this.rover.x; }
  get z() { return this.rover.z; }
  get y() { return this.rover.y; }
  get focus() { return { x: this.rover.x, y: this.rover.y + 0.6, z: this.rover.z }; }
  get soundFrame() { return { speed: this.rover.speed, airborne: !this.rover.grounded }; }

  near(p: { x: number; y: number; z: number }): boolean {
    return Math.hypot(p.x - this.rover.x, p.z - this.rover.z) < 3.4 && Math.abs(p.y - this.rover.y) < 2.5;
  }

  private park(): void {
    moveLongCollider(this.body, this.rover.x, this.driving ? -1000 : this.rover.y + 1, this.rover.z, this.rover.yaw, 0.68);
  }

  enter(): void {
    this.driving = true;
    this.model.setDriver(true);
    this.park();
    this.sound('rover-on');
  }

  exit(actor: PlayerController): void {
    const r = this.rover;
    const left = [-Math.cos(r.yaw), Math.sin(r.yaw)] as const, back = [-Math.sin(r.yaw), -Math.cos(r.yaw)] as const;
    let out: readonly [number, number] = left;
    for (const side of [left, [-left[0], -left[1]] as const, back]) {
      const x = r.x + side[0] * 2.6, z = r.z + side[1] * 2.6, ground = this.world.heightAt(x, z);
      if (Math.abs(ground - r.y) < 1.6 && !overEmbers(x, z) && !overlapsAny(x, ground + 0.9, z, 0.5, this.world.obstacles)) { out = side; break; }
    }
    if (r.grounded) r.speed = 0;
    this.driving = false;
    this.model.setDriver(false);
    actor.leaveVehicle(r.x + out[0] * 2.6, r.z + out[1] * 2.6, r.y, r.vy);
    actor.facing = r.yaw;
    this.park();
    this.sound('rover-off');
  }

  /** One fixed step; `actor` rides along while driving. */
  step(dt: number, actor: PlayerController, throttle: number, steer: number, hop: boolean, run: boolean, mods: FieldRoverMods): void {
    const r = this.rover;
    if (!this.driving && r.grounded && r.speed === 0) return;
    const before = { x: r.x, z: r.z }, jump = this.driving && hop && mods.hop && r.grounded;
    if (jump) this.sound('pulse-jump');
    stepRover(r, dt, this.driving ? { throttle, steer, hop: jump, boost: run && throttle > 0 && mods.drive, tune: mods.tuned ? 1.25 : 1 } : { throttle: 0, steer: 0 }, this.world);
    const walls = tunnelLimits(r.x, r.z, r.y, 1.7);
    if (walls && walls.x !== r.x) {
      r.x = walls.x;
      r.speed *= 0.985;
    }
    // Embers never swallow it: the heat kicks it out with enough speed to reach a bank.
    if (overEmbers(r.x, r.z) && r.y < embers.level + 0.5) {
      r.y = embers.level + 0.5;
      r.vy = 6.6;
      r.grounded = false;
      r.speed = (Math.sign(r.speed) || 1) * Math.max(9, Math.abs(r.speed));
      this.sound('warning');
    }
    if (r.landed > 1.5) this.sound('land');
    if (this.driving && r.bumped && Math.abs(r.speed) > 0.5) this.sound('push-hit');
    this.model.spinWheels(Math.hypot(r.x - before.x, r.z - before.z) * Math.sign(r.speed));
    if (this.driving) {
      actor.teleport(r.x, r.z);
      actor.position.y = actor.previousPosition.y = r.y;
      actor.facing = r.yaw;
    } else this.park();
  }

  /** The camera drifts behind the rover unless the player is looking around. */
  follow(dt: number, rig: { yaw: number }, moved: boolean): void {
    this.look = moved ? 1.6 : Math.max(0, this.look - dt);
    if (this.look || this.rover.speed < 2) return;
    const a = this.rover.yaw + Math.PI - rig.yaw;
    rig.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-3.2 * dt));
  }

  draw(mods: FieldRoverMods): void {
    const r = this.rover, tilt = roverTilt(r, this.world.heightAt);
    this.model.setModules(mods.hop, mods.drive, r.speed > roverConfig.maxForward * (mods.tuned ? 1.25 : 1) + 0.1);
    // Beside a cliff the four samples straddle it: never stand the body on end.
    const tame = (v: number): number => Math.max(-0.75, Math.min(0.75, v));
    this.model.setPose(r.x, r.y, r.z, r.yaw, tame(tilt.pitch), tame(tilt.roll));
  }
}
