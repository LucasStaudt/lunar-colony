import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LookFilter } from '../src/input/lookFilter.ts';

test('normal and fast real movement passes', () => {
  const f = new LookFilter();
  for (const dx of [2, 5, 12, 30, 55, 80, 120, 160, 140, 90]) assert.ok(f.accept(dx, 1), `dx ${dx}`);
});

test('a lone huge jump in the middle of small moves is dropped', () => {
  const f = new LookFilter();
  for (let i = 0; i < 10; i++) f.accept(8, 0);
  assert.equal(f.accept(-520, 3), false);
  assert.equal(f.accept(-180, 0), false, 'far bigger than the recent moves');
  assert.ok(f.accept(9, 0), 'normal moves keep working after the spike');
});

test('anything beyond the hard limit is never accepted', () => {
  const f = new LookFilter();
  for (let i = 0; i < 20; i++) f.accept(300, 0);
  assert.equal(f.accept(900, 0), false);
});
