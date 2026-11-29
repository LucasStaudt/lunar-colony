import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type MoveIntent, PlayerController } from '../src/player/PlayerController.ts';
import { playerConfig } from '../src/player/PlayerConfig.ts';

const dt = 1 / 60;
// Downhill towards +Z at ~22°, flattening out after z = 40.
const slope = (_x: number, z: number): number => (z < 40 ? -0.4 * z : -16);
const flat = (): number => 0;

function make(heightAt: (x: number, z: number) => number): PlayerController {
  return new PlayerController({ ...playerConfig, spawn: { x: 0, z: 0, facing: 0 } }, { heightAt, obstacles: [], boundsRadius: 500 });
}
const intent = (o: Partial<MoveIntent>): MoveIntent => ({ moveX: 0, moveZ: 1, run: true, jumpPressed: false, jumpHeld: false, ...o });
const hspeed = (p: PlayerController): number => Math.hypot(p.velocity.x, p.velocity.z);

test('running downhill without sliding stays at run speed', () => {
  const p = make(slope);
  for (let i = 0; i < 120; i++) p.fixedUpdate(dt, intent({}));
  assert.ok(hspeed(p) <= playerConfig.runSpeed + 0.01);
  assert.equal(p.sliding, false);
});

test('holding slide on a slope builds speed beyond running', () => {
  const p = make(slope);
  for (let i = 0; i < 30; i++) p.fixedUpdate(dt, intent({}));
  let max = 0;
  for (let i = 0; i < 150; i++) {
    p.fixedUpdate(dt, intent({ slide: true }));
    max = Math.max(max, hspeed(p));
  }
  assert.ok(max > playerConfig.runSpeed + 2, `max ${max.toFixed(2)}`);
  assert.ok(max <= playerConfig.slideMaxSpeed + 1e-6);
});

test('slide does not start on flat ground', () => {
  const p = make(flat);
  for (let i = 0; i < 90; i++) p.fixedUpdate(dt, intent({ slide: true }));
  assert.equal(p.sliding, false);
});

test('a slide ends by itself on flat ground', () => {
  const p = make(slope);
  for (let i = 0; i < 30; i++) p.fixedUpdate(dt, intent({}));
  let slid = false;
  for (let i = 0; i < 60 * 12; i++) {
    p.fixedUpdate(dt, intent({ moveZ: 0, slide: true }));
    slid ||= p.sliding;
  }
  assert.ok(slid, 'it did slide');
  assert.ok(p.position.z > 40, 'reached the flat part');
  assert.equal(p.sliding, false);
});

test('jumping out of a slide keeps the speed (long jump)', () => {
  const p = make(slope);
  for (let i = 0; i < 30; i++) p.fixedUpdate(dt, intent({}));
  for (let i = 0; i < 120; i++) p.fixedUpdate(dt, intent({ slide: true }));
  const before = hspeed(p);
  p.fixedUpdate(dt, intent({ slide: true, jumpPressed: true, jumpHeld: true }));
  for (let i = 0; i < 40; i++) p.fixedUpdate(dt, intent({ jumpHeld: true }));
  assert.equal(p.grounded, false);
  assert.ok(hspeed(p) > before - 0.3, `${hspeed(p).toFixed(2)} vs ${before.toFixed(2)}`);
  assert.ok(hspeed(p) > playerConfig.runSpeed + 1);
});
