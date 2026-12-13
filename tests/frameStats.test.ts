import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FrameStats } from '../src/ui/frameStats.ts';

test('steady 60 fps reads as 60 fps, 16.7 ms', () => {
  const s = new FrameStats();
  for (let i = 0; i < 180; i++) s.add(1000 / 60);
  assert.ok(Math.abs(s.fps - 60) < 0.5, String(s.fps));
  assert.ok(Math.abs(s.averageMs - 16.67) < 0.1);
});

test('a hitch shows as the worst frame, and leaves the window after a second', () => {
  const s = new FrameStats();
  for (let i = 0; i < 30; i++) s.add(16);
  s.add(120);
  assert.equal(s.worstMs, 120);
  for (let i = 0; i < 70; i++) s.add(16);
  assert.equal(s.worstMs, 16);
});

test('junk frame times are ignored', () => {
  const s = new FrameStats();
  s.add(0);
  s.add(Number.NaN);
  s.add(-5);
  assert.equal(s.fps, 0);
  s.add(20);
  assert.equal(s.fps, 50);
});
