import type { StringKey } from '../ui/strings.ts';

export type ItemId = 'item-scrap' | 'item-regolith' | 'item-alien-gel' | 'item-power-cell' | 'item-oxygen';

export type ItemCategory = 'material' | 'component' | 'sample' | 'tool' | 'quest';

export interface ItemDefinition {
  readonly id: ItemId;
  readonly nameKey: StringKey;
  readonly descriptionKey: StringKey;
  readonly category: ItemCategory;
  /** Max quantity in a single inventory slot. */
  readonly stackLimit: number;
  /** Placeholder icon colour until real icons exist. */
  readonly iconColor: string;
}

/** First loop uses only two materials (see GAME_DESIGN §6). */
export const itemDefinitions: Readonly<Record<ItemId, ItemDefinition>> = {
  'item-scrap': {
    id: 'item-scrap',
    nameKey: 'itemScrapName',
    descriptionKey: 'itemScrapDescription',
    category: 'material',
    stackLimit: 20,
    iconColor: '#e0642a',
  },
  'item-regolith': {
    id: 'item-regolith',
    nameKey: 'itemRegolithName',
    descriptionKey: 'itemRegolithDescription',
    category: 'material',
    stackLimit: 20,
    iconColor: '#9fb7c9',
  },
  /** M10: left by a defeated creature; fertiliser for the greenhouse later (M12). */
  'item-alien-gel': {
    id: 'item-alien-gel',
    nameKey: 'itemGelName',
    descriptionKey: 'itemGelDescription',
    category: 'sample',
    stackLimit: 20,
    iconColor: '#e8b13a',
  },
  /** M11: Chawla station's power cells (three bring the door back). */
  'item-power-cell': {
    id: 'item-power-cell',
    nameKey: 'itemCellName',
    descriptionKey: 'itemCellDescription',
    category: 'quest',
    stackLimit: 3,
    iconColor: '#e0a83a',
  },
  /** M12: spare oxygen from the LUNA-3 module (Mae needs two to walk out). */
  'item-oxygen': {
    id: 'item-oxygen',
    nameKey: 'itemOxygenName',
    descriptionKey: 'itemOxygenDescription',
    category: 'quest',
    stackLimit: 2,
    iconColor: '#4f8f96',
  },
};

export const itemIds = Object.keys(itemDefinitions) as ItemId[];

export function isItemId(value: string): value is ItemId {
  return Object.hasOwn(itemDefinitions, value);
}
