import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DynamicResolution, dynamicResolutionConfig as c } from '../src/rendering/dynamicResolution.ts';

/** Feeds `seconds` worth of frames of `ms` each; returns how many changes happened. */
function run(d: DynamicResolution, ms: number, seconds: number): number {
  let changes = 0;
  for (let t = 0; t < seconds * 1000; t += ms) if (d.update(ms)) changes++;
  return changes;
}

test('slow frames lower the resolution step by step, never below the floor', () => {
  const d = new DynamicResolution();
  run(d, 25, 2);
  assert.equal(d.scale, 0.9);
  run(d, 25, 60);
  assert.equal(d.scale, c.min);
});

test('fast frames climb back to full resolution, never above it', () => {
  const d = new DynamicResolution();
  run(d, 25, 30);
  run(d, 8, 120);
  assert.equal(d.scale, 1);
});

test('frames in the comfortable band leave it alone', () => {
  const d = new DynamicResolution();
  run(d, 25, 2);
  const before = d.scale;
  assert.equal(run(d, 16, 30), 0);
  assert.equal(d.scale, before);
});

test('changes are spaced out by the cooldown', () => {
  const d = new DynamicResolution();
  // 4 s of slow frames: one change after the first window, then a cooldown + window.
  assert.equal(run(d, 25, 3.9), 1);
});

test('pauses and hitches are ignored; reset goes back to full', () => {
  const d = new DynamicResolution();
  for (let i = 0; i < 100; i++) assert.equal(d.update(500), false);
  assert.equal(d.update(Number.NaN), false);
  run(d, 25, 10);
  assert.ok(d.scale < 1);
  d.reset();
  assert.equal(d.scale, 1);
});
