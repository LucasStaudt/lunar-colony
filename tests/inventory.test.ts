import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { Inventory } from '../src/inventory/Inventory.ts';
import { collectResource } from '../src/resources/collectResource.ts';
import type { ResourceNode } from '../src/resources/resourceNodes.ts';

const node = (id: string, quantity: number): ResourceNode => ({ id, kind: 'resource-scrap', x: 0, y: 0, z: 0, quantity, yaw: 0 });

test('add stacks into existing slots before opening new ones', () => {
  const inv = new Inventory(3);
  assert.equal(inv.add('item-scrap', 15), 15);
  assert.equal(inv.add('item-scrap', 10), 10); // 20 + 5
  const slots = inv.getSlots();
  assert.deepEqual(slots[0], { itemId: 'item-scrap', quantity: 20 });
  assert.deepEqual(slots[1], { itemId: 'item-scrap', quantity: 5 });
  assert.equal(slots[2], null);
  assert.equal(inv.count('item-scrap'), 25);
});

test('rejects invalid quantities', () => {
  const inv = new Inventory(2);
  for (const bad of [0, -3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(inv.add('item-scrap', bad), 0, `add(${bad})`);
    assert.equal(inv.remove('item-scrap', bad), false, `remove(${bad})`);
  }
  assert.equal(inv.count('item-scrap'), 0);
  assert.throws(() => new Inventory(0));
});

test('full inventory accepts only what fits', () => {
  const inv = new Inventory(2);
  assert.equal(inv.add('item-regolith', 20), 20);
  assert.equal(inv.add('item-scrap', 25), 20);
  assert.equal(inv.add('item-scrap', 1), 0);
  assert.equal(inv.spaceFor('item-scrap'), 0);
});

test('remove is all-or-nothing and never goes negative', () => {
  const inv = new Inventory(4);
  inv.add('item-scrap', 7);
  assert.equal(inv.remove('item-scrap', 8), false);
  assert.equal(inv.count('item-scrap'), 7);
  assert.equal(inv.remove('item-scrap', 7), true);
  assert.equal(inv.count('item-scrap'), 0);
  assert.ok(inv.getSlots().every((s) => s === null));
});

test('collecting a node twice never duplicates items', () => {
  const state = new GameState();
  const n = node('node-test', 3);
  const first = collectResource(state, n);
  assert.deepEqual(first, { status: 'collected', itemId: 'item-scrap', amount: 3, depleted: true });
  assert.deepEqual(collectResource(state, n), { status: 'already-depleted' });
  assert.equal(state.inventory.count('item-scrap'), 3);
});

test('partial pickup leaves the remainder in the node', () => {
  const state = new GameState();
  // Fill all but 2 units of scrap space.
  state.inventory.add('item-regolith', 20 * (state.inventory.slotCount - 1));
  state.inventory.add('item-scrap', 18);
  const n = node('node-partial', 5);
  const r = collectResource(state, n);
  assert.deepEqual(r, { status: 'collected', itemId: 'item-scrap', amount: 2, depleted: false });
  assert.equal(state.remainingIn(n), 3);
  assert.deepEqual(collectResource(state, n), { status: 'inventory-full', itemId: 'item-scrap' });
  assert.equal(state.remainingIn(n), 3);
});
