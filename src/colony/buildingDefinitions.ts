import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

export type BuildingId = 'building-relay-tower' | 'building-workshop' | 'building-greenhouse' | 'building-canteen';
export type PrefabId = 'relay-tower' | 'workshop' | 'greenhouse' | 'canteen';

export interface CostEntry {
  readonly itemId: ItemId;
  readonly quantity: number;
}

/** Collision capsule in building-local space (metres, +Z = building front). */
export interface LocalCapsule {
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly radius: number;
}

export interface BuildingDefinition {
  readonly id: BuildingId;
  readonly nameKey: StringKey;
  readonly functionKey: StringKey;
  readonly cost: readonly CostEntry[];
  /** Radius that must be free (no player) when placing. */
  readonly footprintRadius: number;
  /** Visual height, used for the "rise" animation. */
  readonly height: number;
  readonly prefab: PrefabId;
  readonly colliders: readonly LocalCapsule[];
  /** Blueprint required before it can be built (null = available from start). */
  readonly requiresUnlock: string | null;
}

export const buildingDefinitions: Readonly<Record<BuildingId, BuildingDefinition>> = {
  'building-relay-tower': {
    id: 'building-relay-tower',
    nameKey: 'buildingRelayName',
    functionKey: 'buildingRelayFunction',
    // One mound and two wrecks: the first errand after the end of the world is short (23/12).
    cost: [
      { itemId: 'item-scrap', quantity: 4 },
      { itemId: 'item-regolith', quantity: 3 },
    ],
    footprintRadius: 1.5,
    height: 7.4,
    prefab: 'relay-tower',
    colliders: [
      // Equipment cabinet + tripod base
      { ax: 0, ay: 0, az: 0, bx: 0, by: 1.4, bz: 0, radius: 1.0 },
      // Mast
      { ax: 0, ay: 1.4, az: 0, bx: 0, by: 6.6, bz: 0, radius: 0.25 },
    ],
    requiresUnlock: null,
  },
  /** M7: Cado's workshop. His station; upgrades the Pulsador (2 charges). */
  'building-workshop': {
    id: 'building-workshop',
    nameKey: 'buildingWorkshopName',
    functionKey: 'buildingWorkshopFunction',
    cost: [
      { itemId: 'item-scrap', quantity: 6 },
      { itemId: 'item-regolith', quantity: 4 },
    ],
    footprintRadius: 1.6,
    height: 3.2,
    prefab: 'workshop',
    colliders: [
      // Module body (a box, approximated by a horizontal capsule)
      { ax: -0.75, ay: 1.0, az: -0.15, bx: 0.75, by: 1.0, bz: -0.15, radius: 1.05 },
    ],
    requiresUnlock: 'unlock-workshop',
  },
  /** M12b: Anne's greenhouse. A grow module and four sealed growing pods in front. */
  'building-greenhouse': {
    id: 'building-greenhouse',
    nameKey: 'buildingGreenhouseName',
    functionKey: 'buildingGreenhouseFunction',
    cost: [
      { itemId: 'item-scrap', quantity: 6 },
      { itemId: 'item-regolith', quantity: 6 },
    ],
    footprintRadius: 1.8,
    height: 2.6,
    prefab: 'greenhouse',
    colliders: [
      // Grow module (behind the pods)
      { ax: -0.9, ay: 0.9, az: -0.6, bx: 0.9, by: 0.9, bz: -0.6, radius: 0.85 },
      // The row of growing pods
      { ax: -1.2, ay: 0.24, az: 1, bx: 1.2, by: 0.24, bz: 1, radius: 0.36 },
    ],
    requiresUnlock: 'unlock-greenhouse',
  },
  /** Card 2 (Dec/2026): the canteen. The pantry turns potatoes into meals; breakfast at dawn. */
  'building-canteen': {
    id: 'building-canteen',
    nameKey: 'buildingCanteenName',
    functionKey: 'buildingCanteenFunction',
    cost: [
      { itemId: 'item-scrap', quantity: 6 },
      { itemId: 'item-regolith', quantity: 4 },
    ],
    footprintRadius: 1.7,
    height: 2.7,
    prefab: 'canteen',
    colliders: [
      // Long module behind the table
      { ax: -0.95, ay: 0.95, az: -0.55, bx: 0.95, by: 0.95, bz: -0.55, radius: 0.95 },
      // Table and its two benches
      { ax: -0.47, ay: 0.5, az: 1.3, bx: 0.47, by: 0.5, bz: 1.3, radius: 0.28 },
      { ax: -0.55, ay: 0.29, az: 0.82, bx: 0.55, by: 0.29, bz: 0.82, radius: 0.16 },
      { ax: -0.55, ay: 0.29, az: 1.78, bx: 0.55, by: 0.29, bz: 1.78, radius: 0.16 },
    ],
    requiresUnlock: 'unlock-canteen',
  },
};

export const buildingIds = Object.keys(buildingDefinitions) as BuildingId[];
