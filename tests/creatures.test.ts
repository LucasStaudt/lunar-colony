import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encounterConfig as e, newEncounterState, tickEncounters } from '../src/creatures/encounters.ts';
import { applyHit, combatConfig, dropAmount, maxHpFor, recover, rollCreature, species } from '../src/creatures/species.ts';
import { createRandom } from '../src/utils/math.ts';

test('hit points are fixed per species (no levels since 18/12); rares are tougher and rare', () => {
  const random = createRandom(7);
  let rares = 0;
  for (let i = 0; i < 4000; i++) {
    const c = rollCreature('saltador', random);
    assert.equal(c.maxHp, maxHpFor(species.saltador, c.rare));
    assert.equal(c.maxHp, c.rare ? 60 : 40);
    if (c.rare) rares++;
  }
  const rate = rares / 4000;
  assert.ok(rate > 0.05 && rate < 0.11, `rare rate ${rate}`);
  assert.equal(rollCreature('pedrisco', () => 0.99).maxHp, 30);
  assert.ok(maxHpFor(species.saltador, true) > maxHpFor(species.saltador, false));
});

test('hits hurt, then stun (never kill outright), then a stunned hit defeats', () => {
  const c = { speciesId: 'saltador' as const, level: 1, rare: false, maxHp: 40, hp: 40, stunned: false };
  assert.equal(applyHit(c), 'hurt'); // 18 left, stun line is 12
  assert.equal(applyHit(c), 'stunned'); // would be 0: stunned at 1 HP instead
  assert.equal(c.hp, 1);
  assert.equal(applyHit(c), 'defeated');
});

test('a level-3 saltador: hurt, hurt, stunned, then defeated', () => {
  const hp = maxHpFor(species.saltador, 3, false); // 60
  const c = { speciesId: 'saltador' as const, level: 3, rare: false, maxHp: hp, hp, stunned: false };
  assert.equal(applyHit(c), 'hurt'); // 38
  assert.equal(applyHit(c), 'stunned'); // 16 ≤ 18
  assert.ok(c.hp >= 1);
  assert.equal(applyHit(c), 'defeated');
  assert.equal(c.hp, 0);
});

test('a big hit stuns instead of killing, and the stun wears off with HP back', () => {
  const c = { speciesId: 'saltador' as const, level: 1, rare: false, maxHp: 40, hp: 40, stunned: false };
  assert.equal(applyHit(c, 500), 'stunned');
  assert.equal(c.hp, 1);
  recover(c);
  assert.equal(c.stunned, false);
  assert.equal(c.hp, Math.round(40 * combatConfig.recoverFraction));
});

test('drops: 1–2 gel, rares give more', () => {
  const random = createRandom(3);
  for (let i = 0; i < 200; i++) {
    const n = dropAmount({ speciesId: 'saltador', level: 1, rare: false, maxHp: 40, hp: 0, stunned: false }, random);
    assert.ok(n >= 1 && n <= 2);
    const r = dropAmount({ speciesId: 'saltador', level: 1, rare: true, maxHp: 40, hp: 0, stunned: false }, random);
    assert.ok(r >= 3 && r <= 4);
  }
});

test('nothing spawns in the crater or with the pass closed', () => {
  const s = newEncounterState();
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    assert.equal(tickEncounters(s, 1, 40, 0, false, true, random), null);
    assert.equal(tickEncounters(s, 1, 120, 0, false, false, random), null);
  }
});

test('first sighting is guaranteed once, far enough out, and only when the story allows', () => {
  const s = newEncounterState();
  const random = createRandom(1);
  for (let i = 0; i < 100; i++) assert.equal(tickEncounters(s, 1, e.firstSightingAt + 5, 0, false, true, random, false), null);
  assert.equal(tickEncounters(s, 1, e.plainsFrom + 2, 0, false, true, random), null);
  assert.deepEqual(tickEncounters(s, 1, e.firstSightingAt + 1, 0, false, true, random), { count: 2, first: true });
  assert.equal(s.firstDone, true);
});

test('encounters are rare: about one group every ~5 minutes on the plains, capped', () => {
  const s = newEncounterState();
  s.firstDone = true;
  const random = createRandom(11);
  let groups = 0;
  const minutes = 600;
  for (let t = 0; t < minutes * 60; t++) {
    const order = tickEncounters(s, 1, 120, 0, false, true, random);
    if (order) {
      groups++;
      assert.ok(order.count >= 1 && order.count <= e.groupMax);
    }
  }
  const perGroup = minutes / groups;
  assert.ok(perGroup > 4 && perGroup < 6, `one group every ${perGroup.toFixed(2)} min`);
  // Full house: no more spawns.
  s.timer = 0;
  for (let i = 0; i < 200; i++) assert.equal(tickEncounters(s, e.rollEvery, 120, e.maxWild, true, true, random), null);
});
