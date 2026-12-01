import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { type MoveIntent, PlayerController } from '../src/player/PlayerController.ts';
import { playerConfig } from '../src/player/PlayerConfig.ts';
import { currentObjective, flags } from '../src/progression/objectives.ts';
import { Pulsador, pulsadorConfig } from '../src/tools/Pulsador.ts';
import { LooseProps } from '../src/world/LooseProps.ts';

const dt = 1 / 60;
const flat = () => 0;
const idle = (o: Partial<MoveIntent> = {}): MoveIntent => ({ moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false, ...o });

test('charges are spent in the air and only refill on the ground', () => {
  const p = new Pulsador();
  assert.equal(p.tryPulseJump(), true);
  assert.equal(p.tryPulseJump(), false);
  p.update(5, false); // airborne: no refill
  assert.equal(p.charges, 0);
  p.update(pulsadorConfig.rechargeSeconds + 0.01, true);
  assert.equal(p.charges, 1);
});

test("Sally's upgrade adds the second charge", () => {
  const p = new Pulsador();
  p.upgrade();
  assert.equal(p.maxCharges, 2);
  assert.equal(p.tryPulseJump(), true);
  assert.equal(p.tryPulseJump(), true);
  assert.equal(p.tryPulseJump(), false);
});

test('push has a cooldown', () => {
  const p = new Pulsador();
  assert.equal(p.tryPush(), true);
  assert.equal(p.tryPush(), false);
  p.update(pulsadorConfig.pushCooldown + 0.01, true);
  assert.equal(p.tryPush(), true);
});

/** Jumps beside a column and optionally pulses at the apex; returns whether it ended on top. */
function tryClimb(pulse: boolean, releaseSpace: boolean): { onTop: boolean; maxY: number } {
  const column = { id: 'mesa', x: 0, z: -4, radius: 3, top: 4.5 };
  const player = new PlayerController({ ...playerConfig, spawn: { x: 0, z: 0, facing: Math.PI } }, { heightAt: flat, obstacles: [], columns: [column], boundsRadius: 100 });
  let maxY = 0;
  let pulsed = false;
  for (let i = 0; i < 60 * 8; i++) {
    const rising = player.velocity.y > 0;
    const atApex = !player.grounded && !rising && !pulsed;
    if (pulse && atApex) {
      player.pulseJump(pulsadorConfig.pulseJumpSpeed, pulsadorConfig.keepUpward, 0, -1.6, pulsadorConfig.maxHorizontalAfterPulse);
      pulsed = true;
    }
    // Like a player: keep pushing forward until over the top, then let go.
    const overTop = Math.hypot(player.position.x - column.x, player.position.z - column.z) < column.radius - 1;
    player.fixedUpdate(dt, idle({ moveZ: overTop ? 0 : -1, jumpPressed: i === 0, jumpHeld: !(releaseSpace && pulsed) }));
    maxY = Math.max(maxY, player.position.y);
  }
  return { onTop: player.grounded && Math.abs(player.position.y - column.top) < 0.01, maxY };
}

test('the mesa cannot be reached with a normal jump', () => {
  const r = tryClimb(false, false);
  assert.equal(r.onTop, false);
  assert.ok(r.maxY < 3, `max ${r.maxY}`);
});

test('a pulse-jump at the apex reaches the mesa, even after releasing Space', () => {
  const held = tryClimb(true, false);
  const tapped = tryClimb(true, true);
  assert.equal(held.onTop, true, `held max ${held.maxY}`);
  assert.equal(tapped.onTop, true, `tapped max ${tapped.maxY}`);
});

test('pushed props fly, land on the ground and fall asleep', () => {
  const props = new LooseProps([{ id: 'crate', x: 0, z: -3, radius: 0.5 }], flat, [], [], 100);
  const crate = props.props[0]!;
  const hits = props.push({ x: 0, y: 1, z: 0 }, 0, -1, 5.5, 0.55, 7, 2.5);
  assert.equal(hits.length, 1);
  let maxY = 0;
  for (let i = 0; i < 60 * 15; i++) {
    props.fixedUpdate(dt);
    maxY = Math.max(maxY, crate.position.y);
    assert.ok(crate.position.y >= crate.radius - 1e-6, 'never below ground');
  }
  assert.ok(maxY > 1.2, `flew ${maxY}`);
  assert.ok(crate.position.z < -6, `travelled to ${crate.position.z}`);
  assert.equal(crate.asleep, true);
  assert.equal(crate.collider.ax, crate.position.x);
});

test('props behind the cannon are not pushed', () => {
  const props = new LooseProps([{ id: 'behind', x: 0, z: 2, radius: 0.5 }], flat, [], [], 100);
  assert.equal(props.push({ x: 0, y: 1, z: 0 }, 0, -1, 5.5, 0.55, 7, 2.5).length, 0);
});

test('objective chain continues through ARCA-7', () => {
  const state = new GameState();
  for (const f of [flags.reachedWreck, flags.signalReceived]) state.setFlag(f);
  state.colony.add({ id: 'b', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 0 });
  assert.equal(currentObjective(state).id, 'obj-investigate-signal');
  state.setFlag(flags.cargoOpened);
  assert.equal(currentObjective(state).id, 'obj-take-pulsador');
  state.setFlag(flags.hasPulsador);
  assert.equal(currentObjective(state).id, 'obj-reach-mesa');
  state.setFlag(flags.heardLog);
  assert.equal(currentObjective(state).id, 'obj-find-pod');
});

test('on foot, the shot shoves you back a step or two (action and reaction)', async () => {
  const { PlayerController } = await import('../src/player/PlayerController.ts');
  const { playerConfig } = await import('../src/player/PlayerConfig.ts');
  const p = new PlayerController({ ...playerConfig, spawn: { x: 0, z: 0, facing: 0 } }, { heightAt: () => 0, obstacles: [], boundsRadius: 500 });
  const still = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };
  for (let i = 0; i < 30; i++) p.fixedUpdate(1 / 60, still);
  assert.equal(p.grounded, true);
  // Shooting towards +Z: recoil towards -Z.
  p.shove(0, pulsadorConfig.groundRecoilLift, -pulsadorConfig.groundRecoil);
  assert.equal(p.grounded, false);
  for (let i = 0; i < 180; i++) p.fixedUpdate(1 / 60, still);
  assert.equal(p.grounded, true, 'lands again');
  assert.ok(p.position.z < -0.6 && p.position.z > -3, `slid back ${p.position.z.toFixed(2)} m`);
});
