import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings, graphicsPreset, restoreSettings, sensitivityToSlider, sliderToSensitivity } from '../src/settings/settings.ts';

test('malformed or missing settings fall back to the defaults', () => {
  assert.deepEqual(restoreSettings(null), defaultSettings);
  assert.deepEqual(restoreSettings('junk'), defaultSettings);
  const s = restoreSettings({ master: 3, sfx: -1, music: 'loud', sensitivity: 99, invertY: 'yes', graphics: 'ultra' });
  assert.equal(s.master, 1);
  assert.equal(s.sfx, 0);
  assert.equal(s.music, defaultSettings.music);
  assert.equal(s.sensitivity, 2);
  assert.equal(s.invertY, false);
  assert.equal(s.graphics, 'high');
});

test('the old audio-only volume becomes the master volume', () => {
  assert.equal(restoreSettings(null, { volume: 0.3, mode: 'sfx' }).master, 0.3);
  assert.equal(restoreSettings({ master: 0.9 }, { volume: 0.3 }).master, 0.9, 'new settings win');
});

test('the sensitivity slider puts the default in the middle and round-trips', () => {
  assert.equal(sensitivityToSlider(1), 50);
  assert.equal(sliderToSensitivity(50), 1);
  assert.equal(sliderToSensitivity(0), 0.25);
  assert.equal(sliderToSensitivity(100), 2);
  for (const v of [0.25, 0.5, 1, 1.5, 2]) assert.ok(Math.abs(sliderToSensitivity(sensitivityToSlider(v)) - v) < 0.03, String(v));
});

test('graphics presets go down in cost', () => {
  const h = graphicsPreset('high');
  const m = graphicsPreset('medium');
  const l = graphicsPreset('low');
  assert.ok(h.maxPixelRatio > m.maxPixelRatio && m.maxPixelRatio > l.maxPixelRatio);
  assert.ok(h.shadows && m.shadows && !l.shadows);
  assert.ok(h.shadowMapSize >= m.shadowMapSize);
});
