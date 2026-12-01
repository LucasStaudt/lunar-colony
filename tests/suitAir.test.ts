import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airFraction, airLevel, blackoutLoss, newSuitAir, refill, restoreAir, suitAirConfig, tickAir } from '../src/player/suitAir.ts';

const c = suitAirConfig;

test('a full tank lasts `capacity` seconds of walking, less when running', () => {
  const walk = newSuitAir();
  for (let t = 0; t < c.capacity - 1; t++) tickAir(walk, 1, false, false);
  assert.ok(walk.air > 0 && walk.air <= 1.0001);
  const run = newSuitAir();
  for (let t = 0; t < c.capacity / c.runDrain; t++) tickAir(run, 1, false, true);
  assert.equal(run.air, 0);
});

test('warnings fire once each, then empty', () => {
  const s = newSuitAir();
  const seen: string[] = [];
  for (let t = 0; t < c.capacity + 5; t++) seen.push(...tickAir(s, 1, false, false));
  assert.deepEqual(seen, ['low', 'critical', 'empty']);
  assert.equal(airLevel(s), 'critical');
});

test('safe places refill fast and re-arm the warnings', () => {
  const s = newSuitAir();
  for (let t = 0; t < c.capacity * 0.95; t++) tickAir(s, 1, false, false);
  assert.ok(s.warnedLow && s.warnedCritical);
  const events: string[] = [];
  for (let t = 0; t < 10; t++) events.push(...tickAir(s, 1, true, false));
  assert.equal(airFraction(s), 1);
  assert.deepEqual(events, ['refilled']);
  assert.ok(!s.warnedLow && !s.warnedCritical);
});

test('blackout costs half of a stack, rounded down; restore is defensive', () => {
  assert.equal(blackoutLoss(7), 3);
  assert.equal(blackoutLoss(1), 0);
  assert.equal(restoreAir(null).air, c.capacity);
  assert.equal(restoreAir({ air: 'x' }).air, c.capacity);
  assert.equal(restoreAir({ air: -5 }).air, 1, 'never load into an instant blackout');
  assert.equal(restoreAir({ air: 120 }).air, 120);
  const s = restoreAir({ air: 3 });
  refill(s);
  assert.equal(s.air, c.capacity);
});

test('a bigger tank (Sally, iron) lasts longer', async () => {
  const { setCapacity } = await import('../src/player/suitAir.ts');
  const s = newSuitAir();
  setCapacity(s, c.upgradedCapacity);
  refill(s);
  for (let t = 0; t < c.capacity + 10; t++) tickAir(s, 1, false, false);
  assert.ok(s.air > 0, 'still breathing after the old tank would be empty');
  assert.equal(restoreAir({ air: 400 }, c.upgradedCapacity).air, 400);
  assert.equal(restoreAir({ air: 400 }).air, c.capacity, 'never above the tank you have');
});
