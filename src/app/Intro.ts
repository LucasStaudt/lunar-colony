import { type PerspectiveCamera, Vector3 } from 'three';
import type { SoundCue } from '../audio/sounds.ts';
import { Descent, separation, touchdown } from '../rendering/Descent.ts';
import { Telescope } from '../rendering/Telescope.ts';
import { Houston } from '../rendering/Houston.ts';
import { EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { IntroOverlay } from '../ui/IntroOverlay.ts';
import { clamp } from '../utils/math.ts';

const smooth = (a: number, b: number, t: number): number => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Seconds; one place to retime the whole opening. */
const launch = 13.6;
const crash = launch + touchdown;
const T = {
  scopeIn: 4.2, scopeOut: 11.25,
  launch, crash,
  cut: crash+.45,
  fadeIn: [crash+.88,crash+2.58],
  getUp: [crash+1.98,crash+8.08],
  toEarth: [crash+7.28,crash+10.68],
  contact: crash+18.28,
  title: [crash+21.48,crash+22.48,crash+25.48,crash+26.68],
  end: crash+26.88,
  skipAfter: 1,
} as const;

const cues: ReadonlyArray<[number, SoundCue]> = [
  [2.6,'uplink'], [5.7,'return-one'], [6.62,'return-two'], [8.28,'return-three'],
  [.1,'lab-room'], [4.1,'lens'], [11.2,'lens'],
  [launch,'burn'], [launch+.42,'radio'], [launch+2.24,'burn'], [launch+3.6,'hull-creak'],
  [launch+4.1,'burn'], [launch+4.65,'lost-link'], [launch+4.85,'descent'], [launch+6.3,'hull-creak'], [launch+separation,'separate'], [launch+separation+.5,'tumble'],
  [launch+9.75,'lost-link'], [crash,'hull'],
  [crash+.12,'ringing'], [crash+1.18,'helmet'], [crash+2.5,'suit-rub'], [crash+4.48,'helmet'], [crash+5.3,'suit-rub'], [crash+6.4,'grit'], [crash+8.38,'helmet'], [T.contact-7,'radio'],
  [T.contact-2.9,'radio'], [T.contact,'lost-link'], [T.contact+.9,'far-blast'], [T.contact+2.1,'helmet'],
];

export interface IntroFrame {
  /** 0 lying on the regolith … 1 standing. */
  readonly getUp: number;
}

/**
 * Houston → forced landing → wake-up → Houston goes silent at impact.
 * Drives the camera directly while active; Game hands control back after.
 */
export class Intro {
  private lab?: Houston = new Houston();
  private scope?: Telescope;
  private descent?: Descent;
  get cutaway() { return this.scope?.scene ?? this.lab?.scene ?? this.descent?.scene; }
  private readonly audio: import('../audio/AudioEngine.ts').AudioEngine;
  private readonly overlay: IntroOverlay;
  private readonly camera: PerspectiveCamera;
  private readonly canvas: HTMLElement;
  private time = 0;
  get impactAge(): number { return this.finished ? 12 : this.time - T.contact; }
  private readonly play: (cue: SoundCue) => void;
  private finished = false;
  private readonly look = new Vector3();
  /** Asked "skip?" and waiting for a second press (wall-clock deadline). */
  private askingUntil = -1;
  private readonly onSkip = (e: Event): void => {
    if (this.time < T.skipAfter || (e instanceof KeyboardEvent && e.repeat)) return;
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

  constructor(parent: HTMLElement, camera: PerspectiveCamera, canvas: HTMLElement, player: { x: number; y: number; z: number }, lander: { x: number; y: number; z: number }, play: (cue: SoundCue) => void, audio: import('../audio/AudioEngine.ts').AudioEngine) {
    this.audio = audio;
    this.play = play;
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

  /** Ease out only when we reached the final lunar shot. */
  get completed(): boolean {
    return this.time >= T.end;
  }

  /** Advances the opening by wall-clock seconds; returns the player pose. */
  update(dt: number, facing: number): IntroFrame {
    if (this.finished) return { getUp: 1 };
    const previous = this.time;
    this.time += dt;
    for (const [at, cue] of cues) if (previous < at && this.time >= at) this.play(cue);
    const t = this.time;
    const o = this.overlay;
    this.audio.opening(t);

    o.setSkipVisible(t > T.skipAfter && t < T.title[2]);
    if (this.askingUntil >= 0 && t > this.askingUntil) this.cancelAsk();
    if (t < T.launch) {
      if (t >= T.scopeIn && t < T.scopeOut) {
        this.scope ??= new Telescope();
        this.scope.update(t,this.camera);
        o.setShot('scopeLabel');
      } else {
        this.scope?.dispose();
        this.scope = undefined;
        this.lab?.update(t,this.camera);
        o.setShot(null);
      }
      o.setBlack(1-smooth(0,.65,t)+smooth(13,T.launch,t));
      o.setRadio(t < .65 ? null : t < 4.05 ? 'labOne' : t < 5.8 ? 'labTwo' :
        t < 6.62 ? null : t < 8.27 ? 'labThree' : t < 11.25 ? 'labFour' : t < 13.22 ? 'labReply' : null);
      return { getUp: 0 };
    }
    if (this.lab) {
      this.lab.dispose();
      this.lab = undefined;
    }
    if (this.scope) {
      this.scope.dispose();
      this.scope = undefined;
    }
    if(t<T.cut){
      this.descent ??= new Descent();
      const flight=t-T.launch;
      this.descent.update(flight,this.camera);
      o.setBlack(1-smooth(0,.38,flight));
      o.setShot(flight>.38 && flight<3.65 ? 'introLine1' : null);
      o.setRadio(flight<.45 ? null : flight<3.58 ? 'introLine2' : flight<5.62 ? 'introLine3' :
        flight<separation ? 'introAlarm' : flight<9.83 ? 'introBreak' : null);
      o.setAlarm(.33*smooth(4.65,4.89,flight)*(1-smooth(8,9.4,flight))*(.65+.35*Math.sin(flight*9)));
      o.setWhite(.86*smooth(T.crash+.18,T.cut,t));
      return {getUp:0};
    }
    this.descent?.dispose();
    this.descent=undefined;
    const age = this.impactAge;
    o.setRadio(age < -7 ? null : age < -3.3 ? 'introCall' : age < -2.9 ? null :
      age < 0 ? 'introWitness' : age < .8 ? null : age < 3 ? 'introSilence' : null);
    o.setWhite(.86*(1-smooth(T.cut,T.cut+.52,t))
      + .31*smooth(0,.14,age)*(1-smooth(.14,1.25,age)));
    o.setBlack(1-smooth(T.fadeIn[0],T.fadeIn[1],t));
    o.setTitle(t < T.title[2] ? smooth(T.title[0], T.title[1], t) : 1 - smooth(T.title[2], T.title[3], t));

    // Dazed vision: blurred, clearing as we look up.
    const blur = t < T.fadeIn[0] ? 0 : 8 * (1 - smooth(T.fadeIn[0],T.crash+3.18,t));
    this.canvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';

    this.camera.zoom = 1 + .42*smooth(-9,-.2,age)*(1-smooth(1,5,age));
    this.camera.updateProjectionMatrix();
    this.placeCamera(t, facing);
    if (t >= T.end) this.finish();
    return { getUp: clamp((t-T.getUp[0])/(T.getUp[1]-T.getUp[0]),0,1) };
  }

  /** Low shot beside the helmet → over the shoulder, tilting up to the Earth. */
  private placeCamera(t: number, facing: number): void {
    const p = this.player;
    const sit = smooth(2.68,4.68,t-T.crash);
    const rise = smooth(5.08,8.08,t-T.crash);
    const k = smooth(T.toEarth[0],T.toEarth[1],t);
    const dx = Math.sin(facing), dz = Math.cos(facing);
    const side = (this.lander.x-p.x)*dz-(this.lander.z-p.z)*dx > 0 ? -1 : 1;
    const aimZ = (-1.02+.45*sit+.57*rise)*(1-k);
    const aimY = .52+.23*sit+.31*rise;
    const x = p.x+dx*aimZ, z = p.z+dz*aimZ;
    // Arc around a single focus instead of interpolating between targets
    // at different distances. This avoids a sudden pan through the helmet.
    const azimuth = facing + side*lerp(1.28-.38*sit,Math.PI,k);
    const distance = 1.88+.84*smooth(1.78,5.78,t-T.crash)-.12*k;
    this.camera.position.set(x+Math.sin(azimuth)*distance,
      p.y+lerp(aimY+.46+.13*sit+.024*Math.sin(t*2),1.59,k), z+Math.cos(azimuth)*distance);
    const e = EARTH_DIRECTION;
    const slope = (e.y-.10)/Math.hypot(e.x,e.z);
    this.look.set(x,p.y+lerp(aimY,1.59+distance*slope,k),z);
    this.camera.lookAt(this.look);
  }

  finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.audio.endOpening();
    this.descent?.dispose();
    this.descent=undefined;
    this.scope?.dispose();
    this.scope=undefined;
    this.lab?.dispose();
    this.lab = undefined;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.canvas.style.filter = '';
    window.removeEventListener('keydown', this.onSkip, true);
    window.removeEventListener('pointerdown', this.onSkip, true);
    this.overlay.dispose();
  }
}
