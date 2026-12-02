import { AdditiveBlending, CircleGeometry, CylinderGeometry, DodecahedronGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene, type Sprite, Vector3 } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import { CraterMarks, restoreCraters } from '../../effects/CraterMarks.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { ShockRings } from '../../effects/ShockRings.ts';
import type { InteractionHandler } from '../../interaction/InteractionSystem.ts';
import type { ItemId } from '../../inventory/itemDefinitions.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import { flags } from '../../progression/objectives.ts';
import { EARTH_DIRECTION } from '../../rendering/BrokenEarth.ts';
import { dashedRingTexture } from '../../rendering/paintedTextures.ts';
import { palette } from '../../rendering/palette.ts';
import { toon } from '../../rendering/toon.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import { createGlow } from '../../utils/glowTexture.ts';
import { type CapsuleCollider, overlapsAny } from '../../world/collision.ts';
import { type Fragment, type Impact, type MeteorEvent, meteorConfig, type MeteorState, newMeteorState, removeFragment, restoreMeteors, type ShowerArea, skipMeteors, tickMeteors } from '../../world/meteors.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import { worldData } from '../../world/worldData.ts';

/** How high (m) a streak starts, along the direction of the Earth. */
/** Craters kept on the ground (oldest goes first). */
const CRATER_POOL = 24;
const STREAK_HEIGHT = 70;
const MARKER_POOL = 12;

export interface MeteorHost {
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
  readonly streak: Group;
  impact: Impact | null;
}

interface FragmentView {
  readonly root: Group;
  readonly glow: Sprite;
  readonly crater: Mesh;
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
  private readonly craters = new CraterMarks(CRATER_POOL, terrainHeight);

  constructor(host: MeteorHost) {
    this.host = host;
    this.area = {
      baseX: worldData.base.x,
      baseZ: worldData.base.z,
      get boundsRadius() {
        return host.boundsRadius();
      },
      isFree: (x, z) => !overlapsAny(x, terrainHeight(x, z) + 0.6, z, 0.9, host.staticColliders),
    };

    host.scene.add(this.craters.floor, this.craters.rim);
    const ringTexture = dashedRingTexture();
    const markerMaterial = new MeshBasicMaterial({ map: ringTexture, color: palette.orange, transparent: true, depthWrite: false, side: DoubleSide });
    const streakMaterial = new MeshBasicMaterial({ color: palette.cream, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
    for (let i = 0; i < MARKER_POOL; i++) {
      const marker = new Mesh(new PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), markerMaterial);
      marker.visible = false;
      const streak = new Group();
      // A long thin tail behind a hot head, aligned with the fall direction.
      const tail = new Mesh(new CylinderGeometry(0.05, 0.28, 9, 6, 1, true), streakMaterial);
      tail.position.y = 4.5;
      streak.add(tail, createGlow(palette.mustard, 3.2));
      streak.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), EARTH_DIRECTION);
      streak.visible = false;
      host.scene.add(marker, streak);
      this.falling.push({ marker, streak, impact: null });
    }

    const rock = toon(palette.inkSoft);
    const craterMaterial = new MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.28, depthWrite: false });
    for (let i = 0; i < meteorConfig.fragmentsMax; i++) {
      const root = new Group();
      const chunk = new Mesh(new DodecahedronGeometry(0.32, 0), rock);
      chunk.scale.set(1.2, 0.75, 1);
      chunk.position.y = 0.18;
      chunk.rotation.set(i, i * 1.7, 0.3);
      chunk.castShadow = true;
      const glow = createGlow(palette.orange, 1.6);
      glow.position.y = 0.35;
      const crater = new Mesh(new CircleGeometry(1.5, 20).rotateX(-Math.PI / 2), craterMaterial);
      crater.position.y = 0.03;
      root.add(crater, chunk, glow);
      root.visible = false;
      host.scene.add(root);
      this.fragments.push({ root, glow, crater, point: { id: `meteor-fragment-${i}`, x: 0, y: -1000, z: 0, range: 2.2, promptKey: 'promptFragment' }, fragment: null });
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
    const active = this.host.state.hasFlag(flags.reachedBase);
    for (const event of tickMeteors(this.state, dt, active, p.x, p.z, this.area, this.random)) this.onEvent(event);
  }

  /** Sleeping: a shower due in the night still falls (quietly, around the base). */
  skipTime(seconds: number): void {
    if (!this.host.state.hasFlag(flags.reachedBase)) return;
    for (const f of this.falling) this.hide(f);
    if (skipMeteors(this.state, seconds, this.area, this.random) > 0) {
      window.setTimeout(() => this.host.hud.showToast(t('toastMeteorsSlept')), 3200);
    }
  }

  /** Per frame: streaks coming down, markers pulsing, fragments glowing, flashes fading. */
  update(dt: number, elapsed: number): void {
    const s = this.state;
    for (const f of this.falling) {
      const impact = f.impact;
      if (!impact) continue;
      const left = Math.max(0, impact.at - s.phaseTime);
      const k = 1 - left / meteorConfig.markerLead; // 0 → 1 as it comes down
      const pulse = 1 + Math.sin(elapsed * 14) * 0.08;
      f.marker.scale.setScalar((1.25 - k * 0.45) * pulse);
      (f.marker.material as MeshBasicMaterial).opacity = 0.55 + k * 0.4;
      const h = STREAK_HEIGHT * (1 - k);
      this.tmp.copy(EARTH_DIRECTION).multiplyScalar(h);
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
      untilNext: Math.round(this.state.phase === 'idle' ? this.state.untilNext : meteorConfig.gap[0]),
      fragments: this.state.fragments.map(({ x, z, iron, scrap }) => ({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, iron, scrap })),
    };
  }

  restore(raw: unknown): void {
    this.state = restoreMeteors(raw);
    this.craters.set(restoreCraters(typeof raw === 'object' && raw !== null ? (raw as { craters?: unknown }).craters : undefined));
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
        hud.showTransmission(header, t('meteorWarning'));
        this.host.sound('meteor-rumble');
        break;
      }
      case 'start':
        hud.showToast(t('toastMeteorStart'), 'warning');
        break;
      case 'marker':
        this.mark(event.impact);
        break;
      case 'impact':
        this.strike(event.impact);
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
    f.marker.position.set(impact.x, terrainHeight(impact.x, impact.z) + 0.06, impact.z);
    f.marker.visible = true;
    f.streak.visible = true;
    this.host.sound('meteor-incoming', { at: impact });
  }

  private strike(impact: Impact): void {
    const f = this.falling.find((v) => v.impact === impact);
    if (f) this.hide(f);
    const { dust, rings, player } = this.host;
    const y = terrainHeight(impact.x, impact.z);
    this.craters.add({ x: Math.round(impact.x * 10) / 10, z: Math.round(impact.z * 10) / 10, r: 2 + Math.random() * 0.8 });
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
    this.fragments.forEach((view, i) => {
      const fragment = list[i] ?? null;
      if (view.fragment !== fragment) {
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
      if (fragment) view.glow.material.opacity = 0.55 + Math.sin(elapsed * 2.4 + i) * 0.25;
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
