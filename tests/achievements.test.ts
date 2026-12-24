import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { buildingIds } from '../src/colony/buildingDefinitions.ts';
import { achievementFlag, achievements, claim, earned, feats, platinum, progress, recordFeat } from '../src/progression/achievements.ts';
import { flags } from '../src/progression/objectives.ts';
import { setLocale, t } from '../src/ui/strings.ts';
import { worldData } from '../src/world/worldData.ts';

const of = (id: string) => achievements.find((a) => a.id === id)!;

test('a new game has nothing, a deed is announced once and stays', () => {
  const s = new GameState();
  assert.deepEqual(claim(s), []);
  s.setFlag(flags.reachedBase);
  assert.deepEqual(claim(s).map((a) => a.id), ['reach-base']);
  assert.deepEqual(claim(s), []);
  assert.ok(earned(s, of('reach-base')));
});

test('counted deeds go up one by one and stop at the goal', () => {
  const s = new GameState();
  for (let i = 0; i < 7; i++) recordFeat(s, feats.friend, 5);
  assert.deepEqual(progress(s, of('first-friend')), { have: 1, need: 1 });
  assert.deepEqual(progress(s, of('five-friends')), { have: 5, need: 5 });
  for (let i = 0; i < 12; i++) recordFeat(s, feats.defeat, 20);
  assert.deepEqual(progress(s, of('twenty-down')), { have: 12, need: 20 });
});

test('everything can be earned, and then comes the platinum', () => {
  const s = new GameState();
  buildingIds.forEach((definitionId, i) => s.colony.add({ id: `b${i}`, definitionId, padId: worldData.buildPads[i]!.id, rotation: 0 }));
  for (const a of achievements) for (const n of a.needs) if (typeof n === 'string') s.setFlag(n);
  const all = claim(s);
  assert.equal(all.length, achievements.length + 1);
  assert.equal(all.at(-1)!.id, platinum.id);
  assert.ok(s.hasFlag(achievementFlag(platinum.id)));
});

test('ids are unique and stable, and every one has words in both languages', () => {
  assert.equal(new Set(achievements.map((a) => a.id)).size, achievements.length);
  assert.ok(achievements.every((a) => /^[a-z0-9-]+$/.test(a.id) && a.needs.length > 0));
  for (const l of ['pt-BR', 'en'] as const) {
    setLocale(l);
    for (const a of [...achievements, platinum]) assert.ok(t(a.titleKey) && t(a.detailKey) && t(a.titleKey) !== a.titleKey, a.id);
  }
  setLocale('pt-BR');
});
