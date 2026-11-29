import type { BuildingId } from './buildingDefinitions.ts';

/** A placed module. Plain data with stable ids (serializable for the save). */
export interface PlacedBuilding {
  readonly id: string;
  readonly definitionId: BuildingId;
  readonly padId: string;
  /** Quarter turns (0..3) relative to the pad's default yaw. */
  readonly rotation: 0 | 1 | 2 | 3;
}

export class ColonyState {
  private readonly buildings = new Map<string, PlacedBuilding>();

  all(): readonly PlacedBuilding[] {
    return [...this.buildings.values()];
  }

  onPad(padId: string): PlacedBuilding | undefined {
    for (const b of this.buildings.values()) if (b.padId === padId) return b;
    return undefined;
  }

  has(definitionId: BuildingId): boolean {
    for (const b of this.buildings.values()) if (b.definitionId === definitionId) return true;
    return false;
  }

  add(building: PlacedBuilding): void {
    if (this.buildings.has(building.id)) throw new Error(`Building ${building.id} already exists`);
    this.buildings.set(building.id, building);
  }
}
