import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoundPulse } from '../src/audio/SoundPulse.ts';
import { PlayerController } from '../src/player/PlayerController.ts';
import { playerConfig } from '../src/player/PlayerConfig.ts';
import { Unstick } from '../src/player/Unstick.ts';
import { type CapsuleCollider, capsuleCollider } from '../src/world/collision.ts';

const dt = 1 / 60;
function world() {
  const solids: CapsuleCollider[] = [], p = new PlayerController({ ...playerConfig, spawn: { x: 0, z: 0, facing: 0 } }, { heightAt: () => 0, obstacles: solids, boundsRadius: 100 });
  const un = new Unstick(solids, () => 0, playerConfig.radius, playerConfig.height);
  const go = (a: number | null, seconds: number, jump = false): number => {
    let freed = 0;
    const intent = { moveX: a === null ? 0 : Math.sin(a), moveZ: a === null ? 0 : Math.cos(a), run: false, jumpPressed: jump, jumpHeld: jump };
    for (let i = 0; i < seconds * 60; i++) {
      p.fixedUpdate(dt, intent);
      if (un.after(p, intent, dt)) freed++;
    }
    return freed;
  };
  return { solids, p, un, go };
}
const post = (id: string, x: number, z: number, r = 0.6): CapsuleCollider => capsuleCollider(id, { x, y: -1, z }, { x, y: 4, z }, r);

test('a ring of solids closing on the player does not keep them', () => {
  const { solids, p, un, go } = world();
  go(0, 1);
  go(null, 0.6);
  const { x, z } = p.position;
  for (let i = 0; i < 8; i++) solids.push(post(`leg-${i}`, x + Math.sin((i * Math.PI) / 4) * 1.15, z + Math.cos((i * Math.PI) / 4) * 1.15));
  let freed = 0;
  for (let i = 0; i < 12 && !freed; i++) freed += go((i * Math.PI) / 2, 0.6);
  assert.equal(freed, 1);
  assert.ok(Math.hypot(p.position.x - x, p.position.z - z) > 1.3);
  assert.ok(un.depth(p.position.x, p.position.y, p.position.z) < 0.02);
});

test('nobody is left inside something heavy that came down on them', () => {
  const { solids, p, un, go } = world();
  go(1, 1.5);
  const { x, z } = p.position;
  // Two walls pushing against each other: the solver cannot win.
  solids.push(post('a', x - 0.75, z, 1), post('b', x + 0.75, z, 1), post('c', x, z + 1.1, 1), post('d', x, z - 1.1, 1));
  go(null, 1.2);
  assert.ok(un.depth(p.position.x, p.position.y, p.position.z) < 0.02);
});

test('leaning on a wall, dancing on the spot or walking about never moves anybody', () => {
  const { solids, go } = world();
  for (let i = -6; i <= 6; i++) solids.push(post(`wall-${i}`, i, 3, 0.8));
  assert.equal(go(0, 12), 0, 'a wall ahead');
  for (let i = 0; i < 60; i++) assert.equal(go((i % 4) * (Math.PI / 2), 0.12), 0, 'dancing against it');
  assert.equal(go(Math.PI, 2), 0);
});

test('sound that stops by itself is woken, or built again', () => {
  const s = new SoundPulse();
  assert.equal(s.check(0, 'running', 0.1, false), 'none');
  assert.equal(s.check(1, 'running', 1.1, false), 'none');
  assert.equal(s.check(2, 'suspended', 1.1, false), 'resume');
  assert.equal(s.check(2.5, 'suspended', 1.1, false), 'none', 'not every frame');
  assert.equal(s.check(3.3, 'running', 1.2, false), 'none');
  // Says it runs, but its clock is stopped.
  assert.equal(s.check(5, 'running', 1.2, false), 'none');
  assert.equal(s.check(6, 'running', 1.2, false), 'rebuild');
  assert.equal(s.check(20, 'running', 5, true), 'rebuild', 'a filter gone bad');
  const deaf = new SoundPulse();
  let last = '';
  for (let t = 0; t < 14 && last !== 'rebuild'; t += 0.1) last = deaf.check(t, 'interrupted', 3, false);
  assert.equal(last, 'rebuild', 'asked and never answered');
});
