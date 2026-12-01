import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterNames, chapterSave, isChapter } from '../src/app/chapters.ts';
import { GameState } from '../src/core/GameState.ts';
import { applySave, parseSave } from '../src/persistence/SaveSchema.ts';
import { currentObjective } from '../src/progression/objectives.ts';

const expected = { oficina: 'obj-open-pass', planicies: 'obj-follow-trail', chawla: 'obj-reach-chawla', luna3: 'obj-triangulate-0', estufa: 'obj-talk-mae', refeitorio: 'obj-build-canteen' } as const;

test('every chapter is a valid save that lands on the right objective', () => {
  for (const name of chapterNames) {
    const parsed = parseSave(JSON.stringify(chapterSave(name, 'Lucas')));
    assert.ok(parsed.ok, name);
    const state = new GameState();
    applySave(state, parsed.data);
    assert.equal(currentObjective(state).id, expected[name], name);
    assert.equal(state.playerName, 'Lucas');
    assert.equal(parsed.data.world.pulsador.maxCharges, 2);
  }
});

test('only known chapter names are accepted', () => {
  assert.equal(isChapter('chawla'), true);
  assert.equal(isChapter('saltador'), false);
  assert.equal(isChapter(null), false);
});
