import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IMPACT_REACH, impactPaint, impactProfile, setImpactCraters, terrainHeight } from '../src/world/terrainHeight.ts';

test('a meteor crater digs a bowl with a lip and leaves the ground beyond it alone', () => {
  setImpactCraters([]);
  const x = 30;
  const z = -25;
  const r = 3;
  const flat = (dx: number) => terrainHeight(x + dx, z);
  const before = [0, r, r * 1.15, r * IMPACT_REACH + 0.5].map(flat);
  setImpactCraters([{ x, z, r }]);
  const after = [0, r, r * 1.15, r * IMPACT_REACH + 0.5].map(flat);
  assert.ok(after[0]! < before[0]! - 0.8, 'the middle is a hole');
  assert.ok(after[2]! > before[2]!, 'the lip is raised');
  assert.equal(after[3], before[3], 'outside the reach nothing changes');
  setImpactCraters([]);
  assert.equal(flat(0), before[0], 'removing the crater restores the ground');
});

test('the profile is continuous at the rim and the paint marks bowl and lip', () => {
  assert.ok(Math.abs(impactProfile(0.9999, 3) - impactProfile(1.0001, 3)) < 0.01);
  setImpactCraters([{ x: 0, z: 0, r: 2 }]);
  assert.ok(impactPaint(0, 0).burn > 0.9);
  assert.ok(impactPaint(2.3, 0).lip > 0.9);
  assert.deepEqual(impactPaint(10, 0), { burn: 0, lip: 0 });
  setImpactCraters([]);
});
