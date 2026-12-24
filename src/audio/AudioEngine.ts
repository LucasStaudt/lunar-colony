import {Soundscape,type SoundFrame} from './Soundscape.ts';
import {VaultScore,type HuntState} from './VaultScore.ts';
import { SoundPulse } from './SoundPulse.ts';
import { AmbientMusic } from './AmbientMusic.ts';
import { type SoundCue, soundRecipes } from './sounds.ts';
import { reverbImpulse } from './instruments.ts';
import { ScenePlayer, type SceneName } from './cinema.ts';
import { VoiceBox } from './VoiceBox.ts';
import { Breath, type Vitals } from './Breath.ts';
import type { StringKey } from '../ui/strings.ts';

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

/** M cycles: everything → effects only (no music) → silence. */
export type SoundMode = 'all' | 'sfx' | 'off';

interface Settings {
  volume: number;
  mode: SoundMode;
}

/** Music level under the effects. */
const MUSIC_LEVEL = 0.8;

const SETTINGS_KEY = 'lunar-colony.audio';
/** Sounds farther than this are not played. */
const HEARING_RANGE = 45;
/** The same cue again within this many seconds is skipped (no machine-gun stacking). */
const MIN_REPEAT_SECONDS = 0.03;

/**
 * All effects and music are synthesised here with the Web Audio API.
 * Voices are pre-generated clips (audio/voices, see ASSETS.md).
 * The browser only allows audio after a user gesture, so the context is
 * created on the first click or key press.
 */
export class AudioEngine {
  private layers?:Soundscape;
  private quietSince=0;
  private duck?:GainNode;
  private previousJet=false;
  scene(frame:SoundFrame){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.sfxBus||!this.noise)return;
    this.cave?.gain.setTargetAtTime(frame.terrain==='vault'?.3:0,ctx.currentTime,.4);
    const quiet=frame.terrain==='quiet'||this.mode==='off';
    if(frame.terrain!=='quiet'&&this.mode==='all'&&!this.huntScore&&!this.score&&!this.cinema)
      this.music?.update(this.daylight,frame.terrain);
    if(quiet||(!frame.jet&&frame.speed===undefined&&!frame.industry&&frame.terrain==='moon')){
      this.layers?.update({terrain:'quiet'});
      if(this.layers&&ctx.currentTime-this.quietSince>2){
        this.layers.stop();this.layers=undefined;
      }
    }else{
      this.quietSince=ctx.currentTime;
      this.layers??=new Soundscape(ctx,this.sfxBus,this.noise);
      this.layers.update(frame);
    }
    if(!quiet&&this.previousJet&&!frame.jet)this.play('jet-off');
    this.previousJet=!quiet&&!!frame.jet;
  }
  // ------------------------------------------------------------ voices

  private voices?: VoiceBox;
  private voiceBus: GainNode | null = null;

  /** A radio card or a line of conversation (the header names who speaks). */
  say(header: string, body: string, delay = 0.16): void {
    if (this.ready) this.voices?.say(header, body, delay);
  }

  /** A line of a cutscene. */
  speak(key: StringKey, delay = 0): void {
    if (this.ready) this.voices?.line(key, delay);
  }

  /** Seconds of recorded voice behind this text (0 = none), so its card can stay up. */
  speechSeconds(body: string): number {
    return this.ready ? VoiceBox.seconds(body) : 0;
  }

  hush(): void {
    this.voices?.stop();
  }

  private get ready(): boolean {
    return this.ctx?.state === 'running' && this.mode !== 'off';
  }

  // ------------------------------------------------------------ cutscene music

  private cinema?: ScenePlayer;

  /** Call every frame with the scene's own time. The ambient score steps aside. */
  cutscene(name: SceneName, time: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.musicBus) return;
    if (this.cinema?.name !== name) {
      this.cinema?.stop();
      this.ambience?.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      this.cinema = new ScenePlayer(ctx, this.musicBus, name);
    }
    this.cinema.update(time);
  }

  endCutscene(fade = 0.9): void {
    if (!this.cinema) return;
    this.cinema.stop(fade);
    this.cinema = undefined;
    if (this.ctx) this.ambience?.gain.setTargetAtTime(1, this.ctx.currentTime, 1.4);
  }

  // ------------------------------------------------------------ body and place

  private ear?: BiquadFilterNode;
  private veil?: GainNode;
  private deafness = 0;

  /** 0..1: how much of the outside world the place swallows. */
  deafen(amount: number): void {
    if (!this.ctx || !this.ear || !this.veil || Math.abs(amount - this.deafness) < 0.02) return;
    this.deafness = amount;
    this.ear.frequency.setTargetAtTime(20000 * (420 / 20000) ** amount, this.ctx.currentTime, 0.18);
    this.veil.gain.setTargetAtTime(1 - 0.94 * amount, this.ctx.currentTime, 0.5);
  }

  private breath?: Breath;
  private cave: GainNode | null = null;

  /** Your breathing, and whether the music is Collins's or the open Moon's. */
  vitals(v: Vitals & { readonly home: boolean }, dt: number): void {
    if (!this.ready) return;
    this.breath?.update(v, dt);
    this.music?.place(v.home, v.air !== 'ok' && !v.quiet);
  }

  private huntScore?:VaultScore;
  hunt(state:HuntState,stage:number,cycle:number){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.musicBus||!this.sfxBus)return;
    if(!this.huntScore){
      if(state==='paused')return;
      this.ambience?.gain.setTargetAtTime(0,ctx.currentTime,.08);
      this.huntScore=new VaultScore(ctx,this.musicBus,this.sfxBus);
    }
    this.huntScore.update(state,stage,cycle);
  }
  leaveHunt(){
    if(!this.huntScore)return;
    this.huntScore.stop();
    this.huntScore=undefined;
    if(this.ctx)this.ambience?.gain.setTargetAtTime(1,this.ctx.currentTime,.64);
  }
  private score?: OpeningScore;
  private ambience?: GainNode;

  opening(time: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.musicBus || !this.voices) return;
    if (!this.score) {
      this.ambience?.gain.setTargetAtTime(0, ctx.currentTime, .12);
      this.score = new OpeningScore(ctx, this.musicBus, this.voices);
    }
    this.score.update(time);
  }

  endOpening(): void {
    this.score?.stop();
    this.score = undefined;
    if (this.ctx) this.ambience?.gain.setTargetAtTime(1,this.ctx.currentTime,.8);
  }

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  /** Options menu levels (0..1); the M mode sits on top of these. */
  private levels = { master: 0.7, sfx: 1, music: 0.8, footsteps: .3, voice: 1 };
  private music: AmbientMusic | null = null;
  private daylight = 1;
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

  /** The browser still waits for a key or a click before it lets sound out. */
  get waiting(): boolean {
    return this.ctx?.state !== 'running' && this.settings.mode !== 'off';
  }

  get mode(): SoundMode {
    return this.settings.mode;
  }

  /** M key: all → effects only → off → all (remembered). Returns the new mode. */
  cycleMode(): SoundMode {
    const order: SoundMode[] = ['all', 'sfx', 'off'];
    this.settings.mode = order[(order.indexOf(this.settings.mode) + 1) % order.length]!;
    this.applyVolume();
    if (this.settings.mode === 'off') this.voices?.stop();
    saveSettings(this.settings);
    this.onMode?.(this.settings.mode);
    return this.settings.mode;
  }

  /** Options menu: master, effects and music volumes (0..1). */
  setLevels(master: number, sfx: number, music: number, footsteps=.3, voice=1): void {
    this.levels = { master, sfx, music, footsteps, voice };
    this.applyVolume();
  }

  /** Told every time the sound mode changes, wherever the player is. */
  onMode?: (mode: SoundMode) => void;

  /** Per frame: the score follows the day (bright) and night (dark). */
  update(daylight: number): void {
    this.daylight = daylight;
    this.keepAlive();
  }

  private readonly pulse = new SoundPulse();
  private probe?: AnalyserNode;
  private readonly probed = new Float32Array(256);
  /** Times the sound had to be started again (F8 report, tests). */
  revivals = 0;

  /**
   * Sound must not leave without being asked to. Unplugged headphones, a call
   * or a sleeping device pause the browser's audio, some drivers leave it
   * "running" with its clock stopped, and one bad number kills a filter for
   * good. Wake it, or build it again.
   */
  private keepAlive(): void {
    const ctx = this.ctx;
    if (!ctx || document.hidden) return;
    let broken = false;
    if (this.probe) {
      this.probe.getFloatTimeDomainData(this.probed);
      broken = !Number.isFinite(this.probed[0]!) || !Number.isFinite(this.probed[255]!);
    }
    const what = this.pulse.check(performance.now() / 1000, ctx.state, ctx.currentTime, broken);
    if (what === 'resume') void ctx.resume().catch(() => undefined);
    else if (what === 'rebuild') this.rebuild();
  }

  private rebuild(): void {
    this.revivals++;
    const old = this.ctx;
    const quietly = (f: () => void): void => { try { f(); } catch { /* the old graph is already gone */ } };
    quietly(() => this.layers?.stop());
    quietly(() => this.huntScore?.stop());
    quietly(() => this.score?.stop());
    quietly(() => this.cinema?.stop());
    quietly(() => this.voices?.stop());
    this.layers = this.huntScore = this.score = this.cinema = this.voices = this.breath = this.duck = this.ear = this.veil = this.ambience = this.probe = undefined;
    this.music = null;
    this.master = this.sfxBus = this.musicBus = this.voiceBus = this.cave = this.echoIn = null;
    this.deafness = 0;
    this.lastPlayed.clear();
    this.ctx = null;
    void old?.close().catch(() => undefined);
    this.unlock();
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
    if (!ctx || !this.sfxBus || !this.echoIn || !this.noise || this.settings.mode === 'off' || ctx.state !== 'running') return;
    const step=cue.endsWith('step');
    if(step&&(!this.levels.footsteps||ctx.currentTime-(this.lastPlayed.get('land')??-1)<.24))return;
    const last = this.lastPlayed.get(cue) ?? -1;
    const gap=cue.endsWith('-chirp')?.62:step?.285:
      cue==='warning'||cue==='fault'?.48:cue==='pickup'||cue==='push-hit'?.09:MIN_REPEAT_SECONDS;
    if (ctx.currentTime - last < gap) return;


    let gain = 1;
    let pan = 0;
    let distance = 0;
    if (options.at) {
      const dx = options.at.x - this.listenerX;
      const dz = options.at.z - this.listenerZ;
      const d = Math.hypot(dx, dz);
      if (d > HEARING_RANGE) return;
      distance = d;
      gain = 1 / (1 + d / 8);
      // Right of the view direction = positive pan (forward × up).
      if (d > 0.5) pan = Math.max(-0.8, Math.min(0.8, ((dx * -this.listenerFZ + dz * this.listenerFX) / d) * 0.8));
    }
    this.lastPlayed.set(cue, ctx.currentTime);
    const out = ctx.createGain();
    out.gain.value = gain*(step?this.levels.footsteps:1);
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    if (distance > 6) {
      // Far away only the low end arrives, through the ground.
      const far = ctx.createBiquadFilter();
      far.type = 'lowpass';
      far.frequency.value = 9000 * Math.exp(-distance / 16) + 260;
      out.connect(far).connect(panner).connect(this.sfxBus);
    } else out.connect(panner).connect(this.sfxBus);
    const kit: SoundKit = { ctx, now: ctx.currentTime + 0.005, out, echo: this.echoIn, noise: this.noise, random: Math.random };
    soundRecipes[cue](kit, Math.max(0, Math.min(1, options.intensity ?? 1)));
    // Let the graph go once the sound is surely over.
    window.setTimeout(() => {
      out.disconnect();
      panner.disconnect();
    }, 5000);
  }

  dispose(): void {
    this.layers?.stop();
    this.leaveHunt();
    this.endOpening();
    this.endCutscene();
    this.voices?.stop();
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
      this.master.gain.value=0;
      this.master.connect(limiter);
      this.probe = ctx.createAnalyser();
      this.probe.fftSize = 256;
      limiter.connect(this.probe);
      // Effects and music each have a bus, for the options menu sliders.
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value=0;
      // The Deaf Throat puts a hand over your ears: effects and music lose their highs.
      const ear = ctx.createBiquadFilter();
      ear.type = 'lowpass';
      ear.Q.value = 0.3;
      ear.frequency.value = 20000;
      ear.connect(this.master);
      this.ear = ear;
      this.sfxBus.connect(ear);
      // A short, dark echo: the inside of a helmet.
      const echoIn = ctx.createGain();
      echoIn.gain.value = 0.34;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.25;
      const dark = ctx.createBiquadFilter();
      dark.type = 'lowpass';
      dark.frequency.value = 1800;
      echoIn.connect(delay).connect(dark).connect(feedback).connect(delay);
      dark.connect(this.sfxBus);
      // Radio, discoveries and Nári sounds also open into a real (short) space.
      const small = ctx.createConvolver();
      small.normalize = false;
      small.buffer = reverbImpulse(ctx, 1.5, 900);
      const smallLevel = ctx.createGain();
      smallLevel.gain.value = 0.55;
      echoIn.connect(small).connect(smallLevel).connect(this.sfxBus);
      this.echoIn = echoIn;
      // Caves answer everything.
      this.cave = ctx.createGain();
      this.cave.gain.value = 0;
      const hall = ctx.createConvolver();
      hall.normalize = false;
      hall.buffer = reverbImpulse(ctx, 3.2, 500, 0.03);
      this.sfxBus.connect(this.cave).connect(hall).connect(this.master);
      // The score has its own bus, so "effects only" can silence just the music.
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value=0;
      this.duck=ctx.createGain();
      this.musicBus.connect(this.duck).connect(this.master);
      const sky = ctx.createConvolver();
      sky.normalize = false;
      sky.buffer = reverbImpulse(ctx, 3.8, 1300, 0.02);
      const skyLevel = ctx.createGain();
      skyLevel.gain.value = 0.34;
      this.duck.connect(skyLevel).connect(sky).connect(this.master);
      // Voices sit above everything and push the music down while they last.
      this.voiceBus = ctx.createGain();
      this.voiceBus.gain.value = 0;
      this.voiceBus.connect(this.master);
      const booth = ctx.createGain();
      booth.connect(small);
      this.voices = new VoiceBox(ctx, this.voiceBus, booth, this.noise, talking =>
        this.duck?.gain.setTargetAtTime(talking ? .4 : 1, ctx.currentTime, talking ? .07 : .45));
      this.breath = new Breath(ctx, this.sfxBus, this.noise);
      this.ambience = ctx.createGain();
      this.veil = ctx.createGain();
      this.ambience.connect(this.veil).connect(this.musicBus);
      this.music = new AmbientMusic(ctx, this.ambience);
      this.music.update(this.daylight);
      this.applyVolume();
    }
    // 'interrupted' (Safari) is not in the type: anything but running or closed is woken.
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume().catch(() => undefined);
  };

  private applyVolume(): void {
    const mode = this.settings.mode;
    const { master, sfx, music } = this.levels;
    if (this.master&&this.ctx) this.master.gain.setTargetAtTime(mode==='off'?0:master,this.ctx.currentTime,.012);
    if (this.voiceBus&&this.ctx) this.voiceBus.gain.setTargetAtTime(this.levels.voice,this.ctx.currentTime,.018);
    if (this.sfxBus&&this.ctx) this.sfxBus.gain.setTargetAtTime(sfx,this.ctx.currentTime,.018);
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(mode === 'all' ? MUSIC_LEVEL * music : 0, this.ctx.currentTime, 0.3);
  }
}

function whiteNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function loadSettings(): Settings {
  const fallback: Settings = { volume: 0.7, mode: 'all' };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const s = JSON.parse(raw) as Partial<Settings> & { muted?: boolean };
    const mode: SoundMode = s.mode === 'all' || s.mode === 'sfx' || s.mode === 'off' ? s.mode : s.muted === true ? 'off' : 'all';
    return {
      volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : fallback.volume,
      mode,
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

import { OpeningScore } from './OpeningScore.ts';
