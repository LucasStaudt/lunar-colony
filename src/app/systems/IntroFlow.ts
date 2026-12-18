import type { SoundCue } from '../../audio/sounds.ts';
import type { BrokenEarth } from '../../rendering/BrokenEarth.ts';
import type { Lighting } from '../../rendering/Lighting.ts';
import type { Quaternion, Vector3 } from 'three';
import type { GameState } from '../../core/GameState.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import type { PlayerModel } from '../../player/PlayerModel.ts';
import { EARTH_DIRECTION } from '../../rendering/BrokenEarth.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import type { HUD } from '../../ui/HUD.ts';
import { NameCard } from '../../ui/NameCard.ts';
import { setPlayerName } from '../../ui/strings.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import { worldData } from '../../world/worldData.ts';
import { Intro } from '../Intro.ts';

export interface IntroHost {
  readonly audio: import('../../audio/AudioEngine.ts').AudioEngine;
  readonly earth: BrokenEarth;
  readonly lighting: Lighting;
  sound(cue: SoundCue): void;
  readonly container: HTMLElement;
  readonly state: GameState;
  readonly hud: HUD;
  readonly renderer: Renderer;
  readonly player: PlayerController;
  readonly playerModel: PlayerModel;
  readonly cameraRig: CameraRig;
}

/** Keeps the camera this far from the helmet while gliding out of the opening. */
const MIN_HEAD_DISTANCE = 2.4;

/**
 * A new game's opening: the crew-name card, the cinematic (Intro.ts), then a
 * smooth camera glide from its last shot to the usual place behind the player.
 */
/** Camera below the helmet, looking up (CameraRig minPitch is -0.25). */
const START_PITCH = -0.22;

export class IntroFlow {
  private naming: NameCard | null = null;
  private intro: Intro | null = null;
  private exit: { from: Vector3; fromQ: Quaternion; t: number; duration: number } | null = null;

  private readonly host: IntroHost;

  constructor(host: IntroHost) {
    this.host = host;
  }

  /** The player cannot move or act while naming or watching. */
  get cutaway() { return this.intro?.cutaway; }

  get locked(): boolean {
    return this.intro !== null || this.naming !== null;
  }

  /** New game: wake up by the LUNA-3 wreck. Plays unless the URL has ?skipintro. */
  start(): void {
    const { player, hud, state, container } = this.host;
    const c = worldData.crashSite;
    player.teleport(c.wakeX, c.wakeZ);
    player.facing = Math.atan2(EARTH_DIRECTION.x, EARTH_DIRECTION.z);
    if (new URLSearchParams(window.location.search).has('skipintro')) {
      this.end(false);
      return;
    }
    hud.setIntro(true);
    // Crew registry first: the opening already calls the player by name.
    this.naming = new NameCard(container, state.playerName, (name) => {
      this.naming = null;
      state.playerName = name;
      setPlayerName(name);
      this.play();
    });
  }

  /**
   * Per frame, before the normal camera. Returns true while the opening drives
   * the camera (then the normal camera rig must not update).
   */
  updateCamera(realDelta: number, elapsed: number): boolean {
    if (!this.intro) return false;
    // The astronaut lies on the regolith, then gets up.
    const frame = this.intro.update(realDelta, this.host.player.facing);
    const age = this.intro.impactAge;
    this.host.earth.stageImpact(age);
    const flash = age < 0 ? 0 : Math.min(1, age * 8) * Math.exp(-Math.max(0, age - .13)*2.8);
    if (flash > .001) this.host.lighting.impactFlash(flash);
    this.host.playerModel.reflectImpact(flash);
    this.host.playerModel.applyWakePose(frame.getUp, elapsed);
    if (!this.intro.active) {
      // A skipped shot may still be in Houston's coordinate system.
      const completed = this.intro.completed;
      this.end(completed);
      return completed;
    }
    return true;
  }

  /** Per frame, after the normal camera: the glide out of the opening's last shot. */
  blend(realDelta: number): void {
    const x = this.exit;
    if (!x) return;
    x.t += realDelta;
    const k = Math.min(1, x.t / x.duration);
    const e = k * k * (3 - 2 * k);
    const cam = this.host.renderer.camera;
    cam.position.lerpVectors(x.from, cam.position.clone(), e);
    // Arc around the astronaut instead of passing through the helmet.
    const head = this.host.playerModel.root.position;
    const dx = cam.position.x - head.x;
    const dy = cam.position.y - (head.y + 1.5);
    const dz = cam.position.z - head.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < MIN_HEAD_DISTANCE && d > 0.001) {
      cam.position.set(head.x + (dx / d) * MIN_HEAD_DISTANCE, head.y + 1.5 + (dy / d) * MIN_HEAD_DISTANCE, head.z + (dz / d) * MIN_HEAD_DISTANCE);
    }
    cam.quaternion.copy(x.fromQ).slerp(cam.quaternion.clone(), e);
    if (k >= 1) this.exit = null;
  }

  private play(): void {
    const { container, renderer, player } = this.host;
    const c = worldData.crashSite;
    const p = player.position;
    this.intro = new Intro(container, renderer.camera, renderer.canvas, { x: p.x, y: p.y, z: p.z }, { x: c.x, y: terrainHeight(c.x, c.z), z: c.z }, this.host.sound, this.host.audio);
  }

  /**
   * Control handed over: the astronaut faces the broken Earth and the camera
   * sits low behind them, looking up at it — the first thing you see when you
   * can move is what was lost. The objective marker then points to the base.
   * The camera glides from the opening's last shot (no hard cut).
   */
  private end(completed: boolean): void {
    const { player, cameraRig, playerModel, hud, renderer } = this.host;
    player.facing = Math.atan2(EARTH_DIRECTION.x, EARTH_DIRECTION.z);
    cameraRig.placeBehind(player.facing);
    cameraRig.pitch = START_PITCH;
    playerModel.reflectImpact(0);
    this.host.earth.stageImpact(12);
    playerModel.clearWakePose();
    hud.setIntro(false);
    const cam = renderer.camera;
    this.exit = completed ? { from: cam.position.clone(), fromQ: cam.quaternion.clone(), t: 0, duration: 2.4 } : null;
    this.intro = null;
  }
}
