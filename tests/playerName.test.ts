import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { applySave, createSave, parseSave } from '../src/persistence/SaveSchema.ts';
import { PLAYER_NAME_MAX, sanitizePlayerName } from '../src/progression/playerName.ts';
import { setPlayerName, t } from '../src/ui/strings.ts';

const world = { player: { x: 0, y: 0, z: 0, facing: 0 }, pulsador: { charges: 2, maxCharges: 2 }, survivor: null, props: [] };

test('names are trimmed, collapsed, capped and stripped of control/markup characters', () => {
  assert.equal(sanitizePlayerName('  Ana   Lúcia  '), 'Ana Lúcia');
  assert.equal(sanitizePlayerName('<b>Zé</b>'), 'bZé/b');
  assert.equal(sanitizePlayerName('a\u0000b\nc'), 'abc');
  assert.equal(sanitizePlayerName('   '), '');
  assert.equal([...sanitizePlayerName('x'.repeat(40))].length, PLAYER_NAME_MAX);
});

test('the chosen name fills {name}; no name falls back to the default', () => {
  setPlayerName('');
  assert.match(t('journalTitle'), /Tripulante/);
  setPlayerName('Lucas');
  assert.match(t('journalTitle'), /Lucas/);
  assert.match(t('sallyLineRescue'), /^Lucas\?/);
  setPlayerName('');
});

test('the name survives a save round-trip; older saves without it still load', () => {
  const a = new GameState();
  a.playerName = 'Lucas';
  const parsed = parseSave(JSON.stringify(createSave(a, world)));
  assert.ok(parsed.ok);
  const b = new GameState();
  applySave(b, parsed.data);
  assert.equal(b.playerName, 'Lucas');

  const old = createSave(new GameState(), world) as Record<string, unknown>;
  delete old.playerName;
  const parsedOld = parseSave(JSON.stringify(old));
  assert.ok(parsedOld.ok);
  const c = new GameState();
  applySave(c, parsedOld.data);
  assert.equal(c.playerName, '');
});
