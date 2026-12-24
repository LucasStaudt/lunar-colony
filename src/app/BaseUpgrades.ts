import { type BuildingId, buildingIds } from '../colony/buildingDefinitions.ts';
import { buildingYaw, findPad, padTopY } from '../colony/placement.ts';
import { upgradeOf, upgrades, upgradeSide } from '../colony/upgrades.ts';
import type { Interactable, InteractionHandler } from '../interaction/InteractionSystem.ts';
import { flags } from '../progression/objectives.ts';
import { type StringKey, t } from '../ui/strings.ts';
import type { GameServices } from './services.ts';

export interface BaseUpgradesHost extends GameServices {
  /** Bolts the new piece on. */
  reinforce(id: BuildingId, animate: boolean): void;
}

/** Iron reinforces the buildings of Collins: E at the side of each one. */
export class BaseUpgrades implements InteractionHandler {
  private readonly host: BaseUpgradesHost;
  private readonly spots: { building: BuildingId; point: Interactable & { x: number; y: number; z: number } }[];

  constructor(host: BaseUpgradesHost) {
    this.host = host;
    this.spots = buildingIds.map((building) => ({
      building,
      point: { id: `reinforce-${building}`, x: 0, y: -100, z: 0, range: 2.1, promptKey: upgrades[building].promptKey },
    }));
  }

  interactables(): Interactable[] {
    // The buildings may go on any pad: follow them.
    for (const { building, point } of this.spots) {
      const placed = this.host.state.colony.all().find((b) => b.definitionId === building), pad = placed && findPad(placed.padId);
      if (!placed || !pad) continue;
      const yaw = buildingYaw(pad, placed.rotation), c = Math.cos(yaw), s = Math.sin(yaw);
      const side = upgradeSide(building);
      point.x = pad.x + side.x * c + side.z * s;
      point.z = pad.z - side.x * s + side.z * c;
      point.y = padTopY(pad);
    }
    return this.spots.map((s) => s.point);
  }

  isAvailable(id: string): boolean | undefined {
    const spot = this.spots.find((s) => s.point.id === id);
    if (!spot) return undefined;
    const { state } = this.host;
    return state.hasFlag(flags.ironFound) && state.hasFlag(flags.survivorHome) && state.colony.has(spot.building) && !state.hasFlag(upgradeOf(spot.building));
  }

  use(id: string): boolean {
    const spot = this.spots.find((s) => s.point.id === id);
    if (!spot) return false;
    const { state, hud, dust } = this.host, up = upgrades[spot.building], { point } = spot;
    if (!this.host.spendItems('item-iron', up.iron)) {
      hud.showToast(t('upMissing', { n: up.iron - state.inventory.count('item-iron') }), 'warning');
      return true;
    }
    state.setFlag(upgradeOf(spot.building));
    hud.setInventory(state.inventory.getSlots());
    dust.burst(point.x, point.y, point.z, 26, 1.7, 0.5);
    this.host.addTrauma(0.25);
    this.host.sound('built', { at: point });
    this.host.reinforce(spot.building, true);
    const next: StringKey = 'upHint';
    this.host.celebrate({ stamp: t('upgradeStamp'), name: t(up.nameKey), description: t(up.effectKey), hints: buildingIds.every((b) => state.hasFlag(upgradeOf(b))) ? [] : [t(next)] });
    return true;
  }
}
