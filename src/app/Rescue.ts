import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import { CadoRescue } from './CadoRescue.ts';
import type { PerspectiveCamera, Scene } from 'three';
import { type BuildPad, buildingYaw } from '../colony/placement.ts';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { ShockRings } from '../effects/ShockRings.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { Survivor } from '../npc/Survivor.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { flags } from '../progression/objectives.ts';
import { palette } from '../rendering/palette.ts';
import type { Pulsador } from '../tools/Pulsador.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import type { StringKey } from '../ui/strings.ts';
import { t } from '../ui/strings.ts';
import type { CapsuleCollider, ColumnCollider, MovingSphereCollider } from '../world/collision.ts';
import { movingSphereCollider, moveSphereCollider } from '../world/collision.ts';
import { EscapePodView } from '../world/EscapePodView.ts';
import type { Prop } from '../world/LooseProps.ts';
import { type PodLayout, podLayout, SLAB_FREE_DISTANCE } from '../world/podLayout.ts';
import type { StarterBase } from '../world/StarterBase.ts';
import { baseLayout } from '../world/structureLayout.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';

export const rescuePoi = {
  hatch: 'poi-pod-hatch',
  ines: 'npc-ines',
} as const;

/** Iron Cado needs for the bigger suit tank. */
export const SUIT_TANK_IRON = 4;

export interface RescueHost {
  readonly container: HTMLElement;
  readonly camera: PerspectiveCamera;
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly base: StarterBase;
  readonly dust: DustSystem;
  readonly rings: ShockRings;
  readonly pulsador: Pulsador;
  /** Shared, live lists (new buildings get pushed into them). */
  readonly staticColliders: CapsuleCollider[];
  readonly columns: readonly ColumnCollider[];
  celebrate(model: DiscoveryModel): void;
  addTrauma(amount: number): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
  speak(key: StringKey, delay?: number): void;
  score(name: 'rescue' | null, time?: number): void;
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  /** Cado fits the bigger suit tank. */
  upgradeSuitTank(): void;
}

/** Where Cado works: in front of the workshop bench (local +0.6, +2.1). */
function workshopSpot(pad: BuildPad, rotation: 0 | 1 | 2 | 3): { x: number; z: number } {
  const yaw = buildingYaw(pad, rotation);
  const lx = 0.6;
  const lz = 2.1;
  return { x: pad.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: pad.z - lx * Math.sin(yaw) + lz * Math.cos(yaw) };
}

/** Radius around the base centre where the escort counts as "home". */
const HOME_RADIUS = 9;

/**
 * M7, the first survivor: the escape pod, the slab on its hatch, Cado himself
 * (follow → home → workshop) and his short lines. Game forwards input and
 * frames; everything about the rescue lives here.
 */
export class Rescue {
  readonly pod: PodLayout = podLayout();
  readonly survivor: Survivor;
  /** Blocks the player from walking through him. */
  readonly collider: MovingSphereCollider = movingSphereCollider('npc-ines', 0.45);
  private readonly host: RescueHost;
  private readonly podView: EscapePodView;
  readonly model = new PlayerModel({ role: 'engineer', accent: palette.petrol });
  private readonly talkPoint = { id: rescuePoi.ines as string, x: 0, y: 0, z: 0, range: 2.6, promptKey: 'promptTalk' as StringKey };
  private slab: Prop | null = null;
  private slabStart = { x: 0, z: 0 };
  private escortDelay=0;
  private storyDelay=0;
  private poweredAnnounced = false;
  private residentCelebrated = false;
  private waitToastCooldown = 0;
  private shot?: CadoRescue;

  get staging(): boolean { return !!this.shot; }

  stage(dt: number, elapsed: number, skip: boolean, player: PlayerModel): void {
    if (!this.shot) return;
    this.update(1, dt, elapsed);
    if (!this.shot.frame(dt, skip, this.pod, this.host.camera, this.model, player, this.host)) return;
    this.host.score(null);
    this.shot.dispose();
    this.shot = undefined;
    this.podView.openHatch(true);
    this.model.root.visible = true;
    this.model.clearWakePose();
    player.clearWakePose();
    this.model.update(this.survivor.controller,1,0);
    this.escortDelay=2.5;
  }

  dispose(): void { this.shot?.dispose(); }

  constructor(host: RescueHost) {
    this.host = host;
    this.podView = new EscapePodView(this.pod);
    host.scene.add(this.podView.root, this.model.root);
    this.survivor = new Survivor(this.pod.x, this.pod.z, this.pod.facing, {
      heightAt: terrainHeight,
      obstacles: host.staticColliders,
      columns: host.columns,
      boundsRadius: worldData.boundsRadius,
    });
    this.model.root.visible = false;
    moveSphereCollider(this.collider, 0, -100, 0);
  }

  /** Cado may walk out on the plains too once the pass is open. */
  setBounds(radius: number): void {
    this.survivor.controller.setBoundsRadius(radius);
  }

  /** Gives the rescue its slab (created with the other loose props). */
  attachSlab(prop: Prop): void {
    this.slab = prop;
    this.slabStart = { x: prop.position.x, z: prop.position.z };
  }

  interactables(): Interactable[] {
    const hatchY = terrainHeight(this.pod.hatchX, this.pod.hatchZ);
    return [{ id: rescuePoi.hatch, x: this.pod.hatchX, y: hatchY, z: this.pod.hatchZ, range: 2.8, promptKey: 'promptPodOpen' }, this.talkPoint];
  }

  /** undefined = not one of ours. */
  isAvailable(id: string): boolean | undefined {
    const s = this.host.state;
    if (id === rescuePoi.hatch) return !s.hasFlag(flags.rescued);
    if (id === rescuePoi.ines) return s.hasFlag(flags.survivorHome) && (this.survivor.mode === 'idle' || this.survivor.mode === 'walking');
    return undefined;
  }

  promptFor(id: string): StringKey | undefined {
    if (id === rescuePoi.hatch) return this.host.state.hasFlag(flags.hatchFreed) ? 'promptPodOpen' : 'promptPodSealed';
    if (id === rescuePoi.ines) return 'promptTalk';
    return undefined;
  }

  /** Returns true if handled. */
  use(id: string): boolean {
    if (id === rescuePoi.hatch) {
      this.useHatch();
      return true;
    }
    if (id === rescuePoi.ines) {
      this.talk();
      return true;
    }
    return false;
  }

  /** The workshop went up: Cado moves in. */
  onWorkshopBuilt(pad: BuildPad, rotation: 0 | 1 | 2 | 3): void {
    const spot = workshopSpot(pad, rotation);
    this.survivor.walkTo(spot.x, spot.z);
  }

  /**
   * Loading a save: put the pod, the base and Cado in the state the flags
   * describe, without replaying cards or toasts.
   */
  restore(saved: { mode: string; x: number; z: number } | null, workshop: { pad: BuildPad; rotation: 0 | 1 | 2 | 3 } | null): void {
    const s = this.host.state;
    if (!s.hasFlag(flags.rescued)) return;
    this.podView.openHatch(true);
    if (s.hasFlag(flags.survivorHome)) {
      this.residentCelebrated = true;
      this.poweredAnnounced = true;
      this.host.base.repairPanel(true);
      const spot = workshop ? workshopSpot(workshop.pad, workshop.rotation) : this.homeSpot();
      this.survivor.place(spot.x, spot.z, 'idle');
    } else {
      // Mid-escort: he is where he was, following again.
      const x = saved?.x ?? this.pod.hatchX;
      const z = saved?.z ?? this.pod.hatchZ;
      this.survivor.place(x, z, 'following');
    }
    const p = this.survivor.position;
    moveSphereCollider(this.collider, p.x, p.y + 0.9, p.z);
  }

  /**
   * The Pulsador hit something. If it was the slab, it rolls off the hatch
   * sideways along the pod (pushing it straight into the pod would only
   * bounce it back — the rescue shouldn't depend on the angle).
   */
  onPushHit(prop: Prop, aimX: number, aimZ: number): void {
    if (prop !== this.slab || this.host.state.hasFlag(flags.hatchFreed)) return;
    const ax = Math.sin(this.pod.axisYaw);
    const az = Math.cos(this.pod.axisYaw);
    const side = aimX * ax + aimZ * az >= 0 ? 1 : -1;
    prop.velocity.x = ax * side * 3.2 + aimX * 0.6;
    prop.velocity.z = az * side * 3.2 + aimZ * 0.6;
    prop.velocity.y = 1.4;
    prop.asleep = false;
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number): void {
    const s = this.host.state;
    const pod = this.pod;
    if (Math.hypot(playerX - pod.x, playerZ - pod.z) < 12) s.setFlag(flags.podReached);
    // Slab pushed away → hatch free (once).
    if (this.slab && !s.hasFlag(flags.hatchFreed)) {
      const moved = Math.hypot(this.slab.position.x - this.slabStart.x, this.slab.position.z - this.slabStart.z);
      if (moved > SLAB_FREE_DISTANCE) {
        s.setFlag(flags.hatchFreed);
        this.host.hud.showToast(t('toastHatchFree'));
        this.host.addTrauma(0.15);
      }
    }

    this.waitToastCooldown = Math.max(0, this.waitToastCooldown - dt);
    const events = this.survivor.fixedUpdate(dt, playerX, playerZ);
    if (events.startedWaiting && this.waitToastCooldown === 0) {
      this.host.hud.showToast(t('toastSallyWait'), 'warning');
      this.waitToastCooldown = 8;
    }
    const p = this.survivor.position;
    if (this.survivor.mode !== 'trapped') moveSphereCollider(this.collider, p.x, p.y + 0.9, p.z);

    // Escort ends when he reaches the base.
    if (this.survivor.mode === 'following' && Math.hypot(p.x - worldData.base.x, p.z - worldData.base.z) < HOME_RADIUS && s.setFlag(flags.survivorHome)) {
      const home = this.homeSpot();
      this.survivor.walkTo(home.x, home.z);
    }
    if (events.arrived && s.hasFlag(flags.survivorHome) && !this.residentCelebrated) {
      this.residentCelebrated = true;
      this.host.base.repairPanel();
    }
  }

  update(alpha: number, dt: number, elapsed: number): void {
    if(this.escortDelay>0){
      this.escortDelay-=dt;
      if(this.escortDelay<=0){
        this.say('sallyLineRescue',()=>!this.host.state.hasFlag(flags.survivorHome));
        this.storyDelay=5;
      }
    }
    // The walk home answers why nobody came for the player.
    if(this.storyDelay>0){
      this.storyDelay-=dt;
      if(this.storyDelay<=0)this.say('sallyLineAfter',()=>!this.host.state.hasFlag(flags.workshopUnlocked));
    }
    this.podView.update(dt, elapsed);
    if (this.survivor.mode !== 'trapped') {
      this.model.root.visible = true;
      this.model.update(this.survivor.controller, alpha, dt);
    }
    const p = this.survivor.position;
    this.talkPoint.x = p.x;
    this.talkPoint.y = p.y;
    this.talkPoint.z = p.z;

    // Power comes back once the panel is up: the lights and the Collins theme.
    if (this.host.base.isPowered && !this.poweredAnnounced) {
      this.poweredAnnounced = true;
      this.host.sound('homecoming');
    }
  }

  /** Where Cado stands at the base before the workshop exists: by the door, beside the broken panel. */
  private homeSpot(): { x: number; z: number } {
    const b = worldData.base;
    const lx = 1.9;
    const lz = baseLayout.habitat.radius + 1.9;
    return { x: b.x + lx * Math.cos(b.yaw) + lz * Math.sin(b.yaw), z: b.z - lx * Math.sin(b.yaw) + lz * Math.cos(b.yaw) };
  }

  private useHatch(): void {
    const s = this.host.state;
    if (!s.hasFlag(flags.hatchFreed)) {
      this.host.hud.showToast(t('toastHatchJammed'), 'warning');
      this.host.sound('push-hit');
      this.host.addTrauma(0.08);
      return;
    }
    if (!s.setFlag(flags.rescued)) return;
    this.podView.openHatch();
    this.host.sound('door');
    const pod = this.pod;
    this.survivor.release(pod.hatchX, pod.hatchZ, pod.facing);
    this.host.dust.burst(pod.hatchX, terrainHeight(pod.hatchX, pod.hatchZ), pod.hatchZ, 24, 1.4, 0.4);
    moveSphereCollider(this.collider, pod.hatchX, this.survivor.position.y+.9, pod.hatchZ);
    this.shot = new CadoRescue(this.host.container, this.host.camera);
  }

  private talk(): void {
    const s = this.host.state;
    if (!s.hasFlag(flags.workshopUnlocked)) {
      s.setFlag(flags.workshopUnlocked);
      // One delivery, backed by real inventory. Materials already in the
      // backpack still count, and the original recipe stays valid on old saves.
      this.host.giveItems('item-scrap',6);
      this.host.giveItems('item-regolith',3);
      this.say('sallyLineWorkshop', () => !s.colony.has('building-workshop'));
      return;
    }
    if (!s.colony.has('building-workshop')) {
      this.say('sallyLineWaiting');
      return;
    }
    if (!s.hasFlag(flags.pulsadorUpgraded)) {
      s.setFlag(flags.pulsadorUpgraded);
      this.host.pulsador.upgrade();
      this.host.celebrate({
        stamp: t('upgradeStamp'),
        name: t('pulsadorUpgradeName'),
        description: t('pulsadorUpgradeDescription'),
        hints: [t('pulsadorHintJump3')],
      });
      window.setTimeout(() => this.say('sallyLineUpgrade', () => !s.hasFlag(flags.passOpened)), 2400);
      return;
    }
    // Meteor iron: a bigger suit tank.
    if (s.hasFlag(flags.ironFound) && !s.hasFlag(flags.suitTankUpgraded)) {
      if (!this.host.spendItems('item-iron', SUIT_TANK_IRON)) {
        this.say('sallyLineIron');
        return;
      }
      s.setFlag(flags.suitTankUpgraded);
      this.host.upgradeSuitTank();
      this.host.celebrate({
        stamp: t('upgradeStamp'),
        name: t('suitTankName'),
        description: t('suitTankDescription'),
        hints: [t('suitTankHint')],
      });
      window.setTimeout(() => this.say('sallyLineTank'), 2400);
      return;
    }
    // What the rest of the iron is for.
    if (s.hasFlag(flags.suitTankUpgraded) && s.setFlag('said-sallyLineIronBase')) {
      this.say('sallyLineIronBase');
      return;
    }
    // Once the pass is open: the tracks that leave the base lead somewhere.
    if (s.hasFlag(flags.passOpened) && !s.hasFlag(flags.roverFound)) {
      this.say('sallyLineRover');
      return;
    }
    this.say(s.hasFlag(flags.crewHome) ? 'sallyReunion' : 'sallyLineAfter');
  }

  private say(line: StringKey, valid?: () => boolean): void {
    this.host.hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`, t(line), undefined, 'instant', valid);
  }
}
