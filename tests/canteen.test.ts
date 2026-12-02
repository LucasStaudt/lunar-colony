import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canteenConfig, daysOfFood, newPantry, restorePantry, serveBreakfast, stock } from '../src/colony/canteen.ts';

test('potatoes become meals, up to the pantry limit', () => {
  const p = newPantry();
  assert.equal(stock(p, 5), 5);
  assert.equal(p.meals, 5);
  assert.equal(stock(p, 1000), canteenConfig.maxMeals - 5);
  assert.equal(p.meals, canteenConfig.maxMeals);
  assert.equal(stock(p, 3), 0);
});

test('breakfast: everyone at home eats, in order, and the fed bring their share', () => {
  const p = newPantry();
  stock(p, 3);
  const b = serveBreakfast(p, ['mae', 'sally', 'christina', 'yuri']);
  assert.deepEqual(b.fed, ['sally', 'christina', 'yuri']);
  assert.deepEqual(b.hungry, ['mae']);
  assert.equal(p.meals, 0);
  assert.deepEqual(p.hungry, ['mae']);
  const scrap = b.share.find((s) => s.itemId === 'item-scrap')?.quantity;
  const regolith = b.share.find((s) => s.itemId === 'item-regolith')?.quantity;
  assert.equal(scrap, 3, 'Sally 2 + Yuri 1');
  assert.equal(regolith, 3, 'Christina 2 + Yuri 1');
  assert.equal(b.share.some((s) => s.itemId === 'item-seed-potato'), false, 'hungry Peggy brings nothing');
});

test('nobody at home: nothing eaten, no breakfast counted', () => {
  const p = newPantry();
  stock(p, 2);
  const b = serveBreakfast(p, []);
  assert.equal(b.fed.length + b.hungry.length, 0);
  assert.equal(p.meals, 2);
  assert.equal(p.served, 0);
});

test('days of food and a defensive restore', () => {
  const p = newPantry();
  stock(p, 9);
  assert.equal(daysOfFood(p, 4), 2);
  assert.equal(daysOfFood(p, 0), 0);
  assert.deepEqual(restorePantry({ meals: 7, hungry: ['mae', 'nobody'], served: 3 }), { meals: 7, hungry: ['mae'], served: 3 });
  assert.deepEqual(restorePantry('junk'), newPantry());
  assert.equal(restorePantry({ meals: -4 }).meals, 0);
});
