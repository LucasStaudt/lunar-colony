import { type BuildingId, buildingIds } from './buildingDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

/**
 * What Earth iron is for (23/12): each building of Collins can be reinforced
 * once. One upgrade, one effect the player can feel, one new piece on the model.
 */
export interface BuildingUpgrade {
  readonly iron: number;
  readonly nameKey: StringKey;
  readonly promptKey: StringKey;
  readonly effectKey: StringKey;
}

export const upgrades: Readonly<Record<BuildingId, BuildingUpgrade>> = {
  // The map shows where the last rain left iron.
  'building-relay-tower': { iron: 4, nameKey: 'upRelayName', promptKey: 'upRelayPrompt', effectKey: 'upRelayEffect' },
  // Out of air once per outing? A bottle opens instead of a blackout.
  'building-workshop': { iron: 6, nameKey: 'upWorkshopName', promptKey: 'upWorkshopPrompt', effectKey: 'upWorkshopEffect' },
  // The plants fill a bigger tank.
  'building-greenhouse': { iron: 8, nameKey: 'upGreenhouseName', promptKey: 'upGreenhousePrompt', effectKey: 'upGreenhouseEffect' },
  // Whoever eats brings back twice as much.
  'building-canteen': { iron: 8, nameKey: 'upCanteenName', promptKey: 'upCanteenPrompt', effectKey: 'upCanteenEffect' },
};

/**
 * Where the iron goes, in building space: the side nobody works at (the crew
 * stations are on the other one, and E would talk to them instead).
 */
export function upgradeSide(id: BuildingId): { x: number; z: number } {
  return { x: id === 'building-relay-tower' ? 1.95 : -1.95, z: -0.35 };
}

/** Extra seconds of air from the reinforced greenhouse. */
export const greenhouseAir = 25;

/** Persistent flag of a reinforced building: do not rename. */
export function upgradeOf(id: BuildingId): string {
  return `upgrade-${id.slice('building-'.length)}`;
}

export const upgradeTotal = buildingIds.reduce((n, id) => n + upgrades[id].iron, 0);
