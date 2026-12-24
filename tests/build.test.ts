import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, type BuildRequest, checkBuild } from '../src/colony/buildCommands.ts';
import { openPad } from '../src/colony/openPad.ts';
import { GameState } from '../src/core/GameState.ts';
import { currentObjective, flags } from '../src/progression/objectives.ts';

const request = (overrides: Partial<BuildRequest> = {}): BuildRequest => ({
  definitionId: 'building-relay-tower',
  padId: 'pad-relay-01',
  rotation: 0,
  playerDistance: 2.5,
  ...overrides,
});

test('cannot build without resources, and nothing is consumed', () => {
  const state = new GameState();
  state.inventory.add('item-scrap', 6);
  state.inventory.add('item-regolith', 2);
  const result = build(state, request());
  assert.ok('failed' in result);
  assert.deepEqual(result.failed, {
    ok: false,
    reason: 'missing-resources',
    missing: [{ itemId: 'item-regolith', need: 3, have: 2 }],
  });
  // Atomic: the scrap that WAS available is untouched.
  assert.equal(state.inventory.count('item-scrap'), 6);
  assert.equal(state.inventory.count('item-regolith'), 2);
  assert.equal(state.colony.all().length, 0);
});

test('building consumes the exact cost and records the module', () => {
  const state = new GameState();
  state.inventory.add('item-scrap', 9);
  state.inventory.add('item-regolith', 6);
  const result = build(state, request({ rotation: 2 }));
  assert.ok('placed' in result);
  assert.deepEqual(result.placed, { id: 'building-pad-relay-01', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 2 });
  assert.equal(state.inventory.count('item-scrap'), 5);
  assert.equal(state.inventory.count('item-regolith'), 3);
  assert.ok(state.colony.has('building-relay-tower'));
});

test('a pad holds only one building', () => {
  const state = new GameState();
  state.inventory.add('item-scrap', 20);
  state.inventory.add('item-regolith', 20);
  assert.ok('placed' in build(state, request()));
  assert.deepEqual(checkBuild(state, request()), { ok: false, reason: 'pad-occupied' });
  assert.equal(state.inventory.count('item-scrap'), 16);
});

test('player standing on the footprint blocks placement', () => {
  const state = new GameState();
  state.inventory.add('item-scrap', 6);
  state.inventory.add('item-regolith', 6);
  assert.deepEqual(checkBuild(state, request({ playerDistance: 0.5 })), { ok: false, reason: 'player-in-the-way' });
});

test('objective chain follows the first session', () => {
  const state = new GameState();
  assert.equal(currentObjective(state).id, 'obj-reach-base');
  state.setFlag('flag-reached-base');
  assert.equal(currentObjective(state).id, 'obj-reach-wreck');
  state.setFlag(flags.reachedWreck);
  const gather = currentObjective(state);
  assert.equal(gather.id, 'obj-gather');
  assert.deepEqual(gather.checklist, [
    { itemId: 'item-scrap', have: 0, need: 4 },
    { itemId: 'item-regolith', have: 0, need: 3 },
  ]);
  assert.equal(gather.target, 'resources');
  state.inventory.add('item-scrap', 8);
  state.inventory.add('item-regolith', 6);
  assert.equal(currentObjective(state).id, 'obj-build-relay');
  build(state, request());
  assert.equal(currentObjective(state).id, 'obj-wait-signal');
  assert.equal(state.setFlag(flags.signalReceived), true);
  assert.equal(state.setFlag(flags.signalReceived), false); // one-shot
  assert.equal(currentObjective(state).id, 'obj-investigate-signal');
});

test('one empty slab at a time: none before the wreck, then the next building\'s own', () => {
  const s = new GameState();
  assert.equal(openPad(s), undefined);
  s.setFlag(flags.reachedWreck);
  assert.equal(openPad(s)?.id, 'pad-relay-01');
  s.colony.add({ id: 'a', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 0 });
  assert.equal(openPad(s), undefined);
  s.setFlag(flags.workshopUnlocked);
  assert.equal(openPad(s)?.id, 'pad-relay-02');
  // An old save that used that slab for the tower still gets a free one.
  const old = new GameState();
  old.colony.add({ id: 'a', definitionId: 'building-relay-tower', padId: 'pad-relay-02', rotation: 0 });
  old.setFlag(flags.workshopUnlocked);
  assert.equal(openPad(old)?.id, 'pad-relay-01');
});
