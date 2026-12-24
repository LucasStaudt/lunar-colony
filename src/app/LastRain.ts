import { type PerspectiveCamera, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { InputManager } from '../input/InputManager.ts';
import { rain as site, rainClean } from '../progression/archive.ts';
import type { P3 } from '../progression/duel.ts';
import { heading, Rain, rainConfig, type RainEvent } from '../progression/rain.ts';
import type { CameraRig } from '../rendering/CameraRig.ts';
import { LeaveGuard } from '../ui/LeaveGuard.ts';
import { type StringKey, t } from '../ui/strings.ts';
import { RainView } from '../world/RainView.ts';
import type { GameServices } from './services.ts';

/** Seconds of the flight up, before the first rock. */
const climb = 3.6;
/** After the last shot: how long the shooting stars last before landing by itself. */
const farewell = 11;
const fire = [0xffc46a, 0xff8a3a, 0x7a4a3c, 0x4a3438] as const, ice = [0xbffcff, 0x7fe9ff, 0xffd890, 0x6a4a44] as const;
const waveName: readonly StringKey[] = ['rainOne', 'rainTwo', 'rainThree'];

/**
 * The last rain on screen (rules: progression/rain.ts). Same seat as when
 * LUNA-1 was found with the dish: a ring over the sky. Now the ship is in it.
 */
export class LastRain {
  private view?: RainView;
  private rain = new Rain();
  private time = 0;
  private yaw = 0;
  private pitch = 0.08;
  private wait = 0;
  private shake = 0;
  private after = 0;
  private hits = 0;
  private said = new Set<StringKey>();
  private line = { text: '', left: 0 };
  private conductor?: AudioEngine;
  private barKey = '';
  private readonly look = { x: 0, y: 0 };
  private readonly bar = document.createElement('div');
  private readonly tip = document.createElement('div');
  private readonly sight = document.createElement('div');
  private readonly tick = document.createElement('div');
  private readonly veil = document.createElement('div');
  private readonly guard = new LeaveGuard();
  private readonly marks: HTMLDivElement[] = [];

  constructor(container: HTMLElement) {
    this.bar.className = 'duel-bar rain';
    this.tip.className = 'hollow-line rain-tip';
    this.sight.className = 'duel-sight field';
    this.tick.className = 'duel-tick';
    this.veil.className = 'duel-veil';
    for (let i = 0; i < 4; i++) {
      const m = document.createElement('div');
      m.className = 'rain-mark';
      this.marks.push(m);
    }
    container.append(this.veil, this.bar, this.tip, this.sight, this.tick, ...this.marks);
    this.hide();
  }

  get active(): boolean {
    return !!this.view;
  }

  get scene() {
    return this.view?.scene;
  }

  start(): void {
    const act = Number(new URLSearchParams(window.location.search).get('ato'));
    this.view = new RainView();
    this.rain = new Rain(act > 0 ? act - 1 : 0);
    this.time = this.wait = this.shake = this.after = this.hits = this.yaw = 0;
    this.pitch = 0.08;
    this.said.clear();
    this.line = { text: '', left: 0 };
    this.barKey = '';
  }

  frame(dt: number, input: InputManager, cam: PerspectiveCamera, host: GameServices, audio: AudioEngine, rig: CameraRig): void {
    const v = this.view!, r = this.rain;
    this.conductor = audio;
    this.look.x = this.look.y = 0;
    input.consumeLook(this.look);
    input.consumeZoom();
    for (const key of ['jump', 'scan', 'journal', 'inventory', 'slide', 'page1', 'page2', 'page3'] as const) input.consumePress(key);
    const press = input.consumePress('tool'), use = input.consumePress('interact'), leave = input.consumePress('rotate');
    if (!input.pointerLocked) {
      this.hide();
      audio.hunt('paused', r.wave + 1, 0);
      return;
    }
    if (input.consumePress('mute')) audio.cycleMode();
    if (r.act !== 'won' && (r.lost ? leave : this.guard.step(dt, leave))) return this.close();
    if (r.act === 'won' && (this.after > farewell || (use && this.after > 2))) return this.land(host);
    if (r.lost && use) r.retry();
    this.time += dt;
    const before = this.time - dt, up = this.time < climb;
    const passed = (s: number): boolean => before < s && this.time >= s;
    if (passed(0.05)) host.sound('takeoff');
    if (passed(0.6)) this.say(host, 'rainStart', 'Daiana', 4.4);
    audio.hunt(r.act === 'won' ? 'won' : r.lost ? 'lost' : up ? 'waiting' : 'fighting', r.wave + 1, 3.4 - 0.4 * r.wave);

    // --- the sight
    const sway = 0.0016 * rig.sensitivityScale, lim = rainConfig.aim, clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
    this.yaw = clamp(this.yaw + this.look.x * sway + input.axis('strafe') * 0.85 * dt, -lim.yaw, lim.yaw);
    this.pitch = clamp(this.pitch - this.look.y * sway * (rig.invertY ? -1 : 1) + input.axis('forward') * 0.7 * dt, lim.down, lim.up);

    // --- the rules
    this.wait -= dt;
    if (!up) r.update(dt);
    if (r.act === 'fight' && !up && (press || input.firing) && this.wait <= 0) this.shoot(host);
    for (const e of r.flush()) this.react(e, host);
    this.story(host, dt);

    // --- the picture
    if (r.act === 'won') this.after += dt;
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.place(cam, up);
    v.draw(r, dt, this.time, this.yaw, this.pitch, this.after);
    this.signs(cam, up);
  }

  // ---------------------------------------------------------------------- shots

  private shoot(host: GameServices): void {
    const v = this.view!, r = this.rain, dir = heading(this.yaw, this.pitch), got = r.shoot(dir);
    this.wait = rainConfig.shotEvery;
    host.sound('lance-shot');
    this.shake = Math.max(this.shake, 0.08);
    if (!got) {
      v.fire({ x: dir.x * 170, y: dir.y * 170, z: dir.z * 170 }, 'air');
      return;
    }
    const soft = got.kind === 'shell';
    v.fire(got.at, soft ? 'rock' : got.broke ? 'perfect' : 'good');
    this.mark(got.broke);
    if (soft) {
      host.sound('lance-shell');
      if (r.vein) this.say(host, 'rainVein', '', 3.4);
      return;
    }
    this.hits++;
    if (got.broke) return;
    const giant = r.giant;
    if (got.kind === 'vein' || got.kind === 'core') {
      if (giant) v.flash(giant.id);
      host.sound('lance-ward');
      v.burst(got.at, 4, 18, 0.5, ice);
    } else {
      const near = r.rocks.find((q) => Math.hypot(q.x - got.at.x, q.y - got.at.y, q.z - got.at.z) < 0.5);
      if (near) v.flash(near.id);
      host.sound('lance-stone');
      v.burst(got.at, 6, 14, 0.5, fire);
    }
  }

  private react(e: RainEvent, host: GameServices): void {
    const v = this.view!;
    switch (e.type) {
      case 'break':
        v.blast(e.at, e.size * 3.2, 0xffa04a);
        v.burst(e.at, 12, 16, 0.75, fire);
        host.sound('rock-crack');
        this.shake = Math.max(this.shake, 0.14);
        return;
      case 'split':
        v.blast(e.at, e.size * 3, 0xffb060);
        v.burst(e.at, 20, 20, 1, fire);
        host.sound('lance-crit');
        this.shake = Math.max(this.shake, 0.24);
        return;
      case 'blast':
        v.blast(e.at, e.size, 0xffc23c, 0.85);
        v.blast(e.at, e.size * 0.55, 0xfff0c0, 0.4);
        v.burst(e.at, 34, 34, 1, fire);
        host.sound('meteor-impact');
        this.shake = Math.max(this.shake, 0.42);
        host.freeze(0.05);
        return;
      case 'strike':
        v.strike();
        v.blast(e.at, 9, 0xff6a3a, 0.7);
        v.burst({ x: e.at.x, y: e.at.y + 3.5, z: e.at.z }, 26, 13, 0.4, fire);
        host.sound('meteor-impact');
        host.sound('shield-hit');
        this.shake = 0.75;
        this.veil.animate([{ opacity: 0.4, background: '#ff5a30' }, { opacity: 0, background: '#ff5a30' }], { duration: 420, easing: 'ease-out' });
        return;
      case 'vein':
        v.blast(e.at, 24, 0x8ff4ff, 0.7);
        v.burst(e.at, 44, 30, 1.2, ice);
        host.sound('vault-break');
        host.sound('lance-crit');
        this.shake = 0.6;
        host.freeze(0.08);
        if (this.rain.veins === rainConfig.veins) this.say(host, 'rainCore', 'Daiana', 3.4, true);
        return;
      case 'lost':
        this.say(host, 'rainLost', 'Daiana', 6, true);
        return;
      case 'won':
        v.blast(e.at, 95, 0xfff0c8, 2.2);
        v.blast(e.at, 60, 0x9ff6ff, 1.5);
        v.blast(e.at, 34, 0xffc46a, 1);
        v.burst(e.at, 150, 46, 2.1, [...ice, ...fire]);
        host.sound('far-blast');
        host.sound('vault-break');
        host.freeze(0.14);
        this.shake = 1;
        this.veil.animate([{ opacity: 0.95, background: '#fffbe8' }, { opacity: 0, background: '#fff2cf' }], { duration: 1500, easing: 'ease-out' });
        host.state.setFlag(site.id);
        if (!this.rain.leaks) host.state.setFlag(rainClean);
        return;
      default:
    }
  }

  // ---------------------------------------------------------------------- words

  /** Each wave is announced while the sky is quiet. */
  private story(host: GameServices, dt: number): void {
    const r = this.rain;
    this.line.left -= dt;
    if (r.act === 'breath' && r.wave === 0) this.say(host, 'rainSplit', 'Ricardo', 6.2);
    if (r.wave === 2 && r.act === 'fight') {
      if (r.clock > 0.7) this.say(host, 'rainGiant', t('keeperName'), 5.4);
      if (r.clock > 6.4) this.say(host, 'rainMine', t('heartPlayer'), 1.7);
      if (r.clock > 8.4) this.say(host, 'rainVein', '', 3.6);
    }
    if (r.act === 'won' && this.after > 2.6) this.say(host, 'rainWon', 'Daiana', 6.5, true);
  }

  private say(host: GameServices, key: StringKey, who: string, seconds: number, again = false): void {
    if (this.said.has(key) && (!again || (this.line.left > 0 && this.line.text.endsWith(t(key))))) return;
    if (again && this.said.has(key) && key === 'rainWon') return;
    this.said.add(key);
    this.line = { text: (who ? who + '  ›  ' : '') + t(key), left: seconds };
    if (who) host.speak(key);
  }

  // -------------------------------------------------------------------- picture

  private place(cam: PerspectiveCamera, up: boolean): void {
    const k = up ? 1 - (1 - Math.min(1, this.time / climb)) ** 3 : 1, s = this.shake * this.shake, at = this.time * 31;
    // LUNA-1 climbs from the ground: Collins falls away under it.
    cam.position.set(Math.sin(at * 1.7) * s * 0.5, (1 - k) * -7.5 + Math.sin(at * 2.3) * s * 0.4, (1 - k) * -16);
    cam.up.set(0, 1, 0);
    const down = this.after > 0 ? Math.min(1, this.after / 5) : 0, soft = down * down * (3 - 2 * down);
    const yaw = this.yaw * 0.2 * (1 - soft), pitch = 0.02 + this.pitch * 0.16 - (1 - k) * 0.12 - soft * 0.1;
    const h = heading(yaw, pitch);
    cam.lookAt(cam.position.x + h.x, cam.position.y + h.y, cam.position.z + h.z);
    cam.rotateZ(Math.sin(at * 1.1) * s * 0.03);
    cam.updateMatrixWorld();
  }

  private mark(big: boolean): void {
    this.tick.className = big ? 'duel-tick crit' : 'duel-tick';
    this.tick.animate([{ opacity: 1, transform: `translate(-50%,-50%) scale(${big ? 1.7 : 1.3})` }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }], { duration: big ? 340 : 170, easing: 'ease-out' });
  }

  private signs(cam: PerspectiveCamera, up: boolean): void {
    const r = this.rain, w = window.innerWidth, h = window.innerHeight, won = r.act === 'won';
    const screen = (p: P3): { x: number; y: number; on: boolean } => {
      const q = new Vector3(p.x, p.y, p.z).project(cam);
      return { x: (q.x * 0.5 + 0.5) * w, y: (0.5 - q.y * 0.5) * h, on: q.z < 1 };
    };
    const d = heading(this.yaw, this.pitch), s = screen({ x: d.x * 100, y: d.y * 100, z: d.z * 100 });
    this.sight.hidden = this.tick.hidden = won || r.lost;
    for (const el of [this.sight, this.tick]) {
      el.style.left = `${s.x}px`;
      el.style.top = `${s.y}px`;
    }
    this.sight.classList.toggle('kick', this.wait > rainConfig.shotEvery * 0.55);
    const need = r.veins >= rainConfig.veins ? rainConfig.coreHits : rainConfig.veinHits;
    this.sight.style.setProperty('--heat', `${r.giant ? (r.veinHits / need) * 360 : 0}deg`);

    const late = r.rocks.filter((q) => q.kind !== 'giant' && (1 - q.t) * q.seconds < 3).sort((a, b) => b.t - a.t);
    this.marks.forEach((m, i) => {
      const q = late[i];
      m.hidden = !q;
      if (!q) return;
      const at = screen(q), size = Math.max(38, (q.radius / Math.hypot(q.x, q.y, q.z)) * h * 2.3);
      m.style.width = m.style.height = `${size}px`;
      m.style.transform = `translate(${at.x - size / 2}px,${at.y - size / 2}px)`;
      m.classList.toggle('late', (1 - q.t) * q.seconds < 1.5);
    });

    this.bar.hidden = up || won;
    const key = [r.wave, r.shields, r.veins, !!r.giant].join();
    if (key !== this.barKey) {
      this.barKey = key;
      const life = r.wave === 2 ? `<div class="duel-life">${Array.from({ length: rainConfig.veins + 1 }, (_, i) => `<i class="${i >= r.veins ? 'on' : ''}"></i>`).join('')}</div>` : '';
      this.bar.innerHTML = `<b></b><span></span>${life}<div class="duel-shield"><em></em>${Array.from({ length: rainConfig.shields }, (_, i) => `<i class="${i < r.shields ? 'on' : ''}"></i>`).join('')}<em></em></div>`;
      this.bar.querySelector('b')!.textContent = t('rainTitle');
      this.bar.querySelector('span')!.textContent = `${['I', 'II', 'III'][r.wave]} · ${t(waveName[r.wave]!)}`;
      const [root, land] = this.bar.querySelectorAll('em');
      root!.textContent = t('rainRoot');
      root!.style.marginLeft = '0';
      land!.textContent = t('rainLand');
    }
    const talk = this.line.left > 0 ? this.line.text : '';
    const help = r.lost ? t('rainRetry') : won ? (this.after > 2 ? t('rainEnd') : '') : this.hits < 3 && r.wave === 0 && !up ? t('rainKeys') : '';
    const text = !won && this.guard.question ? this.guard.question : talk && (r.lost || won) && help ? `${talk}     ·     ${help}` : talk || help;
    this.tip.hidden = !text;
    if (this.tip.textContent !== text) this.tip.textContent = text;
  }

  private hide(): void {
    for (const el of [this.bar, this.tip, this.sight, this.tick, ...this.marks]) el.hidden = true;
  }

  // -------------------------------------------------------------------- landing

  private land(host: GameServices): void {
    const clean = !this.rain.leaks;
    this.close();
    host.sound('dock');
    host.celebrate({ stamp: 'COLLINS', name: t('rainTitle'), description: t(clean ? 'rainPerfect' : 'rainDone'), hints: [t('discoveryJournalHint')] });
  }

  close(): void {
    this.guard.reset();
    this.hide();
    this.view?.dispose();
    this.view = undefined;
    this.conductor?.leaveHunt();
    this.conductor?.hush();
  }

  dispose(): void {
    this.close();
    for (const el of [this.veil, this.bar, this.tip, this.sight, this.tick, ...this.marks]) el.remove();
  }
}
