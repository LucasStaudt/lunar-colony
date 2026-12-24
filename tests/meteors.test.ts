import assert from 'node:assert/strict';
import { test } from 'node:test';
import { farStreak, type MeteorEvent, meteorConfig, newMeteorState, planShower, removeFragment, restoreMeteors, type ShowerArea, skipMeteors, tickMeteors } from '../src/world/meteors.ts';

const c = meteorConfig;
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const open: ShowerArea = { baseX: 0, baseZ: 0, boundsRadius: 1000, isFree: () => true };

function run(s = newMeteorState(), seconds = c.firstDelay + c.duration + 10, px = 100, pz = 0, area = open) {
  const random = seeded(3);
  const events: MeteorEvent[] = [];
  for (let t = 0; t < seconds; t += 0.1) events.push(...tickMeteors(s, 0.1, true, px, pz, area, random));
  return { s, events };
}

test('nothing happens before the clock starts', () => {
  const s = newMeteorState();
  for (let t = 0; t < 1000; t++) assert.deepEqual(tickMeteors(s, 1, false, 0, 0, open, Math.random), []);
  assert.equal(s.untilNext, c.firstDelay);
});

test('a shower goes: warning, start, a marker before every impact, end', () => {
  const { s, events } = run();
  const types = events.map((e) => e.type);
  assert.equal(types[0], 'warning');
  assert.equal(types[1], 'start');
  assert.equal(types.at(-1), 'end');
  const impacts = events.filter((e) => e.type === 'impact');
  assert.ok(impacts.length >= c.impacts[0] && impacts.length <= c.impacts[1]);
  assert.equal(events.filter((e) => e.type === 'marker').length, impacts.length);
  // every impact's marker comes first
  for (const e of impacts) {
    if (e.type !== 'impact') continue;
    const mi = events.findIndex((m) => m.type === 'marker' && m.impact === e.impact);
    assert.ok(mi >= 0 && mi < events.indexOf(e));
  }
  assert.equal(s.fragments.length, impacts.length);
  assert.ok(s.untilNext >= c.gap[0] && s.untilNext <= c.gap[1]);
});

test('impacts stay away from the base, inside the world, on free ground', () => {
  const area: ShowerArea = { baseX: 0, baseZ: 0, boundsRadius: 40, isFree: (x) => x > -10 };
  const impacts = planShower(5, 0, area, seeded(9));
  assert.ok(impacts.length > 0);
  for (const i of impacts) {
    assert.ok(Math.hypot(i.x, i.z) >= c.baseClear);
    assert.ok(Math.hypot(i.x, i.z) <= area.boundsRadius - 3);
    assert.ok(i.x > -10);
  }
});

test('fragments are capped and can be picked up', () => {
  const s = newMeteorState();
  s.untilNext = 0;
  for (let k = 0; k < 4; k++) skipMeteors(s, c.gap[1] + 1, open, seeded(k + 1));
  assert.equal(s.fragments.length, c.fragmentsMax);
  const first = s.fragments[0]!;
  assert.equal(removeFragment(s, first.id)?.id, first.id);
  assert.equal(removeFragment(s, first.id), undefined);
});

test('sleeping through a shower still leaves fragments; restore is defensive', () => {
  const s = newMeteorState();
  assert.equal(skipMeteors(s, 10, open, seeded(2)), 0);
  assert.ok(skipMeteors(s, c.firstDelay, open, seeded(2)) > 0);
  assert.ok(s.fragments.length > 0);
  assert.deepEqual(restoreMeteors(null), newMeteorState());
  const back = restoreMeteors({ untilNext: -50, fragments: [{ x: 1, z: 2, iron: 99, scrap: 1 }, { x: 'no' }, null] });
  assert.equal(back.fragments.length, 1);
  assert.equal(back.fragments[0]!.iron, 5);
  assert.ok(back.untilNext > c.warning, 'never loads straight into a shower');
});

test('the first shower answers the radio line at once, in front of the player', () => {
  const view = { x: 0, z: 1 };
  for (let seed = 1; seed <= 40; seed++) {
    const s = newMeteorState();
    s.first = true;
    const random = seeded(seed), area = { ...open, forward: () => view };
    let clock = 0, warned = -1, hit = -1, where = { x: 0, z: 0 };
    while (hit < 0 && clock < 300) {
      clock += 1 / 60;
      for (const e of tickMeteors(s, 1 / 60, true, 100, 0, area, random)) {
        if (e.type === 'warning') warned = clock;
        if (e.type === 'impact' && hit < 0) { hit = clock; where = e.impact; }
      }
    }
    assert.ok(hit - warned < c.firstWarning + c.markerLead + 0.1, `seed ${seed}: ${hit - warned}`);
    assert.ok(Math.abs(Math.atan2(where.x - 100, where.z)) < 0.9, `seed ${seed} off view`);
  }
});
test('later showers still leave time to prepare', () => {
  assert.ok(c.warning > c.firstWarning * 2);
});

test('distant streaks always reach the ground: nothing bursts in an airless sky', () => {
  const random = seeded(9), ground = (x: number, z: number) => 3 * Math.sin(x * 0.02) + 2 * Math.cos(z * 0.03);
  for (let i = 0; i < 60; i++) {
    const p = farStreak({ x: 10, y: 4, z: -8 }, { x: Math.sin(i), z: Math.cos(i) }, i, { x: 0.6, z: -0.8 }, ground, random);
    assert.equal(p.to[1], ground(p.to[0], p.to[2]));
    assert.ok(p.from[1] > p.to[1] + 60);
  }
});
