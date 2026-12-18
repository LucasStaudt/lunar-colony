import assert from 'node:assert/strict';
import { test } from 'node:test';
import { awakeningConfig, planWakeUp } from '../src/creatures/awakening.ts';
import { isSpeciesId, rollCreature, species } from '../src/creatures/species.ts';
import { flags } from '../src/progression/objectives.ts';
import type { SpeciesId } from '../src/creatures/species.ts';

const dice = (v: number) => () => v;
const story = (...set: string[]) => (f: string) => set.includes(f);
const metOnly = (...ids: SpeciesId[]) => (id: SpeciesId) => ids.includes(id);

test('nothing wakes up before the camp; after it, unmet Saltadores come first', () => {
  assert.equal(planWakeUp(story(), metOnly(), 0, dice(0.5)), null);
  assert.deepEqual(planWakeUp(story(flags.campFound), metOnly(), 0, dice(0.5)), { speciesId: 'saltador', count: awakeningConfig.newSpeciesGroup, isNew: true });
});

test('after the camp: Saltador groups of 2–3', () => {
  const plan = planWakeUp(story(flags.campFound), metOnly('saltador'), 0, dice(0.99));
  assert.deepEqual(plan, { speciesId: 'saltador', count: awakeningConfig.groupMax, isNew: false });
  assert.equal(planWakeUp(story(flags.campFound), metOnly('saltador'), 0, dice(0))?.count, awakeningConfig.groupMin);
});

test('reaching Chawla unlocks the Pedrisco: it comes first, as a new species', () => {
  const plan = planWakeUp(story(flags.campFound, flags.reachedChawla), metOnly('saltador'), 0, dice(0.5));
  assert.deepEqual(plan, { speciesId: 'pedrisco', count: awakeningConfig.newSpeciesGroup, isNew: true });
  // Once met, either species can come.
  const seen = new Set<SpeciesId>();
  for (const v of [0, 0.3, 0.6, 0.9]) {
    const p = planWakeUp(story(flags.campFound, flags.reachedChawla), metOnly('saltador', 'pedrisco'), 0, dice(v));
    if (p) seen.add(p.speciesId);
    assert.equal(p?.isNew, false);
  }
  assert.deepEqual([...seen].sort(), ['pedrisco', 'saltador']);
});

test('never more than the cap of wild creatures around', () => {
  const has = story(flags.campFound);
  const met = metOnly('saltador');
  assert.equal(planWakeUp(has, met, awakeningConfig.maxWild, dice(0.5)), null);
  assert.equal(planWakeUp(has, met, awakeningConfig.maxWild - 1, dice(0.99))?.count, 1);
});

test('Pedrisco: timid, shorter hops, regolith as bait; ids are validated', () => {
  const def = species.pedrisco;
  assert.equal(def.temperament, 'timid');
  assert.ok(def.hopLift < species.saltador.hopLift);
  assert.equal(def.bait.itemId, 'item-regolith');
  const c = rollCreature('pedrisco', dice(0.5), 1);
  assert.equal(c.speciesId, 'pedrisco');
  assert.ok(c.level >= def.levels[0] && c.level <= def.levels[1]);
  assert.ok(isSpeciesId('pedrisco') && isSpeciesId('saltador') && !isSpeciesId('dragon') && !isSpeciesId(3));
});
