import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickLocale } from '../src/ui/strings.ts';

test('the browser language decides until the player chooses one', () => {
  assert.equal(pickLocale(null, 'pt-BR'), 'pt-BR');
  assert.equal(pickLocale(null, 'pt-PT'), 'pt-BR');
  assert.equal(pickLocale(null, 'en-US'), 'en');
  assert.equal(pickLocale(null, 'ja'), 'en');
  assert.equal(pickLocale(null, undefined), 'pt-BR');
});

test('the choice on the start card wins, and a broken value is ignored', () => {
  assert.equal(pickLocale('en', 'pt-BR'), 'en');
  assert.equal(pickLocale('pt-BR', 'en-US'), 'pt-BR');
  assert.equal(pickLocale('xx', 'en-US'), 'en');
});
