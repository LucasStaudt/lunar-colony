import assert from 'node:assert/strict';
import { test } from 'node:test';
import { farmConfig as f, harvest, newFarm, plant, progress, restoreFarm, tickFarm } from '../src/colony/farm.ts';

test('a seed grows into a harvest, and the bed is free again', () => {
  const [bed] = newFarm();
  assert.ok(bed);
  assert.equal(plant(bed, false), true);
  assert.equal(plant(bed, false), false); // already growing
  tickFarm([bed], f.growSeconds / 2);
  assert.ok(Math.abs(progress(bed) - 0.5) < 1e-9);
  assert.equal(harvest(bed), 0); // not ready
  assert.equal(tickFarm([bed], f.growSeconds), 1);
  assert.equal(bed.state, 'ready');
  assert.equal(harvest(bed), f.yield);
  assert.equal(bed.state, 'empty');
});

test('every bed takes the same time; alien gel gives a bigger harvest', () => {
  const [a, b] = newFarm();
  assert.ok(a && b);
  plant(a, true);
  plant(b, false);
  assert.equal(a.total, b.total);
  tickFarm([a, b], f.growSeconds);
  assert.equal(a.state, 'ready');
  assert.equal(b.state, 'ready');
  assert.equal(harvest(a), f.yield + f.fertilisedBonus);
  assert.equal(harvest(b), f.yield);
});

test('saved beds come back; junk becomes empty beds', () => {
  const beds = newFarm();
  plant(beds[0]!, false);
  tickFarm(beds, 10);
  plant(beds[2]!, true);
  const back = restoreFarm(JSON.parse(JSON.stringify(beds)));
  assert.deepEqual(back, beds);
  assert.deepEqual(restoreFarm('nope'), newFarm());
  const odd = restoreFarm([{ state: 'growing', remaining: -5, total: 99999 }, { state: 'banana' }]);
  assert.equal(odd[0]!.state, 'ready');
  assert.equal(odd[1]!.state, 'empty');
  assert.equal(odd.length, f.beds);
});

test('timer text counts down in m:ss and never shows 0:00 while growing', async () => {
  const { timeLeftText } = await import('../src/colony/farm.ts');
  assert.equal(timeLeftText({ state: 'growing', remaining: 60, total: 60, fertilised: false }), '1:00');
  assert.equal(timeLeftText({ state: 'growing', remaining: 42.3, total: 60, fertilised: false }), '0:43');
  assert.equal(timeLeftText({ state: 'growing', remaining: 0.2, total: 60, fertilised: false }), '0:01');
});
