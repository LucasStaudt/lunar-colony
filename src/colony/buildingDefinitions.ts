import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

export type BuildingId = 'building-relay-tower' | 'building-workshop';
export type PrefabId = 'relay-tower' | 'workshop';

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
    cost: [
      { itemId: 'item-scrap', quantity: 6 },
      { itemId: 'item-regolith', quantity: 6 },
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
  /** M7: Sally's workshop. Her station; upgrades the Pulsador (3 charges). */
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
};

export const buildingIds = Object.keys(buildingDefinitions) as BuildingId[];
