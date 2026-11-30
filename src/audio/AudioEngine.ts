import { type SoundCue, soundRecipes } from './sounds.ts';

/** Where a sound comes from (world, horizontal). Omitted = "in the helmet". */
export interface SoundAt {
  readonly x: number;
  readonly z: number;
}

export interface PlayOptions {
  /** 0..1, how hard (a landing, a hit). Recipes scale with it. Default 1. */
  intensity?: number;
  at?: SoundAt;
}

/** Everything a recipe can use to make one sound. */
export interface SoundKit {
  readonly ctx: AudioContext;
  /** Start time for this sound (ctx.currentTime, a hair ahead). */
  readonly now: number;
  /** This sound's output (gain + pan already applied). */
  readonly out: AudioNode;
  /** A send to the shared echo (radio, discoveries). */
  readonly echo: AudioNode;
  readonly noise: AudioBuffer;
  /** 0..1 random, for small variations. */
  random(): number;
}

interface Settings {
  volume: number;
  muted: boolean;
}

const SETTINGS_KEY = 'lunar-colony.audio';
/** Sounds farther than this are not played. */
const HEARING_RANGE = 45;
/** The same cue again within this many seconds is skipped (no machine-gun stacking). */
const MIN_REPEAT_SECONDS = 0.03;

/**
 * All sound in the game is synthesised here with the Web Audio API: no
 * recorded or third-party audio files, so there is nothing to license.
 * The browser only allows audio after a user gesture, so the context is
 * created on the first click or key press.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private echoIn: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly settings: Settings;
  private readonly lastPlayed = new Map<SoundCue, number>();
  private listenerX = 0;
  private listenerZ = 0;
  private listenerFX = 0;
  private listenerFZ = -1;

  constructor() {
    this.settings = loadSettings();
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  /** M key: on/off (remembered). Returns the new state. */
  toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.applyVolume();
    saveSettings(this.settings);
    return this.settings.muted;
  }

  /** The ears follow the camera: position and horizontal look direction. */
  setListener(x: number, z: number, forwardX: number, forwardZ: number): void {
    this.listenerX = x;
    this.listenerZ = z;
    this.listenerFX = forwardX;
    this.listenerFZ = forwardZ;
  }

  play(cue: SoundCue, options: PlayOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.echoIn || !this.noise || this.settings.muted || ctx.state !== 'running') return;
    const last = this.lastPlayed.get(cue) ?? -1;
    if (ctx.currentTime - last < MIN_REPEAT_SECONDS) return;
    this.lastPlayed.set(cue, ctx.currentTime);

    let gain = 1;
    let pan = 0;
    if (options.at) {
      const dx = options.at.x - this.listenerX;
      const dz = options.at.z - this.listenerZ;
      const d = Math.hypot(dx, dz);
      if (d > HEARING_RANGE) return;
      gain = 1 / (1 + d / 8);
      // Right of the view direction = positive pan (forward × up).
      if (d > 0.5) pan = Math.max(-0.8, Math.min(0.8, ((dx * -this.listenerFZ + dz * this.listenerFX) / d) * 0.8));
    }
    const out = ctx.createGain();
    out.gain.value = gain;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    out.connect(panner).connect(this.master);
    const kit: SoundKit = { ctx, now: ctx.currentTime + 0.005, out, echo: this.echoIn, noise: this.noise, random: Math.random };
    soundRecipes[cue](kit, Math.max(0, Math.min(1, options.intensity ?? 1)));
    // Let the graph go once the sound is surely over.
    window.setTimeout(() => {
      out.disconnect();
      panner.disconnect();
    }, 4000);
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.unlock);
    window.removeEventListener('keydown', this.unlock);
    void this.ctx?.close();
    this.ctx = null;
  }

  private readonly unlock = (): void => {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.noise = whiteNoise(ctx, 2);
      // Master: a gentle limiter so stacked sounds never clip.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 6;
      limiter.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.connect(limiter);
      // A short, dark echo: the inside of a helmet.
      const echoIn = ctx.createGain();
      echoIn.gain.value = 0.5;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.35;
      const dark = ctx.createBiquadFilter();
      dark.type = 'lowpass';
      dark.frequency.value = 1800;
      echoIn.connect(delay).connect(dark).connect(feedback).connect(delay);
      dark.connect(this.master);
      this.echoIn = echoIn;
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  };

  private applyVolume(): void {
    if (this.master) this.master.gain.value = this.settings.muted ? 0 : this.settings.volume;
  }
}

function whiteNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function loadSettings(): Settings {
  const fallback: Settings = { volume: 0.7, muted: false };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : fallback.volume,
      muted: s.muted === true,
    };
  } catch {
    return fallback;
  }
}

function saveSettings(s: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Storage off (private mode): the setting lasts for this session only.
  }
}
