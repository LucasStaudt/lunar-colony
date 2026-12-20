import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterLunge, aggressionConfig as c, isAngry, newAnger, provoke, tickAnger, wantsLunge } from '../src/creatures/aggression.ts';
import { newSuitAir, tickAir } from '../src/player/suitAir.ts';

test('a pulsed Saltador gets angry; a Pedrisco never does', () => {
  const s = newAnger();
  provoke(s, 'curious');
  assert.ok(isAngry(s));
  const p = newAnger();
  provoke(p, 'timid');
  assert.ok(!isAngry(p));
  tickAnger(p, 1, 'timid', true, 2);
  assert.ok(!isAngry(p), 'night does not make the timid ones fight');
});

test('anger wears off by day, and the night makes close Saltadores territorial', () => {
  const a = newAnger();
  provoke(a, 'curious');
  tickAnger(a, c.provokedSeconds + 1, 'curious', false, 20);
  assert.ok(!isAngry(a));
  tickAnger(a, 0.1, 'curious', true, c.nightRange + 1);
  assert.ok(!isAngry(a), 'far away at night: calm');
  tickAnger(a, 0.1, 'curious', true, c.nightRange - 1);
  assert.ok(isAngry(a), 'close at night: angry');
});

test('a lunge needs range and a rest between tries', () => {
  const a = newAnger();
  provoke(a, 'curious');
  assert.ok(wantsLunge(a, 3));
  assert.ok(!wantsLunge(a, c.lungeRange + 1));
  afterLunge(a, false);
  assert.ok(!wantsLunge(a, 3), 'cooldown after a miss');
  tickAnger(a, c.cooldown, 'curious', false, 3);
  assert.ok(wantsLunge(a, 3));
});

test('after enough hits it calms down and stays calm, even at night, until you walk away', () => {
  const a = newAnger();
  provoke(a, 'curious');
  for (let i = 0; i < c.hitsToCalm; i++) afterLunge(a, true);
  assert.ok(!isAngry(a));
  tickAnger(a, 0.1, 'curious', true, 2);
  assert.ok(!isAngry(a), 'no endless chain of hits');
  tickAnger(a, 0.1, 'curious', true, c.nightRange * 2 + 1);
  tickAnger(a, 0.1, 'curious', true, 2);
  assert.ok(isAngry(a), 'a new night meeting can start again');
});

test('a hit costs air but is never lethal on its own: many hits only lead to the blackout', () => {
  const air = newSuitAir();
  const hitsToEmpty = Math.ceil(air.capacity / c.airLoss);
  assert.ok(hitsToEmpty >= 10, 'a full tank survives many hits');
  for (let i = 0; i < hitsToEmpty - 1; i++) assert.ok(!tickAir(air, c.airLoss, false, false).includes('empty'));
  assert.ok(tickAir(air, c.airLoss, false, false).includes('empty'));
});
