import { type PerspectiveCamera, Vector3 } from 'three';
import { EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { IntroOverlay } from '../ui/IntroOverlay.ts';
import { clamp } from '../utils/math.ts';

const smooth = (a: number, b: number, t: number): number => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Seconds; one place to retime the whole opening. */
const T = {
  line1: [0.6, 1.7],
  line2: [2.2, 4.1],
  line3: [4.6, 5.7],
  alarm: [6.1, 8.4],
  white: 8.45,
  fadeIn: [9.1, 11.8],
  getUp: [11.4, 15.4],
  toEarth: [15.0, 18.8],
  title: [18.2, 19.2, 22.8, 23.8],
  end: 24.0,
  skipAfter: 1.0,
} as const;

export interface IntroFrame {
  /** 0 lying on the regolith … 1 standing. */
  readonly getUp: number;
}

/**
 * The opening (≈22 s, skippable): mission log on black → asteroid warning →
 * alarm → white flash → waking up dazed next to the LUNA-3 wreck → looking
 * up at the broken Earth → title. The trailer's first beat lives here.
 * Drives the camera directly while active; Game hands control back after.
 */
export class Intro {
  private readonly overlay: IntroOverlay;
  private readonly camera: PerspectiveCamera;
  private readonly canvas: HTMLElement;
  private time = 0;
  private finished = false;
  private readonly look = new Vector3();
  /** Asked "skip?" and waiting for a second press (wall-clock deadline). */
  private askingUntil = -1;
  private readonly onSkip = (e: Event): void => {
    if (this.time < T.skipAfter) return;
    e.preventDefault();
    e.stopPropagation(); // keys during the opening never reach the game
    const confirmKey = !(e instanceof KeyboardEvent) || ['Space', 'Enter'].includes(e.code);
    if (this.askingUntil < 0) {
      if (!confirmKey && (e as KeyboardEvent).code !== 'Escape') return;
      this.askingUntil = this.time + 4;
      this.overlay.askSkip(true);
      return;
    }
    // Second press: Space/Enter/click skips; anything else keeps watching.
    if (confirmKey) this.finish();
    else this.cancelAsk();
  };

  private cancelAsk(): void {
    this.askingUntil = -1;
    this.overlay.askSkip(false);
  }

  private readonly player: { x: number; y: number; z: number };
  private readonly lander: { x: number; y: number; z: number };

  constructor(parent: HTMLElement, camera: PerspectiveCamera, canvas: HTMLElement, player: { x: number; y: number; z: number }, lander: { x: number; y: number; z: number }) {
    this.player = player;
    this.lander = lander;
    this.overlay = new IntroOverlay(parent);
    this.camera = camera;
    this.canvas = canvas;
    window.addEventListener('keydown', this.onSkip, true);
    window.addEventListener('pointerdown', this.onSkip, true);
  }

  get active(): boolean {
    return !this.finished;
  }

  /** True when it ended by itself (not skipped): Game eases out slower. */
  get completed(): boolean {
    return this.time >= T.end;
  }

  /** Advances the opening by wall-clock seconds; returns the player pose. */
  update(dt: number, facing: number): IntroFrame {
    if (this.finished) return { getUp: 1 };
    this.time += dt;
    const t = this.time;
    const o = this.overlay;

    o.setSkipVisible(t > T.skipAfter && t < T.title[2]);
    if (this.askingUntil >= 0 && t > this.askingUntil) this.cancelAsk();
    o.setLine(0, smooth(T.line1[0], T.line1[1], t));
    o.setLine(1, smooth(T.line2[0], T.line2[1], t));
    // Line 3 is cut off mid-sentence by the alarm.
    o.setLine(2, Math.min(0.92, smooth(T.line3[0], T.line3[1], t)));
    o.setLine(3, smooth(T.alarm[0] + 0.1, T.alarm[0] + 0.7, t));
    const inAlarm = t > T.alarm[0] && t < T.alarm[1];
    o.setAlarm(inAlarm ? 0.35 + 0.35 * Math.sin((t - T.alarm[0]) * 14) : 0, inAlarm ? 4 + (t - T.alarm[0]) * 5 : 0);
    o.setWhite(t < T.white ? 0 : t < T.white + 0.12 ? 1 : Math.max(0, 1 - (t - T.white - 0.12) / 0.55));
    o.setLogVisible(t < T.white);
    o.setBlack(t < T.fadeIn[0] ? 1 : 1 - smooth(T.fadeIn[0], T.fadeIn[1], t));
    o.setTitle(t < T.title[2] ? smooth(T.title[0], T.title[1], t) : 1 - smooth(T.title[2], T.title[3], t));

    // Dazed vision: blurred, clearing as we look up.
    const blur = t < T.fadeIn[0] ? 12 : lerp(12, 3, smooth(T.fadeIn[0], T.getUp[1], t)) * (1 - smooth(T.toEarth[0], T.toEarth[0] + 2, t));
    this.canvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';

    this.placeCamera(t, facing);
    if (t >= T.end) this.finish();
    return { getUp: smooth(T.getUp[0], T.getUp[1], t) };
  }

  /** Low shot beside the helmet → over the shoulder, tilting up to the Earth. */
  private placeCamera(t: number, facing: number): void {
    const p = this.player;
    const up = smooth(T.getUp[0], T.getUp[1], t);
    // Lying on the back: feet at p, head ~1.5 m behind. Camera low at the side.
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    const headX = p.x - dx * 1.45 * (1 - up);
    const headZ = p.z - dz * 1.45 * (1 - up);
    const headY = p.y + 0.3 + up * 1.35;
    const sway = Math.sin(t * 0.9) * 0.06;
    // Side of the body that sees the wreck behind the astronaut.
    const side = (this.lander.x - p.x) * dz - (this.lander.z - p.z) * dx > 0 ? -1 : 1;
    const wakePos = new Vector3(headX + dz * 1.9 * side + dx * 0.5, headY + 0.35 + sway, headZ - dx * 1.9 * side + dz * 0.5);
    const wakeLook = new Vector3(headX, headY, headZ);
    // Earth shot: behind the (standing) astronaut, looking up past the helmet.
    const e = EARTH_DIRECTION;
    const exz = Math.hypot(e.x, e.z) || 1;
    const earthPos = new Vector3(p.x - (e.x / exz) * 2.6, p.y + 1.55, p.z - (e.z / exz) * 2.6);
    const earthLook = new Vector3(earthPos.x + e.x * 100, earthPos.y + e.y * 100, earthPos.z + e.z * 100);

    const k = smooth(T.toEarth[0], T.toEarth[1], t);
    this.camera.position.set(lerp(wakePos.x, earthPos.x, k), lerp(wakePos.y, earthPos.y, k), lerp(wakePos.z, earthPos.z, k));
    this.look.set(lerp(wakeLook.x, earthLook.x, k), lerp(wakeLook.y, earthLook.y, k), lerp(wakeLook.z, earthLook.z, k));
    this.camera.lookAt(this.look);
  }

  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.canvas.style.filter = '';
    window.removeEventListener('keydown', this.onSkip, true);
    window.removeEventListener('pointerdown', this.onSkip, true);
    this.overlay.dispose();
  }
}
