import type { Scene } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import { build, type BuildCheck, checkBuild } from '../../colony/buildCommands.ts';
import { type BuildingDefinition, buildingDefinitions, type BuildingId } from '../../colony/buildingDefinitions.ts';
import { upgradeOf, upgradeSide } from '../../colony/upgrades.ts';
import { BuildSiteView } from '../../colony/BuildSiteView.ts';
import { openPad } from '../../colony/openPad.ts';
import { type BuildPad, buildingYaw, findPad, padTopY, worldColliders } from '../../colony/placement.ts';
import type { PlacedBuilding } from '../../colony/ColonyState.ts';
import type { GameState } from '../../core/GameState.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { InputManager } from '../../input/InputManager.ts';
import type { Interactable, InteractionHandler } from '../../interaction/InteractionSystem.ts';
import { itemDefinitions } from '../../inventory/itemDefinitions.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import { pendingBuilding } from '../../progression/objectives.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import type { BuildCardModel, HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';
import { type CapsuleCollider, capsuleCollider } from '../../world/collision.ts';
import { worldData } from '../../world/worldData.ts';

type Rotation = 0 | 1 | 2 | 3;

/** Leave the pad farther than this and the blueprint closes. */
const BUILD_MODE_MAX_DISTANCE = 4.6;

export interface ConstructionHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly input: InputManager;
  readonly player: PlayerController;
  readonly dust: DustSystem;
  readonly cameraRig: CameraRig;
  addSolid(capsules: readonly CapsuleCollider[]): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
  /** Build mode opened (the resource focus ring should go away). */
  onEnter(): void;
  /** A new building finished rising (story hooks: radio, Cado, the greenhouse). */
  onRaised(id: BuildingId, pad: BuildPad, rotation: Rotation): void;
}

/**
 * Building on the pads: the "E — Construir aqui" prompt, the blueprint card
 * with costs, the ghost preview, rotation and the rising animation.
 * The rules (costs, unlocks, validity) live in colony/buildCommands.ts.
 */
export class Construction implements InteractionHandler {
  private readonly sites = new BuildSiteView();
  private mode: { padId: string; rotation: Rotation; cardKey: string } | null = null;
  /** What the open card is about (the colony's next building). */
  private def: BuildingDefinition = buildingDefinitions['building-relay-tower'];

  private readonly host: ConstructionHost;

  constructor(host: ConstructionHost) {
    this.host = host;
    host.scene.add(this.sites.root);
  }

  get active(): boolean {
    return this.mode !== null;
  }

  interactables(): Interactable[] {
    return worldData.buildPads.map((pad) => ({ id: pad.id, x: pad.x, y: padTopY(pad), z: pad.z, range: 3.4, promptKey: 'promptBuild' }));
  }

  /** Only the slab that is waiting for the next building (colony/openPad.ts). */
  isAvailable(id: string): boolean | undefined {
    if (!findPad(id)) return undefined;
    const state = this.host.state;
    return openPad(state)?.id === id;
  }

  use(id: string): boolean {
    if (!findPad(id)) return false;
    const def = pendingBuilding(this.host.state);
    if (!def) return true;
    this.def = def;
    this.mode = { padId: id, rotation: 0, cardKey: '' };
    this.host.onEnter();
    this.host.hud.setInteractPrompt(null);
    return true;
  }

  /** From a save: raise every building instantly. Returns them for the story systems. */
  restore(): { id: BuildingId; pad: BuildPad; rotation: Rotation }[] {
    const out: { id: BuildingId; pad: BuildPad; rotation: Rotation }[] = [];
    for (const placed of this.host.state.colony.all()) {
      const pad = findPad(placed.padId);
      if (!pad) continue;
      this.sites.place(placed, false);
      this.host.addSolid(worldColliders(buildingDefinitions[placed.definitionId], pad, placed.rotation, placed.id));
      if (this.host.state.hasFlag(upgradeOf(placed.definitionId))) this.reinforce(placed.definitionId, false);
      out.push({ id: placed.definitionId, pad, rotation: placed.rotation });
    }
    return out;
  }

  /** A module is on its way up (its story hook has not run yet). */
  raising = false;
  /** E pressed while standing on the pad: hop off, then build. */
  private steppingOff = false;

  /** Per frame while the blueprint is open: rotate, preview, confirm. */
  update(): void {
    const mode = this.mode;
    const pad = mode ? findPad(mode.padId) : undefined;
    if (!mode || !pad) return;
    const { input, player, state, hud } = this.host;
    const p = player.position;
    const distance = Math.hypot(p.x - pad.x, p.z - pad.z);
    if (distance > BUILD_MODE_MAX_DISTANCE) {
      this.exit();
      return;
    }
    if (input.consumePress('rotate')) mode.rotation = ((mode.rotation + 1) % 4) as Rotation;

    const request = { definitionId: this.def.id, padId: pad.id, rotation: mode.rotation, playerDistance: distance } as const;
    // Standing on the pad is not the player's problem: the suit hops off by itself.
    const check = checkBuild(state, { ...request, playerDistance: Infinity });
    this.sites.showGhost(pad.id, this.def, mode.rotation, check.ok);
    this.refreshCard(check);

    const pressed = input.consumePress('interact');
    if (!pressed && !this.steppingOff) return;
    if (check.ok && distance < this.def.footprintRadius) {
      if (pressed && player.grounded) {
        const back = distance > 0.05 ? { x: (p.x - pad.x) / distance, z: (p.z - pad.z) / distance } : { x: -Math.sin(player.facing), z: -Math.cos(player.facing) };
        player.knockback(back.x, back.z, 3.6, 0.9);
        this.steppingOff = true;
      }
      return;
    }
    this.steppingOff = false;
    const result = build(state, request);
    if ('failed' in result) {
      hud.showToast(statusText(result.failed), 'warning');
      return;
    }
    this.raise(result.placed, pad);
  }

  reinforce(id: BuildingId, animate: boolean): void {
    this.sites.reinforce(id, animate);
    const placed = this.host.state.colony.all().find((b) => b.definitionId === id), pad = placed && findPad(placed.padId);
    if (!placed || !pad || id === 'building-relay-tower') return;
    const yaw = buildingYaw(pad, placed.rotation), side = upgradeSide(id), lx = side.x * 0.86, lz = -0.6, y = padTopY(pad);
    const x = pad.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z = pad.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    this.host.addSolid([capsuleCollider(`${placed.id}-iron`, { x, y, z }, { x, y: y + 1.5, z }, 0.42)]);
  }

  /** Per frame, always: the buildings' idle animation. */
  animate(dt: number, elapsed: number): void {
    const state = this.host.state, open = openPad(state)?.id;
    this.sites.showPads((id) => id === open || state.colony.onPad(id) !== undefined, dt);
    this.sites.update(dt, elapsed);
  }

  dispose(): void {
    this.sites.dispose();
  }

  /** Success: spend (already done), collide, raise, then the story hook. */
  private raise(placed: PlacedBuilding, pad: BuildPad): void {
    const { hud, state, dust, cameraRig } = this.host;
    const def = this.def;
    this.host.addSolid(worldColliders(def, pad, placed.rotation, placed.id));
    hud.setInventory(state.inventory.getSlots());
    hud.showToast(t('toastBuilt', { name: t(def.nameKey) }));
    this.exit();
    const y = padTopY(pad);
    dust.burst(pad.x, y, pad.z, 40, 2.2, 0.5);
    cameraRig.addTrauma(0.3);
    this.host.sound('build');
    this.raising = true;
    this.sites.place(placed, true, () => {
      this.raising = false;
      dust.burst(pad.x, y, pad.z, 30, 1.6, 0.3);
      cameraRig.addTrauma(0.35);
      this.host.sound('built');
      this.host.onRaised(def.id, pad, placed.rotation);
    });
  }

  private exit(): void {
    this.steppingOff = false;
    this.mode = null;
    this.sites.hideGhost();
    this.host.hud.setBuildCard(null);
  }

  /** Rebuilds the blueprint card only when something on it changed. */
  private refreshCard(check: BuildCheck): void {
    const mode = this.mode;
    if (!mode) return;
    const inventory = this.host.state.inventory;
    const costs = this.def.cost.map((c) => ({
      name: t(itemDefinitions[c.itemId].nameKey),
      color: itemDefinitions[c.itemId].iconColor,
      have: inventory.count(c.itemId),
      need: c.quantity,
    }));
    const status = statusText(check);
    const key = `${status}|${costs.map((c) => c.have).join(',')}`;
    if (key === mode.cardKey) return;
    mode.cardKey = key;
    const model: BuildCardModel = {
      title: t(this.def.nameKey),
      functionText: t(this.def.functionKey),
      costs,
      statusText: status,
      ready: check.ok,
    };
    this.host.hud.setBuildCard(model);
  }
}

function statusText(check: BuildCheck): string {
  if (check.ok) return t('buildReady');
  switch (check.reason) {
    case 'missing-resources':
      return t('buildMissing');
    case 'player-in-the-way':
      return t('buildPlayerInTheWay');
    case 'pad-occupied':
      return t('buildPadOccupied');
    case 'locked':
      return t('buildLocked');
  }
}
