import {voice} from './VaultScore.ts';
import type { SoundKit } from './AudioEngine.ts';

/**
 * The game's sounds, each one a small synthesis recipe (oscillators and
 * filtered noise with envelopes). Creature voices and instruments use original synthesized samples.
 *
 * Direction: there is no air on the Moon, so what you hear is what reaches
 * you through the suit: dull, low thumps through the boots, muffled blasts,
 * and the clean beeps of the helmet's own electronics.
 */
export type SoundCue =
  | 'suit-rub' | 'grab' | 'lab-room' | 'lens' | 'hull-creak' | 'tumble' | 'ringing' | 'grit' | 'far-blast' | 'bloom'
  | 'boss-slam' | 'shield-hit'
  | 'lance-shot' | 'lance-shell' | 'lance-ward' | 'lance-stone' | 'lance-crit'
  | 'lunge-warn' | 'suit-leak'
  | 'vault-lock' | 'vault-break' | 'wing-call' | 'spine-call'
  | 'rock-chirp' | 'rock-hurt' | 'rock-defeat'
  | 'step' | 'ice-step' | 'sand-step' | 'vault-step'
  | 'jet-on' | 'jet-off' | 'rover-on' | 'rover-off'
  | 'depart' | 'dock' | 'portal' | 'fault' | 'valve' | 'thaw'
  | 'amber' | 'water' | 'harvest' | 'turn-gravity'
  | 'takeoff'
  | 'land'
  | 'radar'
  | 'pulse-ready'
  | 'pulse-jump'
  | 'push'
  | 'push-hit'
  | 'pickup'
  | 'warning'
  | 'radio'
  | 'helmet'
  | 'descent'
  | 'lost-link'
  | 'return-one' | 'return-two' | 'return-three'
  | 'separate' | 'hull' | 'burn'
  | 'uplink'
  | 'bellOne' | 'bellTwo' | 'bellThree' | 'gardenSong'
  | 'collins-echo'
  | 'reply'
  | 'rootBreath' | 'prismChime'
  | 'deafArrival' | 'seismicBeat'
  | 'glyph'
  | 'mayday'
  | 'homecoming'
  | 'luna-call'
  | 'luna-mugs' | 'mug-tap' | 'mug-long'
  | 'discovery'
  | 'ui-open'
  | 'ui-close'
  | 'build' | 'tool-lock' | 'tool-wire'
  | 'built'
  | 'door'
  | 'sleep'
  | 'plant'
  | 'air-alarm'
  | 'air-refill'
  | 'blackout'
  | 'slide-grit'
  | 'rim-static'
  | 'coil-on'
  | 'rock-crack'
  | 'pass-clear'
  | 'meteor-rumble'
  | 'meteor-incoming'
  | 'meteor-impact'
  | 'creature-chirp'
  | 'creature-hurt'
  | 'creature-defeat'
  | 'creature-capture'
  | 'emerge';

type Recipe = (kit: SoundKit, intensity: number) => void;

interface ToneSpec {
  type?: OscillatorType;
  freq: number;
  /** Glide to this frequency over the decay. */
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  /** Also feed the helmet echo. */
  echo?: number;
}

interface NoiseSpec {
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  echo?: number;
}

function envelope(kit: SoundKit, at: number, attack: number, decay: number, peak: number, echo = 0): GainNode {
  const g = kit.ctx.createGain();
  const t0 = kit.now + at;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  g.connect(kit.out);
  if (echo > 0) {
    const send = kit.ctx.createGain();
    send.gain.value = echo;
    g.connect(send).connect(kit.echo);
  }
  return g;
}

function tone(kit: SoundKit, s: ToneSpec): void {
  const at = s.at ?? 0;
  const attack = s.attack ?? 0.005;
  const osc = kit.ctx.createOscillator();
  osc.type = s.type ?? 'sine';
  const t0 = kit.now + at;
  osc.frequency.setValueAtTime(s.freq, t0);
  if (s.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, s.to), t0 + attack + s.decay);
  osc.connect(envelope(kit, at, attack, s.decay, s.gain, s.echo));
  osc.start(t0);
  osc.stop(t0 + attack + s.decay + 0.05);
}

function noise(kit: SoundKit, s: NoiseSpec): void {
  const at = s.at ?? 0;
  const attack = s.attack ?? 0.005;
  const src = kit.ctx.createBufferSource();
  src.buffer = kit.noise;
  // Long filter sweeps must outlast even the latest random sample offset.
  src.loop = true;
  // Start somewhere random in the buffer so repeats never sound identical.
  const offset = kit.random() * (kit.noise.duration - 1);
  const filter = kit.ctx.createBiquadFilter();
  filter.type = s.filter;
  filter.Q.value = s.q ?? 0.8;
  const t0 = kit.now + at;
  filter.frequency.setValueAtTime(s.freq, t0);
  if (s.to !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, s.to), t0 + attack + s.decay);
  src.connect(filter).connect(envelope(kit, at, attack, s.decay, s.gain, s.echo));
  src.start(t0, offset);
  src.stop(t0 + attack + s.decay + 0.05);
}

/** A little random spread around 1 (pitch variation). */
const vary = (kit: SoundKit, amount: number): number => 1 + (kit.random() - 0.5) * 2 * amount;

// A soft brush of the sole. Keep pitched transients for jumps and hard landings.
function boot(kit:SoundKit,k:number,hz:number){
  const weight=(.56+.44*k)*vary(kit,.17);
  const cutoff=hz*vary(kit,.19);
  noise(kit,{filter:'lowpass',freq:cutoff,to:190,attack:.024,decay:.215,gain:.24*weight});
  noise(kit,{at:.018,filter:'bandpass',freq:cutoff*1.55,to:380,attack:.038,decay:.17,gain:.062*weight});
}

function latch(kit:SoundKit,at:number,hz:number){
  noise(kit,{filter:'bandpass',at,freq:hz*3.2,q:1.4,decay:.043,gain:.14});
  tone(kit,{freq:hz,to:hz*.78,at,decay:.073,gain:.064,type:'triangle'});
}

export const soundRecipes: Record<SoundCue, Recipe> = {
  // --- Body (heard through the boots)
  step:(kit,k)=>boot(kit,k,485),
  'ice-step':(kit,k)=>boot(kit,k,965),
  'sand-step':(kit,k)=>boot(kit,k,700),
  'vault-step':(kit,k)=>boot(kit,k,370),
  takeoff: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 500, to: 1100, q: 1.2, attack: 0.02, decay: 0.16, gain: 0.08 });
    tone(kit, { freq: 85, to: 60, decay: 0.1, gain: 0.08 });
  },
  land: (kit, k) => {
    noise(kit, { filter: 'lowpass', freq: 300 + 300 * k, to: 90, decay: 0.18 + 0.15 * k, gain: 0.12 + 0.2 * k });
    if(k>.24)latch(kit,.047,314*vary(kit,.12));
    tone(kit, { freq: 95, to: 38, decay: 0.2 + 0.15 * k, gain: 0.095 + 0.21 * k });
  },

  // --- Pulsador
  'pulse-ready': (kit, k) => {
    const pitch = k < 1 ? 440 : 587;
    tone(kit, { type: 'triangle', freq: pitch, at: 0, decay: 0.16, gain: 0.075 });
    tone(kit, { freq: pitch * 1.5, at: 0.075, decay: 0.24, gain: 0.063, echo: 0.1 });
  },
  'pulse-jump': (kit) => {
    tone(kit, { freq: 150, to: 44, decay: 0.38, gain: 0.42 });
    noise(kit, { filter: 'bandpass', freq: 900, to: 180, q: 1.4, decay: 0.32, gain: 0.22 });
    tone(kit, { type: 'triangle', freq: 690, to: 315, decay: 0.22, gain: 0.08, echo: 0.3 });
  },
  push: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 1700, to: 260, q: 1.1, decay: 0.38, gain: 0.36 });
    tone(kit, { freq: 120, to: 46, decay: 0.32, gain: 0.34 });
    latch(kit,0,914);
    tone(kit,{freq:655*vary(kit,.058),to:185,decay:.216,gain:.107,echo:.21});
  },
  'push-hit': (kit,k) => {
    latch(kit,.019,790*vary(kit,.13));
    noise(kit,{filter:'bandpass',freq:1900,to:420,decay:.135,gain:.16*k});
    const v = vary(kit, 0.1);
    tone(kit, { type: 'triangle', freq: 190 * v, to: 115 * v, decay: 0.16, gain: 0.22 });
    noise(kit, { filter: 'lowpass', freq: 900, to: 200, decay: 0.12, gain: 0.16 });
  },

  // --- Helmet electronics and interface
  radar:kit=>{
    tone(kit,{freq:420,to:1060,decay:.16,gain:.085});
    tone(kit,{freq:1170,to:930,at:.16,decay:.25,gain:.05,echo:.15});
  },
  pickup: (kit) => {
    const step = [1, 1.122, 1.335][Math.floor(kit.random() * 3)]!;
    noise(kit, { filter: 'bandpass', freq: 1500 * vary(kit, .2), to: 700, decay: .07, gain: .16 });
    tone(kit, { freq: 170, to: 95, decay: .07, gain: .12 });
    tone(kit, { type: 'triangle', freq: 587 * step, at: .045, decay: .13, gain: .07 });
    tone(kit, { freq: 880 * step, at: .1, decay: .24, gain: .07, echo: .2 });
  },
  warning: (kit) => {
    tone(kit, { type: 'triangle', freq: 330, decay: 0.16, gain: 0.09 });
    tone(kit, { type: 'triangle', freq: 247, at: 0.14, decay: 0.22, gain: 0.09 });
  },
  helmet: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 550, to: 1250, q: 1.6, attack: .44, decay: .49, gain: .095 });
    noise(kit, { filter: 'bandpass', freq: 940, to: 300, q: .8, at: 1.05, attack: .22, decay: .96, gain: .066 });
  },
  descent: (kit) => {
    for (const at of [0, .68, 1.36]) tone(kit, { type: 'triangle', freq: 540, at, decay: .31, gain: .095 });
    noise(kit, { filter: 'lowpass', freq: 130, to: 820, attack: 1.75, decay: .52, gain: .29 });
  },
  'lost-link': (kit) => {
    noise(kit, { filter: 'bandpass', freq: 2500, to: 420, q: 1, attack: .035, decay: .29, gain: .155 });
    tone(kit, { freq: 1050, to: 150, decay: .21, gain: .046 });
  },
  'return-one': kit => tone(kit, { freq: 392, decay: .92, gain: .086, echo: .37 }),
  'return-two': kit => tone(kit, { freq: 588, decay: .92, gain: .086, echo: .37 }),
  'return-three': kit => tone(kit, { freq: 523.25, decay: 1.32, gain: .098, echo: .42 }),
  burn: kit => {
    noise(kit, {filter:'lowpass',freq:330,to:140,attack:.38,decay:1.84,gain:.22});
    tone(kit, {type:'triangle',freq:82,to:58,decay:1.56,gain:.072});
  },
  separate: kit => {
    for(const at of [0,.11]) noise(kit,{filter:'bandpass',freq:1900,to:250,q:.8,at,decay:.26,gain:.19});
    tone(kit,{freq:155,to:49,decay:.51,gain:.18});
  },
  hull: kit => {
    for (const at of [.06,.19,.37]) noise(kit,{at,filter:'bandpass',freq:2600,to:360,q:.7,decay:.36,gain:.32});
    noise(kit,{filter:'lowpass',freq:1850,to:85,decay:1.15,gain:.68});
    tone(kit,{freq:148,to:42,decay:1.32,gain:.38});
  },
  uplink: (kit) => {
    for (const at of [0,.42,.84]) tone(kit, { type: 'triangle', freq: 784, at, decay: .15, gain: .065 });
  },
  bellOne: kit=>tone(kit,{freq:392,decay:1,gain:.18,echo:.25}),
  bellTwo: kit=>tone(kit,{freq:523.25,decay:1,gain:.18,echo:.25}),
  bellThree: kit=>tone(kit,{freq:659.25,decay:1,gain:.18,echo:.25}),
  'vault-lock':kit=>{
    // Dry paired jaw clicks cut through both the score and the echo.
    for(const at of [0,.126]){
      noise(kit,{at,filter:'bandpass',freq:2600,to:780,q:1.8,decay:.18,gain:.48});
      tone(kit,{at,type:'triangle',freq:at?622:466,to:at?490:350,decay:.23,gain:.17});
    }
    voice(kit.ctx,kit.out,'rock',kit.now+.18,.35,.81,.14,.61);
  },
  'lunge-warn':kit=>{
    voice(kit.ctx,kit.out,'salt',kit.now,.52,.85,0,.26);
    voice(kit.ctx,kit.out,'salt',kit.now+.28,.48,1.28,0,.3);
  },
  'boss-slam':kit=>{
    voice(kit.ctx,kit.out,'drum',kit.now,.54,.72);
    voice(kit.ctx,kit.out,'rock',kit.now+.056,.39,.58,.06,.98);
    noise(kit,{filter:'lowpass',freq:1620,to:115,decay:.76,gain:.45});
    tone(kit,{freq:96,to:37,decay:.71,gain:.21});
    for(let i=0;i<5;i++)noise(kit,{filter:'bandpass',freq:1260*vary(kit,.58),at:.12+kit.random()*.46,decay:.15,gain:.145});
  },
  // The Lance: a plucked string of light. Short, because it fires four times a second.
  'lance-shot':kit=>{
    const f=vary(kit,.05);
    tone(kit,{type:'triangle',freq:1320*f,to:310,attack:.002,decay:.12,gain:.13});
    tone(kit,{freq:660*f,to:990*f,at:.012,decay:.16,gain:.05,echo:.18});
    tone(kit,{freq:150,to:52,decay:.1,gain:.2});
    noise(kit,{filter:'highpass',freq:3400,to:6200,decay:.07,gain:.07});
  },
  'lance-shell':kit=>{
    voice(kit.ctx,kit.out,'steel',kit.now+.02,.2,1.5+kit.random()*.5,0,.16);
    noise(kit,{filter:'bandpass',freq:2300*vary(kit,.3),to:900,q:2.4,at:.02,decay:.11,gain:.17});
  },
  'lance-ward':kit=>{
    tone(kit,{freq:430*vary(kit,.12),to:760,at:.02,decay:.22,gain:.09,echo:.3});
    noise(kit,{filter:'bandpass',freq:1500,to:3200,q:3,at:.02,decay:.14,gain:.08});
  },
  'lance-stone':kit=>noise(kit,{filter:'lowpass',freq:1300*vary(kit,.3),to:240,at:.03,decay:.13,gain:.2}),
  'lance-crit':kit=>{
    tone(kit,{freq:96,to:34,decay:.42,gain:.34});
    for(const [i,f] of [784,1175,1568].entries())tone(kit,{type:'triangle',freq:f,at:.02+i*.045,decay:.42,gain:.1,echo:.32});
    noise(kit,{filter:'highpass',freq:1800,to:7000,decay:.24,gain:.18});
  },
  'shield-hit':kit=>{
    voice(kit.ctx,kit.out,'steel',kit.now,.49,.77,0,.31);
    for(const [i,freq] of [660,415,277].entries())tone(kit,{at:.043+i*.069,type:'triangle',freq,decay:.218,gain:.107});
  },
  'suit-leak':kit=>{
    tone(kit,{freq:148,to:59,decay:.177,gain:.205});
    noise(kit,{filter:'highpass',freq:4200,to:1700,attack:.015,decay:.58,gain:.105});
    tone(kit,{type:'triangle',at:.08,freq:880,to:440,decay:.3,gain:.14});
  },
  'wing-call':kit=>{
    voice(kit.ctx,kit.out,'salt',kit.now,.69,.72);
    voice(kit.ctx,kit.out,'salt',kit.now+.18,.42,1.17);
    noise(kit,{filter:'highpass',freq:3500,to:600,attack:.19,decay:.92,gain:.105});
  },
  'spine-call':kit=>{
    voice(kit.ctx,kit.out,'rock',kit.now,.74,.64);
    voice(kit.ctx,kit.out,'steel',kit.now+.13,.41,.54);
  },
  'vault-break': kit=>{
    voice(kit.ctx,kit.out,'steel',kit.now,.44,1.27,0,.42);
    for(const [i,f] of [220,329.63,440,659.25,880].entries())tone(kit,{freq:f,at:i*.088,decay:.95,gain:.11,echo:.36});
    noise(kit,{filter:'highpass',freq:2500,to:8300,decay:.42,gain:.17});
  },
  gardenSong: kit=>[523.25,392,659.25].forEach((freq,i)=>tone(kit,{freq,at:i*.68,decay:.88,gain:.18,echo:.18})),
  'collins-echo': kit => {
    // Our three notes, then a higher reply in reverse order.
    [392,588,523.25].forEach((freq,i)=>{
      tone(kit,{freq,at:i*.24,decay:.42,gain:.083});
      tone(kit,{freq:freq*1.5,at:1.36+(2-i)*.24,decay:.83,gain:.09,echo:.38});
    });
  },
  reply: kit => {
    [392,588,523.25,392,588,523.25,784].forEach((freq,i) => tone(kit,{freq,at:[0,.29,.58,1.55,1.84,2.13,2.68][i]!,decay:i===6?2:.6,gain:.14,echo:.28}));
  },
  rootBreath: kit => [147,220,294].forEach((freq,i)=>
    tone(kit,{freq,to:freq*1.04,at:i*.33,decay:1.5,gain:.044,echo:.3})),
  prismChime: kit => [1175,880,1568,587].forEach((freq,i)=>
    tone(kit,{freq,at:i*.14,decay:1.25,gain:.037,echo:.46})),
  // Everything sinks, then two beats of something very large.
  deafArrival: kit => {
    tone(kit, { type: 'triangle', freq: 210, to: 44, attack: .05, decay: 1.3, gain: .11 });
    for (const [at, gain] of [[1.35, .3], [1.68, .2]] as const) tone(kit, { freq: 52, to: 36, at, attack: .012, decay: .4, gain });
  },
  seismicBeat: kit => {
    for (const [at, gain] of [[.2, .3], [.6, .2]] as const) tone(kit, { freq: 50, to: 34, at, attack: .012, decay: .42, gain });
    noise(kit, { filter: 'bandpass', freq: 3100, q: 5, at: .18, decay: .5, gain: .035 });
  },
  glyph: (kit) => {
    [392, 588, 523.25].forEach((freq,i) => tone(kit, { freq, at: .24*i, decay: .65, gain: .08, echo: .36 }));
  },
  mayday: kit => {
    // Three dots, three dashes, three dots.
    let at=0;
    for(const dash of [false,false,false,true,true,true,false,false,false]){
      tone(kit,{freq:735,at,decay:dash?.23:.067,gain:.069});
      at+=dash?.35:.15;
    }
  },
  homecoming: kit => {
    for(const [i,freq] of [196,293.66,392,493.88,440,392].entries()){
      const at=[0,.26,.6,1.04,1.57,2.02][i]!;
      tone(kit,{freq,at,decay:1.75,gain:.092,echo:.21});
      tone(kit,{freq:freq/2,at,decay:2.2,gain:.045});
    }
  },
  'luna-call': (kit) => {
    for (const at of [0.45, 0.66, 0.92]) tone(kit, { freq: 840, at, decay: at > 0.9 ? 0.42 : 0.1, gain: 0.07 });
  },
  'luna-mugs': (kit) => {
    for (const at of [0.65, 0.86, 1.12]) tone(kit, { type: 'triangle', freq: 840, at, decay: at > 1 ? 0.52 : 0.14, gain: 0.09 });
    [630, 756, 945, 1260].forEach((freq, i) => tone(kit, { type: 'triangle', freq, at: 1.85 + i * 0.11, decay: 0.42, gain: 0.055 }));
  },
  'mug-tap': (kit) => tone(kit, { type: 'triangle', freq: 840, decay: 0.15, gain: 0.17 }),
  'mug-long': (kit) => {
    tone(kit, { type: 'triangle', freq: 840, decay: 0.95, gain: 0.17, echo: 0.3 });
    tone(kit, { type: 'triangle', freq: 1680, decay: 0.4, gain: 0.04 });
  },
  radio:kit=>{
    noise(kit,{filter:'bandpass',freq:2350,to:1520,q:2,decay:.17,gain:.079});
    tone(kit,{freq:880,at:.018,decay:.084,gain:.043});
  },
  discovery: (kit) => {
    // Rising pentatonic arpeggio over a soft low note, with echo.
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => tone(kit, { type: 'triangle', freq: f, at: i * 0.085, decay: 0.55, gain: 0.08, echo: 0.55 }));
    for (const f of [261.63, 392, 493.88]) tone(kit, { freq: f, attack: 0.12, decay: 1.7, gain: 0.05, echo: 0.4 });
    tone(kit, { freq: 65.4, attack: 0.02, decay: 0.9, gain: 0.12 });
    tone(kit, { freq: 1568, at: 0.42, decay: 1.4, gain: 0.03, echo: 0.8 });
  },
  'ui-open':kit=>{
    latch(kit,0,703);
    tone(kit,{freq:880,at:.036,decay:.123,gain:.036});
  },
  'ui-close':kit=>latch(kit,0,453),

  'jet-on':kit=>{
    latch(kit,0,718);
    noise(kit,{at:.018,filter:'bandpass',freq:470,to:2100,attack:.049,decay:.27,gain:.22});
    tone(kit,{freq:96,to:266,decay:.26,gain:.089});
  },
  'jet-off':kit=>{
    noise(kit,{filter:'bandpass',freq:1900,to:350,decay:.24,gain:.138});
    latch(kit,.097,430);
  },
  'rover-on':kit=>{
    latch(kit,0,500);latch(kit,.113,310);
    tone(kit,{type:'triangle',at:.12,freq:42,to:123,attack:.12,decay:.48,gain:.106});
    tone(kit,{freq:587,at:.32,decay:.16,gain:.045});
  },
  'rover-off':kit=>{
    tone(kit,{type:'triangle',freq:108,to:39,decay:.45,gain:.095});
    latch(kit,.21,350);
  },
  depart:kit=>{
    latch(kit,0,490);latch(kit,.09,622);
    noise(kit,{filter:'lowpass',at:.12,freq:280,to:1450,attack:.49,decay:2.24,gain:.43});
    noise(kit,{filter:'bandpass',at:.22,freq:660,to:119,attack:.68,decay:2.9,gain:.3});
    tone(kit,{type:'triangle',freq:46,to:127,attack:.28,decay:2.66,gain:.143});
    tone(kit,{freq:135,to:498,at:.24,attack:.51,decay:1.95,gain:.047,echo:.24});
  },
  dock:kit=>{
    noise(kit,{filter:'bandpass',freq:920,to:270,attack:.02,decay:.34,gain:.16});
    latch(kit,.064,392);latch(kit,.18,291);
    for(const [i,freq] of [440,587,880].entries())tone(kit,{freq,at:.23+i*.094,decay:.44,gain:.071,echo:.15});
  },
  portal:kit=>{
    noise(kit,{filter:'bandpass',freq:175,to:2600,q:1.35,attack:.28,decay:1.36,gain:.22});
    for(const [i,freq] of [146.83,220,293.66,440,659.25].entries()){
      tone(kit,{freq:freq*.93,to:freq,at:i*.065,attack:.125,decay:1.72,gain:.075,echo:.38});
    }
  },
  fault:kit=>{
    for(const [i,freq] of [493,370,370].entries())tone(kit,{freq,type:'triangle',at:i*.18,decay:.21,gain:.082});
  },
  valve:kit=>{
    for(let i=0;i<5;i++)latch(kit,i*.058,460+i*39);
    noise(kit,{filter:'bandpass',freq:3100,to:472,at:.22,attack:.07,decay:1.27,gain:.234});
  },
  thaw:kit=>{
    for(let i=0;i<7;i++)tone(kit,{freq:800+kit.random()*1400,decay:.21,gain:.038,at:i*.069,echo:.18});
    noise(kit,{filter:'lowpass',freq:1660,to:170,attack:.16,decay:.64,gain:.27});
  },
  amber:kit=>{
    for(const at of [0,.102,.16])latch(kit,at,360*vary(kit,.22));
    for(const [i,freq] of [587,881,1394].entries())tone(kit,{at:.12+i*.044,freq,decay:.59,gain:.059,echo:.23});
  },
  water:kit=>{
    for(const [i,freq] of [442,660,880].entries())tone(kit,{at:i*.126,freq,to:freq*1.91,decay:.16,gain:.068,echo:.31});
  },
  harvest:kit=>{
    noise(kit,{filter:'bandpass',freq:2100,to:500,attack:.042,decay:.31,gain:.16});
    for(const [i,freq] of [294,440,587].entries())tone(kit,{at:.075+i*.096,freq,to:freq*1.08,decay:.24,gain:.071});
  },
  'turn-gravity':kit=>{
    noise(kit,{filter:'bandpass',freq:110,to:1330,q:1.4,attack:.23,decay:.64,gain:.25});
    tone(kit,{freq:74,to:294,attack:.14,decay:.68,gain:.11,echo:.24});
  },
  // --- Cutscene foley
  'suit-rub': kit => {
    // Heavy fabric folding: two strokes, never quite the same.
    for (const at of [0, .16 + kit.random() * .07]) {
      noise(kit, { filter: 'bandpass', freq: 1500 * vary(kit, .25), to: 700, q: .7, at, attack: .07, decay: .2, gain: .085 });
      noise(kit, { filter: 'highpass', freq: 3800, at: at + .02, attack: .05, decay: .1, gain: .02 });
    }
  },
  grab: kit => {
    noise(kit, { filter: 'lowpass', freq: 900, to: 180, decay: .13, gain: .34 });
    tone(kit, { freq: 150, to: 74, decay: .14, gain: .2 });
    noise(kit, { filter: 'bandpass', freq: 1900, to: 900, at: .05, attack: .03, decay: .16, gain: .07 });
  },
  'lab-room': kit => {
    // Night shift at the observatory: ventilation, a relay, a far teletype.
    noise(kit, { filter: 'lowpass', freq: 260, attack: 1, decay: 5, gain: .1 });
    tone(kit, { freq: 60, attack: 1, decay: 5, gain: .03 });
    for (let i = 0; i < 9; i++) noise(kit, { filter: 'bandpass', freq: 2600 * vary(kit, .1), q: 3, at: 1.1 + i * .085 + kit.random() * .03, decay: .025, gain: .05, echo: .3 });
    latch(kit, 3.1, 520);
  },
  lens: kit => {
    // The telescope turret: motor, then the click of the lens.
    tone(kit, { type: 'triangle', freq: 210, to: 260, attack: .04, decay: .26, gain: .035 });
    for (let i = 0; i < 5; i++) noise(kit, { filter: 'bandpass', freq: 3200, q: 3, at: i * .045, decay: .02, gain: .05 });
    latch(kit, .28, 640);
  },
  'hull-creak': kit => {
    for (const at of [0, .31]) {
      tone(kit, { type: 'sawtooth', freq: 74 * vary(kit, .15), to: 51, at, attack: .1, decay: .5, gain: .05, echo: .3 });
      noise(kit, { filter: 'bandpass', freq: 420, to: 250, q: 9, at, attack: .08, decay: .46, gain: .3 });
    }
  },
  tumble: kit => {
    for (let i = 0; i < 7; i++) {
      const at = i * .24 + kit.random() * .1;
      noise(kit, { filter: 'bandpass', freq: 700 + kit.random() * 1500, to: 260, at, decay: .14, gain: .15 });
      tone(kit, { freq: 120 * vary(kit, .3), to: 60, at, decay: .12, gain: .1 });
    }
    noise(kit, { filter: 'bandpass', freq: 240, to: 1500, attack: 2.6, decay: .5, gain: .24 });
  },
  ringing: kit => {
    // Ears after the crash: a high tone over a muffled world.
    tone(kit, { freq: 3150, attack: .02, decay: 4.2, gain: .022 });
    tone(kit, { freq: 3163, attack: .02, decay: 3.6, gain: .016 });
    noise(kit, { filter: 'lowpass', freq: 190, to: 60, attack: .3, decay: 2.8, gain: .14 });
  },
  grit: kit => {
    for (let i = 0; i < 8; i++) noise(kit, { filter: 'bandpass', freq: 1300 * vary(kit, .6), at: kit.random() * .7, decay: .06, gain: .06 });
    noise(kit, { filter: 'lowpass', freq: 600, to: 200, attack: .1, decay: .5, gain: .1 });
  },
  'far-blast': kit => {
    // The Earth is too far to hear. You feel it in the ground, late.
    tone(kit, { freq: 44, to: 26, attack: .5, decay: 2.8, gain: .3 });
    noise(kit, { filter: 'lowpass', freq: 95, to: 38, attack: .6, decay: 2.6, gain: .3 });
  },
  bloom: kit => {
    for (const [i, f] of [523.25, 587.33, 784, 880, 1174.66, 1568].entries())
      tone(kit, { freq: f, at: i * .13, attack: .03, decay: 1.3, gain: .04, echo: .6 });
    noise(kit, { filter: 'bandpass', freq: 700, to: 2600, attack: .7, decay: 1.2, gain: .045, echo: .4 });
  },

  // --- Machines
  build: kit=>{
    // Two sprung latches, then the sleeve clicks into its seat.
    for(const at of [0,.105,.31]){
      noise(kit,{filter:'bandpass',freq:3500,to:1700,q:1.6,at,decay:.056,gain:.24});
      tone(kit,{type:'triangle',freq:at===.31?740:1150,at,decay:.085,gain:.074});
      tone(kit,{freq:at===.31?1480:1860,at,decay:.13,gain:.031,echo:.09});
    }
  },
  'tool-lock':kit=>{
    noise(kit,{filter:'bandpass',freq:1720,to:2670,q:4,attack:.065,decay:.35,gain:.13});
    for(let i=0;i<6;i++)tone(kit,{type:'triangle',freq:860+i*52,at:i*.046,decay:.046,gain:.048});
    tone(kit,{freq:587,at:.34,decay:.14,gain:.106,echo:.12});
  },
  'tool-wire':kit=>{
    for(const at of [0,.075,.23,.29]){
      noise(kit,{filter:'highpass',freq:4000,at,decay:.06,gain:.105});
    }
    tone(kit,{freq:784,at:.31,decay:.18,gain:.072});
    tone(kit,{freq:988,at:.4,decay:.23,gain:.065,echo:.15});
  },
  built:kit=>{
    for(const [i,freq] of [523.25,659.25,784,1046.5].entries()){
      tone(kit,{freq,at:i*.084,attack:.009,decay:.49,gain:.083,echo:.18});
      tone(kit,{type:'triangle',freq:freq*2,at:i*.084,decay:.15,gain:.023});
    }
  },
  door: (kit) => {
    noise(kit, { filter: 'bandpass', freq: 1100, to: 300, q: 0.9, attack: 0.05, decay: 0.9, gain: 0.12 });
    tone(kit, { freq: 80, to: 45, at: 0.75, decay: 0.3, gain: 0.25 });
  },
  sleep: (kit) => {
    tone(kit, { freq: 392, to: 262, attack: 0.3, decay: 1.6, gain: 0.06, echo: 0.4 });
    tone(kit, { freq: 196, attack: 0.4, decay: 1.8, gain: 0.05 });
  },

  plant: (kit) => {
    for(const at of [.024,.07,.135])noise(kit,{at,filter:'bandpass',freq:1090*vary(kit,.45),decay:.094,gain:.097});
    noise(kit, { filter: 'lowpass', freq: 700, to: 200, decay: 0.2, gain: 0.1 });
    tone(kit, { type: 'triangle', freq: 440, to: 660, at: 0.08, decay: 0.2, gain: 0.06, echo: 0.3 });
  },

  'air-alarm': (kit) => {
    tone(kit, { type: 'triangle', freq: 1046, decay: 0.08, gain: 0.04 });
    tone(kit, { type: 'triangle', freq: 1046, at: 0.14, decay: 0.08, gain: 0.04 });
  },
  'air-refill': (kit) => {
    noise(kit, { filter: 'highpass', freq: 1800, to: 3200, attack: 0.15, decay: 1.2, gain: 0.07 });
    tone(kit, { type: 'triangle', freq: 523, to: 784, at: 0.6, decay: 0.3, gain: 0.05 });
  },
  blackout: (kit) => {
    tone(kit, { freq: 220, to: 55, attack: 0.1, decay: 1.6, gain: 0.12 });
    noise(kit, { filter: 'lowpass', freq: 400, to: 60, decay: 1.4, gain: 0.08 });
  },

  'slide-grit': (kit, k) => {
    const v = vary(kit, 0.14);
    noise(kit, { filter: 'bandpass', freq: (390 + k * 560) * v, to: 270, q: 0.8, attack: 0.055, decay: 0.34, gain: 0.045 + k * 0.085 });
    noise(kit, { filter: 'highpass', freq: 2100 * v, at: kit.random() * 0.08, decay: 0.075, gain: 0.008 + 0.012 * k });
  },
  'rim-static': (kit, k) => {
    // Charge striking the suit, heard inside the helmet.
    noise(kit, { filter: 'bandpass', freq: 280, to: 580, q: 0.9, attack: 0.28, decay: 1.25, gain: 0.13 * k });
    for (let i = 0; i < 5; i++) {
      noise(kit, { filter: 'highpass', freq: 2400, at: kit.random() * 0.62, decay: 0.035, gain: 0.033 * k });
    }
  },
  'coil-on': (kit) => {
    tone(kit, { freq: 78, to: 310, attack: 0.32, decay: 1.2, gain: 0.083 });
    for (const [i, freq] of [392, 587, 784].entries()) tone(kit, { freq, at: 0.5 + 0.12 * i, decay: 0.42, gain: 0.05, echo: 0.16 });
  },
  'rock-crack': (kit, k) => {
    noise(kit, { filter: 'bandpass', freq: 1250, to: 130, q: 0.65, decay: 0.38, gain: 0.27 });
    tone(kit, { type: 'triangle', freq: 96 + k * 90, to: 47, decay: 0.52, gain: 0.17 });
    for (let i = 0; i < 4; ++i) noise(kit, { filter: 'lowpass', freq: vary(kit, 0.45) * 760, at: 0.11 + kit.random() * 0.38, decay: 0.14, gain: 0.15 });
  },
  'pass-clear': (kit) => {
    noise(kit, { filter: 'lowpass', freq: 540, to: 58, attack: 0.12, decay: 2, gain: 0.36 });
    for (const [i, freq] of [196, 294, 392, 494].entries()) tone(kit, { freq, at: 0.48 + 0.17 * i, attack: 0.085, decay: 1.45, gain: 0.063, echo: 0.18 });
  },

  // --- Meteor showers (felt through the ground more than heard)
  'meteor-rumble': (kit) => {
    noise(kit, { filter: 'lowpass', freq: 160, to: 60, attack: 0.8, decay: 2.5, gain: 0.25 });
    tone(kit, { freq: 41, to: 33, attack: 0.8, decay: 2.4, gain: 0.18 });
  },
  'meteor-incoming': (kit) => {
    tone(kit, { freq: 960, to: 210, attack: 1.37, decay: 0.41, gain: 0.066 });
    noise(kit, { filter: 'bandpass', freq: 1940, to: 320, q: 2.2, attack: 1.48, decay: 0.34, gain: 0.26 });
  },
  'meteor-impact': (kit) => {
    tone(kit, { freq: 138, to: 36, decay: 0.94, gain: 0.35 });
    tone(kit, { type: 'triangle', freq: 81, to: 46, at: 0.095, decay: 1.38, gain: 0.21 });
    for (let i = 0; i < 6; i++) noise(kit, { filter: 'bandpass', freq: 1100 * vary(kit, 0.65), at: 0.18 + kit.random() * 0.62, decay: 0.12, gain: 0.16 });
    noise(kit, { filter: 'lowpass', freq: 1200, to: 80, decay: 1.1, gain: 0.45 });
    noise(kit, { filter: 'bandpass', freq: 3000, to: 900, q: 1, at: 0.05, decay: 0.5, gain: 0.08, echo: 0.3 });
  },

  // Rasping split call of the Saltador and the hard shell of the Pedrisco.
  'creature-chirp':kit=>{
    // Three habits: a curious double call, a purr, a single question.
    const mood=Math.floor(kit.random()*3),rate=vary(kit,.12)*1.13;
    if(mood===0){
      voice(kit.ctx,kit.out,'salt',kit.now,.26,rate*1.08,0,.17);
      voice(kit.ctx,kit.out,'salt',kit.now+.2,.33,rate*1.27);
    }else if(mood===1)for(let i=0;i<4;i++)voice(kit.ctx,kit.out,'salt',kit.now+i*.095,.2-.02*i,rate*(.74+.03*i),.02,.1);
    else voice(kit.ctx,kit.out,'salt',kit.now,.33,rate);
  },
  'rock-chirp':kit=>{
    voice(kit.ctx,kit.out,'rock',kit.now,.39,vary(kit,.16));
    voice(kit.ctx,kit.out,'steel',kit.now+.028,.22,.57);
  },
  'creature-hurt':kit=>{
    voice(kit.ctx,kit.out,'salt',kit.now,.53,1.47*vary(kit,.09));
  },
  'rock-hurt':kit=>{
    voice(kit.ctx,kit.out,'rock',kit.now,.49,1.32*vary(kit,.085));
    voice(kit.ctx,kit.out,'steel',kit.now,.43,.86);
  },
  'creature-defeat':kit=>{
    voice(kit.ctx,kit.out,'salt',kit.now,.52,.62*vary(kit,.09));
    noise(kit,{filter:'lowpass',freq:720,to:120,at:.34,decay:.9,gain:.31});
  },
  'rock-defeat':kit=>{
    voice(kit.ctx,kit.out,'rock',kit.now,.6,.73);
    for(let i=0;i<5;i++)voice(kit.ctx,kit.out,'steel',kit.now+.12*i,.27-.03*i,.37+.42*kit.random());
  },
  'creature-capture': (kit) => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(kit, { freq: f, to: f * 1.06, at: i * 0.07, decay: 0.16, gain: 0.07, echo: 0.4 }));
    // A small happy answer from the new friend.
    voice(kit.ctx,kit.out,'salt',kit.now+.42,.3,1.42,0,.15);
    voice(kit.ctx,kit.out,'salt',kit.now+.6,.34,1.66,0,.22);
  },
  emerge: (kit) => {
    noise(kit, { filter: 'lowpass', freq: 220, to: 70, attack: 0.15, decay: 1.2, gain: 0.3 });
    tone(kit, { freq: 52, to: 36, attack: 0.2, decay: 1.1, gain: 0.2 });
  },
};
