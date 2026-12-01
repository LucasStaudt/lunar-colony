import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playerConfig } from '../src/player/PlayerConfig.ts';
import { PlayerController } from '../src/player/PlayerController.ts';
import { Pulsador } from '../src/tools/Pulsador.ts';
import { capsuleCollider } from '../src/world/collision.ts';

// A roof-like beam (structures are built from capsules like this).
const roof = capsuleCollider('roof', { x: -3, y: 3, z: 0 }, { x: 3, y: 3, z: 0 }, 1);
const still = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };

function onRoof(): PlayerController {
  const p = new PlayerController({ ...playerConfig, spawn: { x: 0, z: 0, facing: 0 } }, { heightAt: () => 0, obstacles: [roof], boundsRadius: 100 });
  p.position.y = 4.5;
  for (let i = 0; i < 60; i++) p.fixedUpdate(1 / 60, still);
  return p;
}

test('standing still on a structure stays grounded every step (no flicker)', () => {
  const p = onRoof();
  for (let i = 0; i < 60; i++) {
    p.fixedUpdate(1 / 60, still);
    assert.equal(p.grounded, true, `step ${i}`);
  }
  assert.ok(Math.abs(p.position.y - 4) < 0.01);
});

test('on a structure the Pulsador recharges, and you can still jump off it', () => {
  const p = onRoof();
  const tool = new Pulsador();
  tool.charges = 0;
  for (let i = 0; i < 300; i++) {
    p.fixedUpdate(1 / 60, still);
    tool.update(1 / 60, p.grounded);
  }
  assert.equal(tool.charges, tool.maxCharges, 'charges refill while standing on the roof');
  p.fixedUpdate(1 / 60, { ...still, jumpPressed: true, jumpHeld: true });
  assert.ok(p.velocity.y > 0);
  for (let i = 0; i < 10; i++) p.fixedUpdate(1 / 60, { ...still, jumpHeld: true });
  assert.equal(p.grounded, false, 'the jump really leaves the roof');
  assert.ok(p.position.y > 4.2);
});
