import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Duel, duelConfig, type DuelEvent, type P3 } from '../src/progression/duel.ts';

const dt = 1 / 60;
const { runSpeed: run, jumpSpeed: jump, gravity } = duelConfig.player;

/** Somebody who reads every warning: runs, jumps, hops to the next slab and shoots when it counts. */
function play(d: Duel, seconds: number, skill = 1) {
  const p = { x: 0, y: 0, z: 6, grounded: true }, log: DuelEvent[] = [];
  let vy = 0, slab: string | undefined, wait = 0, clock = 0, invul = 0;
  const aimAt = (t: P3) => {
    const from = { x: p.x, y: p.y + 2.2, z: p.z }, x = t.x - from.x, y = t.y - from.y, z = t.z - from.z, n = Math.hypot(x, y, z);
    return { from, dir: { x: x / n, y: y / n, z: z / n } };
  };
  const go = (x: number, z: number) => {
    const dx = x - p.x, dz = z - p.z, n = Math.hypot(dx, dz), s = Math.min(n, run * dt * skill);
    if (n > 0.01) { p.x += (dx / n) * s; p.z += (dz / n) * s; }
  };
  const hop = () => { if (p.grounded) { vy = jump; p.grounded = false; } };
  while (clock < seconds && d.act !== 'won' && !d.lost) {
    clock += dt; invul -= dt; wait -= dt;
    const floor = d.act === 'field' || d.act === 'giant';
    if (floor) {
      const under = d.slabs.find((s) => s.id === slab && !s.gone) ?? d.refuge(p.x, p.z);
      slab = under.id;
      if (under.marked > 0.25 && skill > 0) slab = [...d.slabs].filter((s) => !s.gone && s.marked < 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!.id;
      const s = d.slabs.find((q) => q.id === slab)!;
      if (Math.hypot(s.x - p.x, s.z - p.z) > s.radius) hop();
      go(s.x, s.z);
      if (!p.grounded) { vy -= gravity * dt; p.y += vy * dt; }
      if (p.y <= s.top || p.grounded) { p.y = s.top; vy = 0; p.grounded = true; }
      if (d.ripples.some((r) => Math.hypot(p.x, p.z) - r.r > 0 && Math.hypot(p.x, p.z) - r.r < 3.5)) hop();
    } else {
      const from = Math.hypot(p.x - d.boss.x, p.z - d.boss.z) || 1;
      if (d.move === 'slam' || d.move === 'chain') {
        const a = Math.atan2(p.x, p.z) + 0.5;
        go(Math.sin(a) * 7.5, Math.cos(a) * 7.5);
      } else if (d.move === 'stuck') {
        const t = d.target()!, nx = t.x - d.boss.x, nz = t.z - d.boss.z, n = Math.hypot(nx, nz);
        go(d.boss.x + (nx / n) * 5.5, d.boss.z + (nz / n) * 5.5);
      } else if (from < 5) go(p.x + (p.x - d.boss.x) / from, p.z + (p.z - d.boss.z) / from);
      if (d.ripples.some((r) => { const g = Math.hypot(p.x - r.x, p.z - r.z) - r.r; return g > 0 && g < 3.5; })) hop();
      if (d.move === 'sweep' && d.t > 1.1) {
        const off = Math.atan2(p.x - d.boss.x, p.z - d.boss.z) - d.sweepAngle, gap = ((off % Math.PI) + Math.PI) % Math.PI;
        if (gap < 0.9) hop();
      }
      if (!p.grounded) { vy -= gravity * dt; p.y += vy * dt; if (p.y <= 0) { p.y = 0; p.grounded = true; } }
      const far = Math.hypot(p.x, p.z) / duelConfig.floorRadius;
      if (far > 1) { p.x /= far; p.z /= far; }
    }
    for (const e of d.update(dt, p, () => { if (invul <= 0 && d.hurt()) invul = 0.8; })) log.push(e);
    if (skill <= 0 || wait > 0) continue;
    const at = d.rock?.stage === 'in' ? d.rock : d.target() ?? (d.act === 'giant' ? { x: 0, y: 9, z: 0 } : null);
    if (at && (d.act === 'giant' || d.lined(aimAt(at), p))) { d.shoot(aimAt(at), p); wait = 0.23; }
  }
  return { log, clock };
}

test('someone who reads the warnings gets through the three acts', () => {
  const d = new Duel(), { log, clock } = play(d, 400);
  assert.equal(d.act, 'won', `${d.act}/${d.move} hits ${d.hits} shields ${d.shields} after ${clock.toFixed(0)} s`);
  for (const e of ['slam', 'wave', 'sweep', 'downfall', 'field-on', 'mark', 'pulse', 'throw', 'volley', 'broken', 'giant', 'giant-stall'] as const) assert.ok(log.includes(e), e);
  assert.ok(clock > 70 && clock < 260, `${clock.toFixed(0)} s`);
});

test('someone who stands still loses, and starts the same act again', () => {
  const d = new Duel();
  play(d, 60, 0);
  assert.ok(d.lost);
  d.retry();
  assert.deepEqual([d.act, d.shields, d.hits], ['armor', duelConfig.shields, 0]);
  d.act = 'fall';
  d.skipFall();
  d.update(dt, { x: 0, y: 0, z: 6, grounded: true }, () => undefined);
  assert.equal(d.act, 'field');
  play(d, 60, 0);
  assert.ok(d.lost);
  d.retry();
  assert.deepEqual([d.act, d.shields], ['field', duelConfig.shields]);
});

test('cracks change sides, and the shell hides them from the wrong one', () => {
  const d = new Duel();
  d.move = 'stuck';
  Object.assign(d.boss, { x: 0, y: 1.8, z: 0, yaw: 0 });
  d.hits = 1;
  d.shields = 1;
  const side = d.target()!, from = { x: side.x + 5, y: side.y, z: side.z };
  assert.equal(d.shoot({ from, dir: { x: 1, y: 0, z: 0 } }, from), 'miss');
  assert.equal(d.shoot({ from, dir: { x: -1, y: 0, z: 0 } }, from), 'crack');
  assert.deepEqual([d.hits, d.shields], [2, 2], 'a blow gives a shield back');
  d.move = 'stuck';
  const t = d.target()!;
  assert.ok(t.z < 0, 'the last one is on its back');
  assert.ok(!d.facing(t, { x: 0, y: 0, z: 6 }) && d.facing(t, { x: 0, y: 0, z: -6 }));
});

test('shots with nothing open still count: heat cracks the shell and wears the field down', () => {
  const d = new Duel(), p = { x: 0, y: 0, z: 6, grounded: true };
  const atBoss = () => { const from = { x: 0, y: 2.2, z: 9 }, x = d.boss.x, y = d.boss.y - 2.2, z = d.boss.z - 9, n = Math.hypot(x, y, z); return { from, dir: { x: x / n, y: y / n, z: z / n } }; };
  assert.equal(d.shoot(atBoss(), p), 'shell');
  assert.ok(d.heat > 0);
  for (let i = 0; i < 40 && d.move !== 'stuck'; i++) d.shoot(atBoss(), p);
  assert.equal(d.move, 'stuck');
  assert.ok(d.flush().includes('overheat'));
  d.act = 'fall';
  d.skipFall();
  d.update(dt, p, () => undefined);
  let shots = 0;
  for (; shots < 60 && d.move !== 'bare'; shots++) assert.equal(d.shoot(atBoss(), p), 'ward');
  assert.ok(shots > 20 && shots < 40, `${shots}`);
});

test('the mountain first stops in the air, then goes back a little with each shot', () => {
  const d = new Duel(), p = { x: 0, y: 1, z: 9.6, grounded: true }, up = { from: { x: 0, y: 3, z: 14 }, dir: { x: 0, y: 0.5, z: -0.86 } };
  d.begin(3);
  assert.equal(d.shoot(up, p), 'chip');
  let shots = 1, last = 0;
  while (!d.shoved) { d.shoot(up, p); shots++; }
  assert.ok(shots * 0.23 < duelConfig.giant.first - 1.5, 'there is time to stop it');
  assert.ok(d.flush().includes('giant-stall'));
  const held = d.giant;
  for (let pushes = 0; d.act === 'giant'; pushes++) {
    assert.ok(d.shoved > last && pushes < 20);
    last = d.shoved;
    d.update(0.23, p, () => undefined);
    assert.equal(d.giant, held, 'it does not come down while it is held');
    d.shoot(up, p);
  }
  assert.equal(d.act, 'won');
  assert.ok(d.flush().includes('giant-back'));
});

test('stop shooting and the mountain slips free, but does not start over', () => {
  const d = new Duel(), p = { x: 0, y: 1, z: 9.6, grounded: true }, up = { from: { x: 0, y: 3, z: 14 }, dir: { x: 0, y: 0.5, z: -0.86 } };
  d.begin(3);
  while (!d.shoved) d.shoot(up, p);
  let log: string[] = [];
  for (let i = 0; i < 120; i++) log = log.concat(d.update(1 / 60, p, () => undefined));
  assert.ok(log.includes('giant-slip'));
  assert.ok(d.heat > 0.5);
});

test('every shockwave is announced by the body before it leaves', () => {
  const d = new Duel(), p = { x: 0, y: 0, z: 9, grounded: true };
  d.hits = 1;
  (d as unknown as { enter(m: string): void }).enter('wave');
  let warned = 0, waves = 0;
  for (let i = 0; i < 60 * 3 && d.move === 'wave'; i++) {
    const s = d.swell ?? 0;
    warned = s > 0 ? warned + 1 / 60 : s < 0 ? 0 : warned;
    const before = warned;
    if (d.update(1 / 60, p, () => undefined).includes('wave')) {
      assert.ok(before > 0.55, `${before.toFixed(2)} s of warning`);
      waves++;
      warned = 0;
    }
  }
  assert.equal(waves, 2);
});

test('there is always a slab to stand on, and the player is never left without a next one', () => {
  const d = new Duel();
  d.act = 'fall';
  d.skipFall();
  const p = { x: 0, y: 1, z: 9.6, grounded: true };
  for (let i = 0; i < 60 * 90; i++) {
    d.hits = Math.min(2, Math.floor(i / 1800));
    d.shields = 3;
    const s = d.refuge(p.x, p.z);
    p.x = s.x; p.z = s.z; p.y = s.top;
    d.update(dt, p, () => undefined);
    assert.ok(d.slabs.filter((q) => !q.gone).length >= 4, `at ${(i / 60).toFixed(1)} s`);
  }
});
