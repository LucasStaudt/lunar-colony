import type { ItemId } from '../inventory/itemDefinitions.ts';
import type { StringKey } from '../ui/strings.ts';

export type ResourceKind = 'resource-scrap' | 'resource-regolith';

export interface ResourceDefinition {
  readonly kind: ResourceKind;
  readonly itemId: ItemId;
  readonly promptKey: StringKey;
  /** Max distance (m) from the player's feet to interact. */
  readonly interactRange: number;
}

export const resourceDefinitions: Readonly<Record<ResourceKind, ResourceDefinition>> = {
  'resource-scrap': {
    kind: 'resource-scrap',
    itemId: 'item-scrap',
    promptKey: 'promptCollectScrap',
    interactRange: 2.4,
  },
  'resource-regolith': {
    kind: 'resource-regolith',
    itemId: 'item-regolith',
    promptKey: 'promptCollectRegolith',
    interactRange: 2.4,
  },
};
