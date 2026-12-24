import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { achievements, earned } from '../src/progression/achievements.ts';
import { archiveTarget, core, rain, rainClean, tree } from '../src/progression/archive.ts';
import { chapterSave } from '../src/app/chapters.ts';
import { angle, heading, Rain, rainConfig, waves } from '../src/progression/rain.ts';

/** Turns the sight at `speed` rad/s towards the rock closest to landing and keeps the trigger down. */
function play(speed: number, error: number, limit = 400, retries = 0): { rain: Rain; seconds: number; lost: number } {
  const r = new Rain(), dt = 1 / 60;
  let yaw = 0, pitch = 0.1, wait = 0, time = 0, lost = 0, n = 0;
  while (r.act !== 'won' && time < limit) {
    r.update(dt);
    time += dt;
    wait -= dt;
    if (r.lost) {
      if (lost++ >= retries) break;
      r.retry();
    }
    const urgent = r.rocks.filter((q) => q.kind !== 'giant').sort((a, b) => (1 - a.t) * a.seconds - (1 - b.t) * b.seconds)[0];
    const to = urgent && ((1 - urgent.t) * urgent.seconds < 6.5 || !r.vein) ? urgent : (r.vein ?? urgent);
    if (!to) continue;
    const y = Math.atan2(to.x, -to.z), p = Math.atan2(to.y, Math.hypot(to.x, to.z)), gap = Math.hypot(y - yaw, p - pitch), k = Math.min(1, (speed * dt) / Math.max(1e-6, gap));
    yaw += (y - yaw) * k;
    pitch += (p - pitch) * k;
    if (wait > 0) continue;
    wait = rainConfig.shotEvery;
    n++;
    r.shoot(heading(yaw + Math.sin(n * 2.4) * error, pitch + Math.cos(n * 3.1) * error));
    r.flush();
  }
  return { rain: r, seconds: time, lost };
}

test('someone who aims well saves Collins without a scratch', () => {
  const { rain: r, seconds } = play(2.2, 0.004);
  assert.equal(r.act, 'won');
  assert.equal(r.leaks, 0);
  assert.ok(seconds > 50 && seconds < 130, `${seconds.toFixed(0)} s`);
});

test('a slow, shaky hand still gets there', () => {
  const { rain: r, lost } = play(0.75, 0.022, 600, 4);
  assert.equal(r.act, 'won');
  assert.ok(lost <= 2, `lost ${lost} times`);
});

test('nobody shooting: three rocks end the wave, and trying again starts the same wave whole', () => {
  const r = new Rain(1);
  for (let i = 0; i < 60 * 60 && !r.lost; i++) r.update(1 / 60);
  assert.ok(r.lost);
  assert.equal(r.leaks, 3);
  r.retry();
  assert.deepEqual([r.act, r.wave, r.shields, r.rocks.length], ['fight', 1, 3, 0]);
});

test('the giant alone would reach Collins', () => {
  const r = new Rain(2);
  for (let i = 0; i < 60 * 90 && !r.lost; i++) {
    r.update(1 / 60);
    for (const q of r.rocks) if (q.kind !== 'giant') r.shoot(heading(Math.atan2(q.x, -q.z), Math.atan2(q.y, Math.hypot(q.x, q.z))));
  }
  assert.ok(r.lost);
});

test('an amber stone takes its neighbours, a big one splits in three', () => {
  const r = new Rain(1);
  const at = (q: { x: number; y: number; z: number }) => heading(Math.atan2(q.x, -q.z), Math.atan2(q.y, Math.hypot(q.x, q.z)));
  while (r.clock < 1) r.update(1 / 60);
  const big = r.rocks[0]!;
  for (let i = 0; i < 3; i++) r.shoot(at(big));
  assert.equal(r.rocks.filter((q) => q.kind === 'shard').length, 3);
  while (r.clock < 9) r.update(1 / 60);
  const amber = r.rocks.find((q) => q.kind === 'amber')!, before = r.rocks.length;
  r.shoot(at(amber));
  assert.ok(before - r.rocks.length >= 4, 'the three small ones around it went too');
});

test('every rock appears where the sight can reach', () => {
  for (const [, kind, x, y] of waves.flat()) {
    const yaw = Math.atan2(x, 140), pitch = Math.atan2(y, Math.hypot(x, 140));
    assert.ok(Math.abs(yaw) < rainConfig.aim.yaw && pitch < rainConfig.aim.up, `${kind} ${x},${y}`);
  }
  const c = rainConfig.collins;
  assert.ok(angle(heading(0, rainConfig.aim.down), c) < 0.05, 'down to Collins itself');
});

test('it comes between the Heart and the tree, at home, and old saves are not sent back', () => {
  const s = new GameState();
  for (const f of chapterSave('pedras').flags) s.setFlag(f);
  assert.ok(s.hasFlag(core.id));
  assert.equal(archiveTarget(s)!.id, rain.id);
  assert.ok(Math.hypot(rain.x, rain.z) < 40);
  s.setFlag(rain.id);
  assert.equal(archiveTarget(s)!.id, tree.id);
  const old = new GameState();
  for (const f of chapterSave('horizonte').flags) if (f !== rain.id) old.setFlag(f);
  assert.notEqual(archiveTarget(old)?.id, rain.id);
});

test('its two achievements', () => {
  const s = new GameState(), get = (id: string) => achievements.find((a) => a.id === id)!;
  s.setFlag(rain.id);
  assert.ok(earned(s, get('last-rain')) && !earned(s, get('rain-clean')));
  s.setFlag(rainClean);
  assert.ok(earned(s, get('rain-clean')));
});
