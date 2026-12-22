import type { Scene } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { ShockRings } from '../../effects/ShockRings.ts';
import type { MoveIntent, PlayerController } from '../../player/PlayerController.ts';
import type { PlayerModel } from '../../player/PlayerModel.ts';
import { flags } from '../../progression/objectives.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import { palette } from '../../rendering/palette.ts';
import { Pulsador, pulsadorConfig } from '../../tools/Pulsador.ts';
import type { HUD } from '../../ui/HUD.ts';
import { createGlow } from '../../utils/glowTexture.ts';
import type { LooseProps, Prop } from '../../world/LooseProps.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import type { TimeEffects } from './TimeEffects.ts';

/** Whatever else a push can hit besides loose props. */
export interface PushTargets {
  /** A loose prop was hit (Cado's slab cares). */
  onPropHit(prop: Prop, aimX: number, aimZ: number): void;
  /** The cone, for story objects and creatures. Returns true if anything was hit. */
  onCone(origin: { x: number; y: number; z: number }, aimX: number, aimZ: number, range: number, coneCos: number): boolean;
}

export interface PulsadorHost {
  onPulse(kind:'jump'|'push'):void;
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly player: PlayerController;
  readonly playerModel: PlayerModel;
  readonly cameraRig: CameraRig;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly props: LooseProps;
  readonly time: TimeEffects;
  readonly targets: PushTargets;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

/**
 * The player's tool in use: pulse-jump in the air and the push cone, with
 * their effects, plus the charge display on the HUD and the arm.
 * The rules and numbers live in tools/Pulsador.ts.
 */
export class PulsadorActions {
  readonly pulsador = new Pulsador();
  private readonly muzzleFlash = createGlow(palette.cream, 1.2);
  private shownCharges = -1;

  private readonly host: PulsadorHost;

  constructor(host: PulsadorHost) {
    this.host = host;
    this.muzzleFlash.material.opacity = 0;
    host.scene.add(this.muzzleFlash);
  }

  get owned(): boolean {
    return this.host.state.hasFlag(flags.hasPulsador);
  }

  /**
   * Fixed step, before the player moves. Space in the air (past coyote time)
   * turns into a pulse-jump; the tool key pushes (not while building).
   */
  handleInput(intent: MoveIntent, toolPressed: boolean, building: boolean): void {
    if (intent.jumpPressed && this.owned && this.canPulseJumpNow() && this.pulsador.tryPulseJump()) {
      intent.jumpPressed = false;
      this.host.onPulse('jump');
      this.pulseJump(intent.moveX, intent.moveZ);
    }
    if (toolPressed && this.owned && !building && this.pulsador.tryPush()) {
      this.host.onPulse('push');
      this.push();
    }
  }

  /** Fixed step, after the player moved: charges refill on the ground. */
  afterStep(step: number): void {
    const before = this.pulsador.charges;
    this.pulsador.update(step, this.host.player.grounded, this.host.state.hasFlag(contactFlag));
    if (this.owned && this.pulsador.charges > before) {
      const p = this.host.player.position;
      this.host.rings.spawn(p.x, p.y + 0.22, p.z, 0, 1, 0, 0.72, 0.39, { color: palette.moonGlass, travel: 4.6 });
      this.host.sound('pulse-ready', { intensity: this.pulsador.charges / this.pulsador.maxCharges });
    }
  }

  /** Per frame: muzzle flash fade and charge pips (DOM only on change). */
  update(realDelta: number): void {
    const flash = this.muzzleFlash.material;
    if (flash.opacity > 0) {
      flash.opacity = Math.max(0, flash.opacity - realDelta * 9);
      this.muzzleFlash.scale.setScalar(0.6 + flash.opacity);
    }
    const charges = this.owned ? this.pulsador.charges : -1;
    const max = this.pulsador.maxCharges;
    const key = charges * 10 + max;
    if (key === this.shownCharges) return;
    this.shownCharges = key;
    this.host.hud.setToolCharges(charges < 0 ? null : charges, max);
    if (charges >= 0) this.host.playerModel.setPulsadorCharges(charges, max);
  }

  /** Picked up from the stand: full charges. */
  onPickedUp(): void {
    this.pulsador.charges = pulsadorConfig.maxCharges;
  }

  /** From a save: the charge count follows the story (older saves stored 2/3 before the rebalance). */
  restore(savedCharges: number): void {
    const p = this.pulsador;
    p.maxCharges = this.host.state.hasFlag(flags.pulsadorUpgraded) ? pulsadorConfig.upgradedMaxCharges : pulsadorConfig.maxCharges;
    p.charges = Math.min(p.maxCharges, Math.max(0, Math.round(savedCharges)));
  }

  /**
   * A press just before landing should stay a buffered ground jump, not burn
   * a charge: only pulse when rising or clearly off the ground.
   */
  private canPulseJumpNow(): boolean {
    const player = this.host.player;
    const p = player.position;
    if (player.canGroundJump) return false;
    return player.velocity.y > 0 || p.y - terrainHeight(p.x, p.z) > 0.7;
  }

  private pulseJump(moveX: number, moveZ: number): void {
    const { player, rings, dust, cameraRig, playerModel } = this.host;
    const c = pulsadorConfig;
    player.pulseJump(c.pulseJumpSpeed, c.keepUpward, moveX * c.pulseJumpHorizontal, moveZ * c.pulseJumpHorizontal, c.maxHorizontalAfterPulse);
    const p = player.position;
    // One pressure ring under the boots.
    rings.spawn(p.x, p.y + 0.05, p.z, 0, 1, 0, 2.0, 0.4, { color: palette.amber, travel: -2, opacity: 0.88 });
    dust.burst(p.x, p.y, p.z, 14, 1.6, 0.1);
    dust.jet(p.x, p.y, p.z, 12, 4, 0, -1, 0, 1.2);
    cameraRig.punchFov(3);
    cameraRig.addTrauma(0.16);
    playerModel.playPulse();
    this.host.sound('pulse-jump');
  }

  /** Pressure cone along the camera's horizontal aim. */
  private push(): void {
    const { player, rings, dust, cameraRig, playerModel, props, targets } = this.host;
    const c = pulsadorConfig;
    const ax = cameraRig.forwardX;
    const az = cameraRig.forwardZ;
    const p = player.position;
    player.facing = Math.atan2(ax, az);
    const origin = { x: p.x, y: p.y + 1.1, z: p.z };
    const hits = props.push(origin, ax, az, c.pushRange, c.pushConeCos, c.pushStrength, c.pushLift);
    // Action and reaction: with this little gravity the shot pushes you back too.
    if (player.grounded) {
      player.shove(-ax * c.groundRecoil, c.groundRecoilLift, -az * c.groundRecoil);
    } else {
      player.addVelocity(-ax * c.airRecoil, 0.25, -az * c.airRecoil);
    }

    // Muzzle: right forearm, a bit ahead of the chest.
    const mx = origin.x - az * 0.35 + ax * 0.7;
    const mz = origin.z + ax * 0.35 + az * 0.7;
    const my = origin.y + 0.05;
    // A telescoping pressure wave: big fast ring first, then smaller, slower
    // ones chasing it (each layer a beat later), alternating cream/mustard.
    const layers = [
      { size: 2.4, delay: 0, travel: 11, life: 0.42, color: palette.cream, opacity: 0.85 },
      { size: 1.8, delay: 0.045, travel: 8.5, life: 0.4, color: palette.mustard, opacity: 0.8 },
      { size: 1.25, delay: 0.09, travel: 6, life: 0.36, color: palette.cream, opacity: 0.75 },
      { size: 0.8, delay: 0.135, travel: 3.8, life: 0.32, color: palette.mustard, opacity: 0.7 },
    ];
    for (const l of layers) rings.spawn(mx, my, mz, ax, 0, az, l.size, l.life, { delay: l.delay, travel: l.travel, color: l.color, opacity: l.opacity });
    this.muzzleFlash.position.set(mx, my, mz);
    this.muzzleFlash.material.opacity = 1;
    this.muzzleFlash.scale.setScalar(1.6);
    // Grains blasted forward + a skid of dust on the ground in front.
    dust.jet(mx, my, mz, 22, 7, ax, 0.08, az, 0.55);
    const gx = p.x + ax * 1.6;
    const gz = p.z + az * 1.6;
    dust.burst(gx, terrainHeight(gx, gz), gz, 14, 1.6, 0.35);
    for (const hit of hits) {
      dust.burst(hit.prop.position.x, hit.prop.position.y - hit.prop.radius, hit.prop.position.z, 10, 1.4, 0.5);
      rings.spawn(hit.prop.position.x, hit.prop.position.y, hit.prop.position.z, ax, 0, az, hit.prop.radius * 2.6, 0.3, { color: palette.mustard });
      targets.onPropHit(hit.prop, ax, az);
    }
    const hitOther = targets.onCone(origin, ax, az, c.pushRange, c.pushConeCos);
    this.host.sound('push');
    const first = hits[0];
    if (first) this.host.sound('push-hit', { at: { x: first.prop.position.x, z: first.prop.position.z } });
    // Impact frames: a tiny freeze when something is hit sells the weight.
    if (hits.length > 0 || hitOther) this.host.time.hitStop();
    cameraRig.punchFov(hits.length > 0 ? 6 : 4);
    cameraRig.addTrauma(0.14 + Math.min(0.22, hits.length * 0.08));
    playerModel.playPush();
  }
}

import { contactFlag } from '../../progression/hollow.ts';
