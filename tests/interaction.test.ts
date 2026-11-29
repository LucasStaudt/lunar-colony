import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findFocus, type Interactable } from '../src/interaction/InteractionSystem.ts';

const item = (id: string, x: number, z: number, y = 0): Interactable => ({ id, x, y, z, range: 2.4, promptKey: 'promptCollectScrap' });
const viewer = { x: 0, y: 0, z: 0, viewX: 0, viewZ: -1 };
const all = () => true;

test('ignores things out of range', () => {
  assert.equal(findFocus([item('far', 0, -3)], all, viewer), null);
  assert.equal(findFocus([item('near', 0, -2)], all, viewer)?.id, 'near');
});

test('ignores things far above or below (e.g. standing on a hull)', () => {
  assert.equal(findFocus([item('below', 0, -1, -3)], all, viewer), null);
});

test('prefers an object in front over a slightly closer one behind', () => {
  const front = item('front', 0, -1.6);
  const behind = item('behind', 0, 1.4);
  assert.equal(findFocus([behind, front], all, viewer)?.id, 'front');
});

test('skips unavailable (depleted) objects', () => {
  const a = item('a', 0, -1);
  const b = item('b', 0, -2);
  assert.equal(findFocus([a, b], (id) => id !== 'a', viewer)?.id, 'b');
});
