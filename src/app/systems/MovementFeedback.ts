import type { SoundCue } from '../../audio/sounds.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { Footprints } from '../../effects/Footprints.ts';
import { astronautConfig as playerConfig } from '../../player/PlayerConfig.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';

/**
 * Turns movement into visual feedback (game-feel tiers): footsteps = small,
 * take-off = small, landing = medium (only hard landings shake), plus a dust
 * wake while sliding. Visual only: never changes the simulation.
 */
export class MovementFeedback {
  private strideDistance = 0;
  private slideSoundTime = 0;
  private leftFoot = true;
  private slideDustTimer = 0;

  private readonly player: PlayerController;
  private readonly dust: DustSystem;
  private readonly footprints: Footprints;
  private readonly cameraRig: CameraRig;
  private readonly sound: (cue: SoundCue, options?: { intensity?: number }) => void;

  constructor(player: PlayerController, dust: DustSystem, footprints: Footprints, cameraRig: CameraRig, sound: (cue: SoundCue, options?: { intensity?: number }) => void) {
    this.sound = sound;
    this.player = player;
    this.dust = dust;
    this.footprints = footprints;
    this.cameraRig = cameraRig;
  }

  /** Once per fixed step, after the player moved. */
  afterStep(wasGrounded: boolean, moved: number, running: boolean): void {
    const player = this.player;
    const p = player.position;
    if (player.landingSpeed > 0.5) {
      const impact = player.landingSpeed;
      this.dust.crown(p.x, p.y, p.z, impact);
      this.stampPair();
      this.sound('land', { intensity: Math.min(1, (impact - 0.5) / 7) });
      if (impact > 2.5) this.cameraRig.addTrauma(Math.min(0.5, (impact - 2.5) * 0.18 + 0.2));
    }
    if (wasGrounded && !player.grounded && player.velocity.y > 0) {
      this.dust.burst(p.x, p.y, p.z, 10, 1.2, 0.6);
      this.stampPair();
      this.sound('takeoff');
    }
    if (player.grounded && moved > 0 && !player.sliding) {
      this.strideDistance += moved;
      const stride = running ? 1.05 : 0.8;
      if (this.strideDistance >= stride) {
        this.strideDistance -= stride;
        this.stamp(this.leftFoot);
        this.sound('step',{intensity:running?1:.64});
        // Kick from the boot that just pushed off, backwards against the motion.
        const v = player.velocity;
        const f = player.facing;
        const side = this.leftFoot ? -0.13 : 0.13;
        this.dust.kick(p.x + Math.cos(f) * side, p.y, p.z - Math.sin(f) * side, v.x, v.z, Math.hypot(v.x, v.z));
        this.leftFoot = !this.leftFoot;
      }
    }
  }

  /** Per frame: a dust wake behind the boots while sliding. */
  update(dt: number): void {
    const player = this.player;
    if (!player.sliding) {
      this.slideSoundTime = 0;
      return;
    }
    if (dt <= 0) return;
    const ratio = Math.hypot(player.velocity.x, player.velocity.z) / playerConfig.slideMaxSpeed;
    this.slideSoundTime -= dt;
    if (this.slideSoundTime <= 0) {
      this.sound('slide-grit', { intensity: ratio });
      this.slideSoundTime = 0.16 - 0.05 * ratio;
    }
    this.slideDustTimer -= dt;
    if (this.slideDustTimer > 0) return;
    this.slideDustTimer = 0.05;
    const p = player.position;
    const v = player.velocity;
    const speed = Math.hypot(v.x, v.z);
    this.dust.burst(p.x - (v.x / (speed || 1)) * 0.4, p.y, p.z - (v.z / (speed || 1)) * 0.4, 3, 0.6 + speed * 0.08, 0.35);
  }

  private stamp(left: boolean): void {
    const p = this.player.position;
    const f = this.player.facing;
    const side = left ? -0.13 : 0.13;
    this.footprints.stamp(p.x + Math.cos(f) * side, p.z - Math.sin(f) * side, f);
  }

  private stampPair(): void {
    this.stamp(true);
    this.stamp(false);
  }

  /** Wider view when running or sliding fast (narrower in the air). */
  updateFovKick(kick: number): void {
    const player = this.player;
    const speed = Math.hypot(player.velocity.x, player.velocity.z);
    const run = Math.max(0, Math.min(1, (speed - playerConfig.walkSpeed) / (playerConfig.runSpeed - playerConfig.walkSpeed)));
    const slideKick = player.sliding ? Math.min(1, speed / playerConfig.slideMaxSpeed) * kick * 1.5 : 0;
    this.cameraRig.setFovKick(Math.max(slideKick, player.grounded ? run * kick : kick * 0.5 * run));
  }
}
