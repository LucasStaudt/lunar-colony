import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceLabel, placeWaypoint } from '../src/ui/waypoint.ts';

const W = 1280;
const H = 720;
const M = 48;

test('a target in view sits right over it', () => {
  const p = placeWaypoint(0, 0, false, W, H, M);
  assert.deepEqual([p.x, p.y, p.onScreen], [640, 360, true]);
});

test('a target off to the right is pinned to the right edge, arrow pointing right', () => {
  const p = placeWaypoint(3, 0, false, W, H, M);
  assert.equal(p.onScreen, false);
  assert.equal(p.x, W - M);
  assert.equal(p.y, H / 2);
  assert.ok(Math.abs(p.angle) < 1e-9);
});

test('a target behind the camera is never "on screen" and points to the bottom (turn around)', () => {
  const p = placeWaypoint(0.1, 0.2, true, W, H, M);
  assert.equal(p.onScreen, false);
  assert.ok(p.y > H / 2, 'lower half');
  assert.ok(p.x >= M && p.x <= W - M && p.y >= M && p.y <= H - M, 'inside the margins');
});

test('pins stay inside the margins in every direction', () => {
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    const p = placeWaypoint(Math.cos(a) * 5, Math.sin(a) * 5, false, W, H, M);
    assert.ok(p.x >= M - 1e-6 && p.x <= W - M + 1e-6 && p.y >= M - 1e-6 && p.y <= H - M + 1e-6);
  }
});

test('distance labels round so they do not flicker', () => {
  assert.equal(distanceLabel(7.4), '7 m');
  assert.equal(distanceLabel(123), '120 m');
  assert.equal(distanceLabel(1530), '1.5 km');
});
