import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carrierBonus, newPile, nextRole, pileTotal, restorePile, roleConfig, tickDig } from '../src/creatures/roles.ts';

const c = roleConfig;
const never = () => 1;
const always = () => 0;

test('one digger finds regolith every digSeconds; two dig twice as fast', () => {
  const one = newPile();
  assert.equal(tickDig(one, c.digSeconds - 1, 1, never), 0);
  assert.equal(tickDig(one, 1, 1, never), c.digRegolith);
  const two = newPile();
  assert.equal(tickDig(two, c.digSeconds, 2, never), c.digRegolith * 2);
});

test('sometimes a bit of scrap comes up too', () => {
  const p = newPile();
  tickDig(p, c.digSeconds, 1, always);
  assert.deepEqual([p.regolith, p.scrap], [c.digRegolith, 1]);
});

test('the pile stops at the cap and does not bank time while full', () => {
  const p = newPile();
  tickDig(p, c.digSeconds * 50, 3, always);
  assert.equal(pileTotal(p), c.pileCap);
  assert.equal(p.timer, 0);
  assert.equal(tickDig(p, c.digSeconds * 5, 3, always), 0);
});

test('no diggers, no digging', () => {
  const p = newPile();
  assert.equal(tickDig(p, 1000, 0, always), 0);
  assert.equal(p.timer, 0);
});

test('roles cycle; carrier bonus is capped', () => {
  assert.equal(nextRole('digger'), 'carrier');
  assert.equal(nextRole('carrier'), 'digger');
  assert.equal(carrierBonus(0), 0);
  assert.equal(carrierBonus(1), 1);
  assert.equal(carrierBonus(5), c.carrierBonusMax);
});

test('restorePile is defensive and respects the cap', () => {
  assert.deepEqual(restorePile(null), newPile());
  assert.deepEqual(restorePile({ regolith: 'x', scrap: -2, timer: 1e9 }), { regolith: 0, scrap: 0, timer: c.digSeconds });
  assert.equal(pileTotal(restorePile({ regolith: 50, scrap: 50 })), c.pileCap);
});
