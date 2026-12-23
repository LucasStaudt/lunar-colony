import type { Scene } from 'three';
import type { GameState } from '../../core/GameState.ts';
import type { Interactable, InteractionHandler } from '../../interaction/InteractionSystem.ts';
import { type ItemId, itemDefinitions } from '../../inventory/itemDefinitions.ts';
import { collectResource } from '../../resources/collectResource.ts';
import { resourceDefinitions } from '../../resources/resourceDefinitions.ts';
import { createResourceNodes, type ResourceNode } from '../../resources/resourceNodes.ts';
import { ResourceNodeView } from '../../resources/ResourceNodeView.ts';
import type { HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';

/** Scrap and regolith in the world: prompts, collecting, the focus ring. */
export class ResourceCollector implements InteractionHandler {
  readonly nodes = new Map<string, ResourceNode>();
  private readonly view: ResourceNodeView;

  private readonly state: GameState;
  private readonly hud: HUD;

  /** Extra units carried by companions near (x, z). */
  private readonly carriers: (x: number, z: number) => { extra: number; names: string[] };

  constructor(state: GameState, hud: HUD, scene: Scene, carriers: (x: number, z: number) => { extra: number; names: string[] }) {
    this.carriers = carriers;
    this.state = state;
    this.hud = hud;
    const list = createResourceNodes();
    for (const node of list) this.nodes.set(node.id, node);
    this.view = new ResourceNodeView(list);
    scene.add(this.view.root);
  }

  get root() {
    return this.view.root;
  }

  interactables(): Interactable[] {
    return [...this.nodes.values()].map((node) => {
      const def = resourceDefinitions[node.kind];
      return { id: node.id, x: node.x, y: node.y, z: node.z, range: def.interactRange, promptKey: def.promptKey };
    });
  }

  isAvailable(id: string): boolean | undefined {
    const node = this.nodes.get(id);
    return node ? !this.state.isDepleted(node) : undefined;
  }

  use(id: string): boolean {
    const node = this.nodes.get(id);
    if (!node) return false;
    const result = collectResource(this.state, node);
    switch (result.status) {
      case 'collected': {
        this.view.playPickup(node.id, result.depleted);
        this.hud.setInventory(this.state.inventory.getSlots(), result.itemId);
        const item = t(itemDefinitions[result.itemId].nameKey);
        this.hud.showToast(t('toastCollected', { amount: result.amount, item }));
        // Carrier companions bring an extra unit each (capped).
        const bonus = this.carriers(node.x, node.z);
        const extra = bonus.extra > 0 ? this.state.inventory.add(result.itemId, bonus.extra) : 0;
        if (extra > 0) {
          this.hud.setInventory(this.state.inventory.getSlots(), result.itemId);
          this.hud.showToast(t('toastCarrierBonus', { amount: extra, names: bonus.names.join(', ') }));
        }
        break;
      }
      case 'inventory-full':
        this.hud.showToast(t('toastInventoryFull'), 'warning');
        break;
      case 'already-depleted':
        break;
    }
    return true;
  }

  /** Only collectibles have a ground ring; anything else clears it. */
  setFocused(id: string | null): void {
    this.view.setFocused(id && this.nodes.has(id) ? id : null);
  }

  /** From a save: depleted nodes are gone. */
  restore(): void {
    for (const node of this.nodes.values()) if (this.state.isDepleted(node)) this.view.hide(node.id);
  }

  /** Nearest untouched node that gives one of `items` (null if none). */
  nearest(items: ReadonlySet<ItemId>, x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (const node of this.nodes.values()) {
      if (this.state.isDepleted(node) || !items.has(resourceDefinitions[node.kind].itemId)) continue;
      const d = Math.hypot(node.x - x, node.z - z);
      if (d < bestD) {
        bestD = d;
        best = { x: node.x, z: node.z };
      }
    }
    return best;
  }

  update(dt: number, elapsed: number): void {
    this.view.update(dt, elapsed);
  }

  dispose(): void {
    this.view.dispose();
  }
}
