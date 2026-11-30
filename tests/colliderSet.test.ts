import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InteractionRouter } from '../src/interaction/InteractionSystem.ts';
import { ColliderSet } from '../src/world/ColliderSet.ts';
import { capsuleCollider } from '../src/world/collision.ts';

const rock = (id: string) => capsuleCollider(id, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1);

test('ColliderSet shares solids with every list and tells listeners', () => {
  const set = new ColliderSet([rock('a')], [rock('prop')], [rock('mesa')], []);
  assert.deepEqual(set.player.map((c) => c.id), ['a', 'prop']);
  assert.deepEqual(set.camera.map((c) => c.id), ['a', 'prop', 'mesa']);
  const heard: string[] = [];
  set.onSolidAdded((list) => heard.push(...list.map((c) => c.id)));
  const tower = rock('tower');
  set.addSolid([tower]);
  for (const list of [set.statics, set.player, set.camera]) assert.ok(list.includes(tower), 'same object in every list');
  assert.deepEqual(heard, ['tower']);
  set.addMoving(rock('npc'));
  assert.ok(set.player.some((c) => c.id === 'npc'));
  assert.ok(!set.statics.some((c) => c.id === 'npc'), 'moving colliders stay out of the static list');
});

test('ColliderSet.replace swaps colliders by id prefix', () => {
  const set = new ColliderSet([rock('base-panel-1-a'), rock('base-panel-1-b'), rock('other')], [], [], []);
  set.replace('base-panel-1-', [rock('base-panel-1-up')]);
  for (const list of [set.statics, set.player, set.camera]) assert.deepEqual(list.map((c) => c.id).sort(), ['base-panel-1-up', 'other']);
});

test('InteractionRouter asks the owner of each id', () => {
  const used: string[] = [];
  const router = new InteractionRouter();
  router.add(
    { isAvailable: (id) => (id === 'a' ? false : undefined), use: (id) => id === 'a' && (used.push('a'), true) },
    { isAvailable: (id) => (id === 'b' ? true : undefined), use: (id) => id === 'b' && (used.push('b'), true), promptFor: (id) => (id === 'b' ? 'promptBuild' : undefined) },
  );
  assert.equal(router.isAvailable('a'), false);
  assert.equal(router.isAvailable('b'), true);
  assert.equal(router.isAvailable('nobody'), false);
  assert.equal(router.use('b'), true);
  assert.equal(router.use('nobody'), false);
  assert.deepEqual(used, ['b']);
  assert.equal(router.promptFor('b', 'promptSleep'), 'promptBuild');
  assert.equal(router.promptFor('a', 'promptSleep'), 'promptSleep');
});
