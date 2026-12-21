import {Soundscape,type SoundFrame} from './Soundscape.ts';
import {VaultScore,type HuntState} from './VaultScore.ts';
import { AmbientMusic } from './AmbientMusic.ts';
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
 * All sound in the game is synthesised here with the Web Audio API: no
 * recorded or third-party audio files, so there is nothing to license.
 * The browser only allows audio after a user gesture, so the context is
 * created on the first click or key press.
 */
import {orbitRadio} from './orbitRadio.ts';
import {landingRadio} from './landingRadio.ts';
import {archiveRadio} from './archiveRadio.ts';
import {welcomeRadio} from './welcomeRadio.ts';
const radioClips={...welcomeRadio,...orbitRadio,...landingRadio,...archiveRadio};
import {currentLocale} from '../ui/strings.ts';
export class AudioEngine {
  private layers?:Soundscape;
  private quietSince=0;
  private duck?:GainNode;
  private previousJet=false;
  scene(frame:SoundFrame){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.sfxBus||!this.noise)return;
    const quiet=frame.terrain==='quiet'||this.mode==='off';
    if(frame.terrain!=='quiet'&&this.mode==='all'&&!this.huntScore&&!this.score)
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
  private transmission?:AudioBufferSourceNode;
  stopRadio(){
    const old=this.transmission;
    this.transmission=undefined;
    if(old){
      old.stop();
      if(this.ctx)this.duck?.gain.setTargetAtTime(1,this.ctx.currentTime,.32);
    }
  }
  radio(key:keyof typeof radioClips){
    this.stopRadio();
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.sfxBus||this.mode==='off'||currentLocale!=='pt-BR')return;
    const bytes=atob(radioClips[key]);
    const buf=ctx.createBuffer(1,bytes.length,24000);
    const pcm=buf.getChannelData(0);
    for(let i=0;i<bytes.length;i++){
      const v=bytes.charCodeAt(i)-128;
      pcm[i]=Math.sign(v)*(256**(Math.abs(v)/127)-1)/255;
    }
    const source=ctx.createBufferSource();
    source.buffer=buf;
    const low=ctx.createBiquadFilter();
    low.frequency.value=4200;
    const volume=ctx.createGain();
    volume.gain.value=.8;
    const high=ctx.createBiquadFilter();
    high.type='highpass';high.frequency.value=135;
    volume.gain.setValueAtTime(0,ctx.currentTime);
    volume.gain.linearRampToValueAtTime(.85,ctx.currentTime+.009);
    volume.gain.setTargetAtTime(0,ctx.currentTime+Math.max(.01,buf.duration-.026),.006);
    source.connect(high).connect(low).connect(volume).connect(this.sfxBus);
    this.duck?.gain.setTargetAtTime(.37,ctx.currentTime,.055);
    source.onended=()=>{
      if(this.transmission!==source)return;
      this.transmission=undefined;
      this.duck?.gain.setTargetAtTime(1,ctx.currentTime,.38);
    };
    this.transmission=source;
    source.start();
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
    if (!ctx || ctx.state !== 'running' || !this.musicBus || !this.sfxBus) return;
    if (!this.score) {
      this.ambience?.gain.setTargetAtTime(0, ctx.currentTime, .12);
      this.score = new OpeningScore(ctx, this.musicBus, this.sfxBus);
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
  private levels = { master: 0.7, sfx: 1, music: 0.8, footsteps: .3 };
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

  get mode(): SoundMode {
    return this.settings.mode;
  }

  /** M key: all → effects only → off → all (remembered). Returns the new mode. */
  cycleMode(): SoundMode {
    const order: SoundMode[] = ['all', 'sfx', 'off'];
    this.settings.mode = order[(order.indexOf(this.settings.mode) + 1) % order.length]!;
    this.applyVolume();
    saveSettings(this.settings);
    return this.settings.mode;
  }

  /** Options menu: master, effects and music volumes (0..1). */
  setLevels(master: number, sfx: number, music: number, footsteps=.3): void {
    this.levels = { master, sfx, music, footsteps };
    this.applyVolume();
  }

  /** Per frame: the score follows the day (bright) and night (dark). */
  update(daylight: number): void {
    this.daylight = daylight;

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
    if (options.at) {
      const dx = options.at.x - this.listenerX;
      const dz = options.at.z - this.listenerZ;
      const d = Math.hypot(dx, dz);
      if (d > HEARING_RANGE) return;
      gain = 1 / (1 + d / 8);
      // Right of the view direction = positive pan (forward × up).
      if (d > 0.5) pan = Math.max(-0.8, Math.min(0.8, ((dx * -this.listenerFZ + dz * this.listenerFX) / d) * 0.8));
    }
    this.lastPlayed.set(cue, ctx.currentTime);
    const out = ctx.createGain();
    out.gain.value = gain*(step?this.levels.footsteps:1);
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    out.connect(panner).connect(this.sfxBus);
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
      // Effects and music each have a bus, for the options menu sliders.
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value=0;
      this.sfxBus.connect(this.master);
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
      this.echoIn = echoIn;
      // The score has its own bus, so "effects only" can silence just the music.
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value=0;
      this.duck=ctx.createGain();
      this.musicBus.connect(this.duck).connect(this.master);
      this.ambience = ctx.createGain();
      this.ambience.connect(this.musicBus);
      this.music = new AmbientMusic(ctx, this.ambience);
      this.music.update(this.daylight);
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  };

  private applyVolume(): void {
    const mode = this.settings.mode;
    const { master, sfx, music } = this.levels;
    if (this.master&&this.ctx) this.master.gain.setTargetAtTime(mode==='off'?0:master,this.ctx.currentTime,.012);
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
