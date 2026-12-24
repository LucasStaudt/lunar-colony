import { glyphs } from '../../progression/objectives.ts';
import { leonov } from '../../world/Leonov.ts';
import { DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene, type Sprite, TetrahedronGeometry, Vector3 } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import { shelves } from '../../world/ArcaSpur.ts';
import { CraterMarks, restoreCraters } from '../../effects/CraterMarks.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { ShockRings } from '../../effects/ShockRings.ts';
import type { InteractionHandler } from '../../interaction/InteractionSystem.ts';
import type { ItemId } from '../../inventory/itemDefinitions.ts';
import {seam} from '../FieldEvents.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import { flags } from '../../progression/objectives.ts';
import { FarRain } from '../../effects/FarRain.ts';
import { Fireball } from '../../effects/Fireball.ts';
import { dashedRingTexture } from '../../rendering/paintedTextures.ts';
import { palette } from '../../rendering/palette.ts';
import { toon } from '../../rendering/toon.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import { createGlow } from '../../utils/glowTexture.ts';
import { type CapsuleCollider, overlapsAny } from '../../world/collision.ts';
import { type Fragment, type Impact, type MeteorEvent, meteorConfig, type MeteorState, newMeteorState, removeFragment, restoreMeteors, type ShowerArea, skipMeteors, tickMeteors, warningTime } from '../../world/meteors.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import { worldData } from '../../world/worldData.ts';

/** How high (m) a streak starts, along the direction of the Earth. */
/** Craters kept on the ground (oldest goes first). */
const CRATER_POOL = 24;
const STREAK_HEIGHT = 70;
const MARKER_POOL = 12;

export interface MeteorHost {
  forward:()=>{x:number;z:number};
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly player: PlayerController;
  readonly staticColliders: readonly CapsuleCollider[];
  /** Walkable radius right now (grows when the pass opens). */
  boundsRadius(): number;
  addTrauma(amount: number): void;
  celebrate(model: DiscoveryModel): void;
  giveItems(itemId: ItemId, quantity: number): number;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

interface FallingView {
  readonly marker: Mesh;
  readonly streak: Fireball;
  impact: Impact | null;
}

interface FragmentView {
  readonly root: Group;
  readonly glow: Sprite;
  readonly core: MeshBasicMaterial;
  readonly embers: Sprite[];
  readonly point: { readonly id: string; x: number; y: number; z: number; readonly range: number; readonly promptKey: StringKey };
  fragment: Fragment | null;
}

/**
 * Meteor showers in play (rules in world/meteors.ts): the radio warning, an
 * orange ring on the ground before each hit, the streak coming down from the
 * Earth's side of the sky, the impact (dust, ring, shake, a shove if close),
 * and the glowing fragments of Earth iron left behind, picked up with E.
 */
export class MeteorShower implements InteractionHandler {
  private readonly host: MeteorHost;
  private state: MeteorState = newMeteorState();
  private readonly falling: FallingView[] = [];
  private readonly fragments: FragmentView[] = [];
  private readonly flashes: Sprite[] = [];
  private nextFlash = 0;
  private readonly random = Math.random;
  private readonly area: ShowerArea;
  private readonly tmp = new Vector3();
  /** The holes the impacts leave (saved with the showers). */
  private readonly craters = new CraterMarks(CRATER_POOL);
  private readonly far = new FarRain();

  constructor(host: MeteorHost) {
    this.host = host;
    host.scene.add(this.far.root);
    this.area = {
      forward:host.forward,
      baseX: worldData.base.x,
      baseZ: worldData.base.z,
      get boundsRadius() {
        return host.boundsRadius();
      },
      isFree: (x,z) => !worldData.buildPads.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+5)
        && Math.hypot(x-25,z+4)>3 && Math.hypot(x+19,z-12)>3
        && Math.hypot(x+6,z+35)>4 // The scavenger's shelter.
        && Math.hypot(x-leonov.x,z-leonov.z)>21
        && !glyphs.some(g=>Math.hypot(x-g.x,z-g.z)<13)
        && !shelves.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+4)
        && !(Math.abs(x-110)<16&&z>123&&z<193)
        && !(Math.abs(x-(z>0?140:-145))<16&&Math.abs(z)>217&&Math.abs(z)<295)
        && !overlapsAny(x,terrainHeight(x,z)+.6,z,3.6,host.staticColliders),
    };

    const ringTexture = dashedRingTexture();
    const markerMaterial = new MeshBasicMaterial({ map: ringTexture, color: palette.orange, transparent: true, depthWrite: false, side: DoubleSide });
    for (let i = 0; i < MARKER_POOL; i++) {
      const marker = new Mesh(new PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), markerMaterial.clone());
      marker.visible = false;
      const streak = new Fireball();
      streak.visible = false;
      host.scene.add(marker, streak);
      this.falling.push({ marker, streak, impact: null });
    }

    // Playtest 13/12 ("os destroços são muito feios"): a piece of the Earth
    // still hot from the fall. A glowing core showing through cracked dark
    // shards, a bright lump of iron sticking out, embers drifting up and a
    // heat glow. Sits in the bottom of its crater.
    const shardMaterial = toon(palette.ink);
    const crustMaterial = toon(palette.inkSoft);
    const ironMaterial = toon(palette.metal);
    const shardGeometry = new TetrahedronGeometry(0.26, 0);
    const coreGeometry = new IcosahedronGeometry(0.24, 0);
    const ironGeometry = new IcosahedronGeometry(0.155, 0);
    for (let i = 0; i < meteorConfig.fragmentsMax; i++) {
      const root = new Group();
      const core = new MeshBasicMaterial({ color: palette.orange });
      const heart = new Mesh(coreGeometry, core);
      heart.position.y = 0.24;
      root.add(heart);
      // Dark shards around the core, leaving glowing gaps between them.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + i;
        const shard = new Mesh(shardGeometry, k % 2 ? shardMaterial : crustMaterial);
        shard.position.set(Math.cos(a) * 0.2, 0.18 + (k % 3) * 0.08, Math.sin(a) * 0.2);
        shard.rotation.set(a * 1.3, a, a * 0.7);
        shard.scale.set(1.1, 0.8 + (k % 2) * 0.5, 1);
        shard.castShadow = true;
        root.add(shard);
      }
      const iron = new Mesh(ironGeometry, ironMaterial);
      iron.position.set(0.24, 0.32, -0.08);
      iron.rotation.set(0.4, i, 0.6);
      iron.castShadow = true;
      root.add(iron);
      const glow = createGlow(palette.orange, 1.8);
      glow.position.y = 0.35;
      root.add(glow);
      const embers: Sprite[] = [];
      for (let k = 0; k < 4; k++) {
        const ember = createGlow(palette.mustard, 0.16);
        root.add(ember);
        embers.push(ember);
      }
      root.scale.setScalar(1.4);
      root.visible = false;
      host.scene.add(root);
      this.fragments.push({ root, glow, core, embers, point: { id: `meteor-fragment-${i}`, x: 0, y: -1000, z: 0, range: 2.2, promptKey: 'promptFragment' }, fragment: null });
    }
    for (let i = 0; i < 4; i++) {
      const flash = createGlow(palette.cream, 1);
      flash.material.opacity = 0;
      host.scene.add(flash);
      this.flashes.push(flash);
    }
  }

  interactables(): FragmentView['point'][] {
    return this.fragments.map((f) => f.point);
  }

  isAvailable(id: string): boolean | undefined {
    const view = this.viewFor(id);
    return view ? view.fragment !== null : undefined;
  }

  use(id: string): boolean {
    const view = this.viewFor(id);
    if (!view) return false;
    if (view.fragment) this.pickUp(view.fragment);
    return true;
  }

  /** Fixed step (not while the player is locked). */
  fixedUpdate(dt: number): void {
    const p = this.host.player.position;
    // Never over the walk home and the lights coming back on: the first one waits for the talk with Cadó.
    const active = this.host.state.hasFlag(flags.workshopUnlocked) || this.host.state.hasFlag('meteor-witnessed');
    // Decided while idle, so the first shower keeps its short warning to the end.
    if(this.state.phase==='idle')this.state.first=!this.host.state.hasFlag('meteor-witnessed');
    if(active&&this.state.first&&this.state.phase==='idle')
      this.state.untilNext=Math.min(this.state.untilNext,warningTime(this.state)+5);
    // The line and the sky go together: wait for the radio to be free.
    if(this.state.phase==='idle'&&(this.host.hud.radioBusy||this.host.hud.cardBusy))
      this.state.untilNext=Math.max(this.state.untilNext,warningTime(this.state)+.4);
    for (const event of tickMeteors(this.state, dt, active, p.x, p.z, this.area, this.random)) this.onEvent(event);
  }

  /** Sleeping: a shower due in the night still falls (quietly, around the base). */
  skipTime(seconds: number): void {
    if (!this.host.state.hasFlag(flags.reachedBase)) return;
    for (const f of this.falling) this.hide(f);
    this.far.clear();
    // Save the first shower for an awake player, including rests during the warning.
    if(!this.host.state.hasFlag('meteor-witnessed')){
      this.state.untilNext=Math.max(meteorConfig.warning+5,this.state.untilNext-seconds);
      this.state.phase='idle';
      this.state.impacts=[];
      this.state.phaseTime=0;
      return;
    }
    if (skipMeteors(this.state,seconds,this.area,this.random,impact=>this.dig(impact)) > 0) {
      window.setTimeout(() => this.host.hud.showToast(t('toastMeteorsSlept')), 3200);
    }
  }

  /** The very first "look up": the camera may help while this is true. */
  get skyCue(): boolean {
    return this.state.first === true && this.state.phase === 'warning';
  }

  /** Per frame: streaks coming down, markers pulsing, fragments glowing, flashes fading. */
  update(dt: number, elapsed: number): void {
    const s = this.state, p = this.host.player.position;
    // Dense while the radio speaks, thinner once the close ones take over.
    this.far.update(dt, elapsed, s.phase === 'warning' ? 0.55 : s.phase === 'falling' ? 1.7 : 0, p, this.host.forward());
    for (const f of this.falling) {
      const impact = f.impact;
      if (!impact) continue;
      // A streak whose shower is gone (loaded a save, slept) never hangs in the sky.
      if (s.phase !== 'falling' || !s.impacts.includes(impact)) {
        this.hide(f);
        continue;
      }
      const left = Math.max(0, impact.at - s.phaseTime);
      const k = 1 - left / meteorConfig.markerLead; // 0 → 1 as it comes down
      const pulse = 1 + Math.sin(elapsed * 14) * 0.08;
      f.marker.scale.setScalar((1.25 - k * 0.45) * pulse);
      (f.marker.material as MeshBasicMaterial).opacity = 0.55 + k * 0.4;
      const h = STREAK_HEIGHT * (1 - k);
      f.streak.fly(k, elapsed);
      this.tmp.copy(f.streak.approach).multiplyScalar(h);
      f.streak.position.set(impact.x + this.tmp.x, terrainHeight(impact.x, impact.z) + this.tmp.y, impact.z + this.tmp.z);
    }
    this.syncFragments(elapsed);
    for (const flash of this.flashes) {
      if (flash.material.opacity <= 0) continue;
      flash.material.opacity = Math.max(0, flash.material.opacity - dt * 3);
      flash.scale.setScalar(4 + (1 - flash.material.opacity) * 8);
    }
  }

  snapshot(): { untilNext: number; fragments: Omit<Fragment, 'id'>[]; craters: { x: number; z: number; r: number }[] } {
    return {
      craters: this.craters.craters.map((c) => ({ x: c.x, z: c.z, r: Math.round(c.r * 10) / 10 })),
      untilNext: Math.round(this.state.phase === 'idle' ? this.state.untilNext : this.state.phase==='warning'||!this.host.state.hasFlag('meteor-witnessed') ? meteorConfig.warning+5 : meteorConfig.gap[0]),
      fragments: this.state.fragments.map(({ x, z, iron, scrap }) => ({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, iron, scrap })),
    };
  }

  restore(raw: unknown): void {
    this.far.clear();
    this.state = restoreMeteors(raw);
    const marks=restoreCraters(typeof raw === 'object' && raw !== null ? (raw as { craters?: unknown }).craters : undefined);
    // Older builds left unpaired fragments after sleep. Recover safe, exposed sites only.
    for(const f of this.state.fragments){
      if(marks.some(c=>Math.hypot(c.x-f.x,c.z-f.z)<.2))continue;
      if(Math.hypot(f.x-this.area.baseX,f.z-this.area.baseZ)<meteorConfig.baseClear||
        Math.hypot(f.x+15,f.z-24)<19||Math.hypot(f.x,f.z)>worldData.horizonRadius-3||!this.area.isFree(f.x,f.z))continue;
      marks.push({x:f.x,z:f.z,r:3});
    }
    this.craters.set(marks);
    // Developer shortcut: ?chuva starts a shower's warning a few seconds after loading.
    if (new URLSearchParams(window.location.search).has('chuva')) this.state.untilNext = meteorConfig.warning + 3;
  }

  private viewFor(id: string): FragmentView | undefined {
    if (!id.startsWith('meteor-fragment-')) return undefined;
    return this.fragments.find((f) => f.point.id === id);
  }

  private onEvent(event: MeteorEvent): void {
    const { hud, state } = this.host;
    switch (event.type) {
      case 'warning': {
        const header = state.hasFlag(flags.rescued) ? `${t('sallyName')} · ${t('sallyRole')}` : t('meteorRadioHeader');
        hud.showTransmission(header,t(state.hasFlag('meteor-witnessed')?'meteorWarning':'firstFall'),4800,'instant',()=>this.state.phase!=='idle');
        this.far.begin();
        this.host.sound('meteor-rumble');
        break;
      }
      case 'start': {
        // Keep the telegraph and fragment at the same position as the strike.
        const p=this.host.player.position;
        const hit=this.state.impacts.find(i=>!i.marked);
        if(hit && !state.hasFlag(seam.flag) && Math.hypot(p.x-seam.x,p.z-seam.z)>8
            && this.area.isFree(seam.x,seam.z)){
          hit.x=seam.x;
          hit.z=seam.z;
        }
        hud.showToast(t('toastMeteorStart'), 'warning');
        break;
      }
      case 'marker':
        this.mark(event.impact);
        break;
      case 'impact':
        state.setFlag('meteor-witnessed');
        this.strike(event.impact);
        if(Math.hypot(event.impact.x-seam.x,event.impact.z-seam.z)<.5)state.setFlag(seam.flag);
        break;
      case 'end':
        window.setTimeout(() => hud.showToast(t('toastMeteorEnd')), 1500);
        break;
    }
  }

  private mark(impact: Impact): void {
    const f = this.falling.find((v) => v.impact === null);
    if (!f) return;
    f.impact = impact;
    f.streak.aim(impact.x + impact.z);
    f.marker.position.set(impact.x, terrainHeight(impact.x, impact.z) + 0.06, impact.z);
    f.marker.visible = true;
    f.streak.visible = true;
    this.host.sound('meteor-incoming', { at: impact });
  }

  get onGround(): readonly { x: number; z: number }[] {
    return this.state.fragments;
  }

  nearestIron(x:number,z:number){
    let best:Fragment|null=null,distance=Infinity;
    for(const f of this.state.fragments){
      const d=(x-f.x)**2+(z-f.z)**2;
      if(d<distance){distance=d;best=f;}
    }
    return best;
  }

  private groundChanged=false;
  private dig(impact:Impact){
    this.groundChanged=true;
    this.craters.add({x:Math.round(impact.x*10)/10,z:Math.round(impact.z*10)/10,r:2.6+Math.random()*.9});
  }

  private strike(impact: Impact): void {
    const f = this.falling.find((v) => v.impact === impact);
    if (f) this.hide(f);
    const { dust, rings, player } = this.host;
    this.dig(impact);
    const y = terrainHeight(impact.x, impact.z);
    dust.crown(impact.x, y, impact.z, 9);
    dust.burst(impact.x, y, impact.z, 40, 4.5, 0.7);
    rings.spawn(impact.x, y + 0.1, impact.z, 0, 1, 0, 5, 0.5, { color: palette.orange, travel: 0 });
    const flash = this.flashes[this.nextFlash]!;
    this.nextFlash = (this.nextFlash + 1) % this.flashes.length;
    flash.position.set(impact.x, y + 0.8, impact.z);
    flash.material.opacity = 1;
    this.host.sound('meteor-impact', { at: impact });
    const p = player.position;
    const d = Math.hypot(p.x - impact.x, p.z - impact.z);
    this.host.addTrauma(Math.max(0, 0.65 - d / 45));
    // Too close: the blast throws you (never through the ground, never a blackout).
    if (d < meteorConfig.pushRadius) {
      const k = 1 - d / meteorConfig.pushRadius;
      const dx = d > 0.01 ? (p.x - impact.x) / d : 1;
      const dz = d > 0.01 ? (p.z - impact.z) / d : 0;
      player.shove(dx * (3 + 6 * k), 2 + 3 * k, dz * (3 + 6 * k));
    }
  }

  private hide(f: FallingView): void {
    f.impact = null;
    f.marker.visible = false;
    f.streak.visible = false;
  }

  /** Fragment views follow the state's list (index by index). */
  private syncFragments(elapsed: number): void {
    const list = this.state.fragments;
    const refresh=this.groundChanged;
    this.groundChanged=false;
    this.fragments.forEach((view, i) => {
      const fragment = list[i] ?? null;
      if (view.fragment !== fragment || refresh) {
        view.fragment = fragment;
        view.root.visible = fragment !== null;
        if (fragment) {
          const y = terrainHeight(fragment.x, fragment.z);
          view.root.position.set(fragment.x, y, fragment.z);
          view.point.x = fragment.x;
          view.point.y = y;
          view.point.z = fragment.z;
        } else view.point.y = -1000;
      }
      if (!fragment) return;
      const pulse = Math.sin(elapsed * 2.4 + i);
      view.glow.material.opacity = 0.55 + pulse * 0.25;
      view.core.color.setHex(pulse > 0.6 ? palette.mustard : palette.orange);
      // Embers: rise, drift, fade, start again (each on its own phase).
      view.embers.forEach((e, k) => {
        const life = (elapsed * 0.45 + k * 0.25 + i * 0.13) % 1;
        const a = k * 1.7 + i;
        e.position.set(Math.cos(a) * (0.12 + life * 0.25), 0.3 + life * 1.3, Math.sin(a) * (0.12 + life * 0.25));
        e.material.opacity = Math.sin(life * Math.PI) * 0.9;
      });
    });
  }

  private pickUp(fragment: Fragment): void {
    const { hud, state } = this.host;
    const iron = this.host.giveItems('item-iron', fragment.iron);
    if (iron <= 0) {
      hud.showToast(t('toastInventoryFull'), 'warning');
      return;
    }
    if (fragment.scrap > 0) this.host.giveItems('item-scrap', fragment.scrap);
    removeFragment(this.state, fragment.id);
    this.host.dust.burst(fragment.x, terrainHeight(fragment.x, fragment.z), fragment.z, 10, 1.2, 0.5);
    hud.showToast(t('toastCollected', { amount: iron, item: t('itemIronName') }));
    if (state.setFlag(flags.ironFound)) {
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('ironFoundName'), description: t('ironFoundDescription'), hints: [t('ironFoundHint')] });
    }
  }
}
