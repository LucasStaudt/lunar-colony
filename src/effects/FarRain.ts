import { Group, type Sprite, Vector3 } from 'three';
import { EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { palette } from '../rendering/palette.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { Fireball } from './Fireball.ts';

const POOL = 6;
const FALL_SECONDS = 2.1;
const UP = new Vector3(0, 1, 0);

interface Streak { readonly ball: Fireball; readonly flash: Sprite; age: number; readonly from: Vector3; readonly to: Vector3 }

/**
 * Debris crossing the sky far away, above the ridges the player is looking at. It
 * starts with the radio line, so "look up" is never said to an empty sky.
 * For the eyes only: no marker, no crater, no danger.
 */
export class FarRain {
  readonly root = new Group();
  private readonly streaks: Streak[] = [];
  private next = 0;
  private count = 0;

  constructor() {
    for (let i = 0; i < POOL; i++) {
      const ball = new Fireball(), flash = createGlow(palette.orange, 1);
      ball.scale.setScalar(3.4);
      ball.visible = false;
      flash.material.opacity = 0;
      flash.visible = false;
      this.root.add(ball, flash);
      this.streaks.push({ ball, flash, age: Infinity, from: new Vector3(), to: new Vector3() });
    }
  }

  /** The next frame already shows the first one. */
  begin(): void {
    this.next = 0;
    this.count = 0;
  }

  /** `pace` = seconds between streaks; 0 = no new ones (those in the air finish). */
  update(dt: number, elapsed: number, pace: number, eye: { x: number; y: number; z: number }, view: { x: number; z: number }): void {
    this.next -= dt;
    if (pace > 0 && this.next <= 0) {
      const s = this.streaks.find((k) => k.age === Infinity);
      if (s) {
        // The first falls dead ahead; the others spread over the view.
        const side = this.count % 2 ? 1 : -1;
        const a = Math.atan2(view.x, view.z) + (this.count === 0 ? 0.04 : side * (0.1 + Math.random() * 0.5));
        const d = 170 + Math.random() * 70, far = { x: Math.sin(a), z: Math.cos(a) };
        // They sweep sideways, always from the side of the broken Earth.
        const from = Math.sign(EARTH_DIRECTION.x * far.z - EARTH_DIRECTION.z * far.x) || 1;
        const sweep = d * (0.32 + Math.random() * 0.2) * from;
        // They go out behind the ridges, never in front of them: 11 to 14 degrees up.
        s.to.set(eye.x + far.x * d, eye.y + d * (0.2 + Math.random() * 0.05), eye.z + far.z * d);
        s.from.set(s.to.x + far.z * sweep, eye.y + d * (0.58 + Math.random() * 0.12), s.to.z - far.x * sweep);
        s.age = 0;
        s.ball.approach.copy(s.from).sub(s.to).normalize();
        s.ball.quaternion.setFromUnitVectors(UP, s.ball.approach);
        s.ball.visible = true;
        this.count++;
      }
      this.next = pace * (0.75 + Math.random() * 0.5);
    }
    for (const s of this.streaks) {
      if (s.age === Infinity) continue;
      s.age += dt;
      const k = Math.min(1, s.age / FALL_SECONDS);
      if (k < 1) {
        s.ball.fly(k, elapsed);
        s.ball.position.lerpVectors(s.from, s.to, k);
        continue;
      }
      s.ball.visible = false;
      const fade = 1 - (s.age - FALL_SECONDS) / 0.7;
      s.flash.visible = fade > 0;
      s.flash.position.copy(s.to);
      s.flash.material.opacity = Math.max(0, fade);
      s.flash.scale.setScalar(16 + (1 - fade) * 26);
      if (fade <= 0) s.age = Infinity;
    }
  }

  clear(): void {
    for (const s of this.streaks) {
      s.age = Infinity;
      s.ball.visible = s.flash.visible = false;
    }
  }
}
