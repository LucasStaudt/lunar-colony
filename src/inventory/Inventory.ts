import { type ItemId, itemDefinitions } from './itemDefinitions.ts';

export interface InventorySlot {
  readonly itemId: ItemId;
  readonly quantity: number;
}

function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0;
}

/**
 * Slot-based inventory. Pure logic: no DOM, no Three.js.
 * Invariants: every slot holds 1..stackLimit of one item; quantities are integers.
 */
export class Inventory {
  readonly slotCount: number;
  private readonly slots: (InventorySlot | null)[];

  constructor(slotCount: number) {
    if (!Number.isInteger(slotCount) || slotCount <= 0) throw new RangeError('slotCount must be a positive integer');
    this.slotCount = slotCount;
    this.slots = new Array<InventorySlot | null>(slotCount).fill(null);
  }

  /**
   * Replaces every slot from saved data. Unknown items and bad quantities are
   * dropped; quantities above the stack limit are clamped (a save can never
   * create more than one stack per slot).
   */
  restoreSlots(saved: readonly ({ readonly itemId: string; readonly quantity: number } | null)[]): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = saved[i];
      if (!slot || !(slot.itemId in itemDefinitions) || !isValidQuantity(slot.quantity)) {
        this.slots[i] = null;
        continue;
      }
      const itemId = slot.itemId as ItemId;
      this.slots[i] = { itemId, quantity: Math.min(slot.quantity, itemDefinitions[itemId].stackLimit) };
    }
  }

  /** Snapshot of the slots for display. */
  getSlots(): readonly (InventorySlot | null)[] {
    return this.slots.slice();
  }

  count(itemId: ItemId): number {
    let total = 0;
    for (const slot of this.slots) if (slot?.itemId === itemId) total += slot.quantity;
    return total;
  }

  /** How many of `itemId` could still be added. */
  spaceFor(itemId: ItemId): number {
    const limit = itemDefinitions[itemId].stackLimit;
    let space = 0;
    for (const slot of this.slots) {
      if (slot === null) space += limit;
      else if (slot.itemId === itemId) space += limit - slot.quantity;
    }
    return space;
  }

  /**
   * Adds up to `quantity`, filling existing stacks first.
   * Returns how many were actually added (0 for invalid input or full inventory).
   */
  add(itemId: ItemId, quantity: number): number {
    if (!isValidQuantity(quantity)) return 0;
    const limit = itemDefinitions[itemId].stackLimit;
    let remaining = quantity;

    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      const slot = this.slots[i];
      if (slot?.itemId !== itemId || slot.quantity >= limit) continue;
      const moved = Math.min(limit - slot.quantity, remaining);
      this.slots[i] = { itemId, quantity: slot.quantity + moved };
      remaining -= moved;
    }
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (this.slots[i] !== null) continue;
      const moved = Math.min(limit, remaining);
      this.slots[i] = { itemId, quantity: moved };
      remaining -= moved;
    }
    return quantity - remaining;
  }

  /** Removes exactly `quantity` or nothing. Returns true on success. */
  remove(itemId: ItemId, quantity: number): boolean {
    if (!isValidQuantity(quantity) || this.count(itemId) < quantity) return false;
    let remaining = quantity;
    // Take from the last stacks first so the first slots stay stable.
    for (let i = this.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = this.slots[i];
      if (slot?.itemId !== itemId) continue;
      const taken = Math.min(slot.quantity, remaining);
      this.slots[i] = slot.quantity - taken > 0 ? { itemId, quantity: slot.quantity - taken } : null;
      remaining -= taken;
    }
    return true;
  }
}
