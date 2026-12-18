import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterNames, chapterSave, isChapter } from '../src/app/chapters.ts';
import { GameState } from '../src/core/GameState.ts';
import { applySave, parseSave } from '../src/persistence/SaveSchema.ts';
import { currentObjective, glyphs, scanGlyph } from '../src/progression/objectives.ts';

const expected = { oficina: 'obj-open-pass', planicies: 'obj-follow-trail', chawla: 'obj-reach-chawla', luna3: 'obj-triangulate-0', estufa: 'obj-talk-Anne', refeitorio: 'obj-build-canteen', sinais: 'glyph-arc' } as const;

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


test('the telescope sequence requires three nearby scans in order', () => {
  const state = new GameState();
  assert.equal(scanGlyph(state, 22, -18), undefined);
  applySave(state, chapterSave('sinais'));
  assert.equal(scanGlyph(state, 0, 0), undefined);
  assert.equal(scanGlyph(state, -42, 30), undefined);
  for (const g of glyphs) {
    assert.equal(currentObjective(state).id, g.id);
    assert.equal(scanGlyph(state, g.x, g.z)?.id, g.id);
    assert.equal(scanGlyph(state, g.x, g.z), undefined);
  }
  assert.equal(currentObjective(state).id, 'obj-food-soon');
});

