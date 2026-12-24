import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capsuleCollider } from '../src/world/collision.ts';
import { newRover, roverConfig, stepRover, type RoverWorld } from '../src/vehicle/roverPhysics.ts';

const c = roverConfig;
const flat: RoverWorld = { heightAt: () => 0, obstacles: [], boundsRadius: 1000 };
const drive = (r: ReturnType<typeof newRover>, seconds: number, throttle: number, steer = 0, world = flat) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepRover(r, 1 / 60, { throttle, steer }, world);
};

test('accelerates to top speed and coasts to a stop', () => {
  const r = newRover(0, 0, 0, flat);
  drive(r, 6, 1);
  assert.ok(Math.abs(r.speed - c.maxForward) < 0.01);
  assert.ok(r.z > 20, 'moves along +Z at yaw 0');
  drive(r, 20, 0);
  assert.equal(r.speed, 0);
});

test('brakes, reverses slower, and only steers while moving', () => {
  const r = newRover(0, 0, 0, flat);
  drive(r, 1, 0, 1);
  assert.equal(r.yaw, 0, 'no turning on the spot');
  drive(r, 2, 1);
  drive(r, 1, 1, 1);
  assert.ok(r.yaw < -0.5, 'D (steer right) turns right: from the seat, right of +Z is -X');
  // Right of the heading = forward × up: moving that way means x decreases at yaw 0.
  assert.ok(r.x < 0);
  drive(r, 8, -1);
  assert.ok(r.speed < 0 && r.speed >= -c.maxReverse);
});

test('a crest launches it, for about a second', () => {
  // A ramp up to x... along z: height rises for 10 m, then drops off a ledge.
  const ramp: RoverWorld = { heightAt: (_x, z) => (z < 10 ? Math.max(0, z) * 0.3 : 0), obstacles: [], boundsRadius: 1000 };
  const r = newRover(0, -5, 0, ramp);
  let air = 0;
  let landed = 0;
  for (let t = 0; t < 8; t += 1 / 60) {
    stepRover(r, 1 / 60, { throttle: 1, steer: 0 }, ramp);
    if (!r.grounded) air += 1 / 60;
    landed = Math.max(landed, r.landed);
  }
  assert.ok(air > 0.4 && air < 1.6, `airtime ${air.toFixed(2)} s`);
  assert.ok(landed > 1, 'reports the landing');
});

test('bumps into rocks and stays in the world', () => {
  const rock = capsuleCollider('rock', { x: 0, y: 0, z: 8 }, { x: 0, y: 3, z: 8 }, 1);
  const world: RoverWorld = { heightAt: () => 0, obstacles: [rock], boundsRadius: 30 };
  const r = newRover(0, 0, 0, world);
  let bumped = false;
  for (let t = 0; t < 3; t += 1 / 60) {
    stepRover(r, 1 / 60, { throttle: 1, steer: 0 }, world);
    bumped ||= r.bumped;
  }
  assert.ok(bumped);
  assert.ok(r.z < 8 - 1 - c.radius + 0.05, 'never inside the rock');
  const far = newRover(0, 0, Math.PI / 2, world);
  drive(far, 10, 1, 0, world);
  assert.ok(Math.hypot(far.x, far.z) <= 30 - c.radius + 1e-6);
});

test('a flat-topped column (the mesa) is a wall', () => {
  const world: RoverWorld = { heightAt: () => 0, obstacles: [], columns: [{ id: 'mesa', x: 0, z: 12, radius: 3, top: 4 }], boundsRadius: 1000 };
  const r = newRover(0, 0, 0, world);
  drive(r, 5, 1, 0, world);
  assert.ok(r.z < 12 - 3, `stopped in front of it (z=${r.z.toFixed(2)})`);
  assert.ok(r.bumped || r.speed < c.maxForward);
});

test('a person standing in the way stops it (moving colliders count)', () => {
  const person = capsuleCollider('npc', { x: 0, y: 0.4, z: 10 }, { x: 0, y: 1.4, z: 10 }, 0.4);
  const world: RoverWorld = { heightAt: () => 0, obstacles: [person], boundsRadius: 1000 };
  const r = newRover(0, 0, 0, world);
  drive(r, 5, 1, 0, world);
  assert.ok(r.z < 10, 'did not drive through');
});

test('it still turns in the air, and ripples do not lift the wheels', () => {
  const cliff: RoverWorld = { heightAt: (_x, z) => (z < 40 ? 6 : 0), obstacles: [], boundsRadius: 1000 };
  const r = newRover(0, 0, 0, cliff);
  while (r.grounded) stepRover(r, 1 / 60, { throttle: 1, steer: 0 }, cliff);
  const yaw = r.yaw;
  for (let i = 0; i < 20; i++) stepRover(r, 1 / 60, { throttle: 1, steer: 1 }, cliff);
  assert.ok(yaw - r.yaw > 0.4, `turned ${(yaw - r.yaw).toFixed(2)} rad in a third of a second`);
  const ripples: RoverWorld = { heightAt: (_x, z) => 0.18 * Math.sin(z * 0.6), obstacles: [], boundsRadius: 1000 };
  const q = newRover(0, 0, 0, ripples);
  let up = 0;
  for (let i = 0; i < 600; i++) { stepRover(q, 1 / 60, { throttle: 1, steer: 0 }, ripples); if (!q.grounded) up++; }
  assert.ok(up / 600 < 0.25, `${up} of 600 steps in the air`);
});
