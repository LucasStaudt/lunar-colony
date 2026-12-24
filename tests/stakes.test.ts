import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newPantry, serveBreakfast } from '../src/colony/canteen.ts';
import { buildingIds } from '../src/colony/buildingDefinitions.ts';
import { upgradeOf, upgrades, upgradeTotal } from '../src/colony/upgrades.ts';
import { playerConfig } from '../src/player/PlayerConfig.ts';
import { refuges } from '../src/player/refuges.ts';
import { newSuitAir, suitAirConfig as c, tickAir } from '../src/player/suitAir.ts';
import { Facets } from '../src/world/brokenRock.ts';
import { meteorConfig } from '../src/world/meteors.ts';
import { createRocks } from '../src/world/rockObstacles.ts';
import { worldData } from '../src/world/worldData.ts';
import { Vector3 } from 'three';

test('hurry costs air: per metre, running is a little dearer than walking', () => {
  const walk = 1 / playerConfig.walkSpeed, run = c.runDrain / playerConfig.runSpeed;
  assert.ok(run > walk && run < walk * 1.5);
});

test('standing still spares the air, and never fills it', () => {
  const s = newSuitAir();
  tickAir(s, 10, false, false, false, true);
  assert.ok(Math.abs(s.air - (c.capacity - 10 * c.restDrain)) < 1e-9);
});

test('air matters, but nobody is trapped: Chawla and back is a real share of the tank', () => {
  const b = worldData.base, ch = worldData.chawla;
  const trip = (2 * Math.hypot(ch.x - b.x, ch.z - b.z) / playerConfig.runSpeed) * c.runDrain;
  assert.ok(trip > c.capacity * 0.45, `trip ${trip}`);
  assert.ok(trip < c.capacity * 0.75, `trip ${trip}`);
  // From the low warning, a run reaches the base from anywhere in the first crater.
  assert.ok(((c.capacity * c.low) / c.runDrain) * playerConfig.runSpeed > 86);
});

test('refuges stand on free ground', () => {
  const rocks = createRocks();
  for (const r of refuges.filter((r) => r.pipe)) assert.ok(rocks.every((k) => Math.hypot(k.x - r.x, k.z - r.z) > k.radius + 0.8), r.nameKey);
});

test('iron has somewhere to go: one upgrade per building, a few rains for all', () => {
  assert.equal(new Set(buildingIds.map(upgradeOf)).size, buildingIds.length);
  assert.deepEqual(buildingIds.map(upgradeOf), ['upgrade-relay-tower', 'upgrade-workshop', 'upgrade-greenhouse', 'upgrade-canteen']);
  const perRain = ((meteorConfig.impacts[0] + meteorConfig.impacts[1]) / 2) * ((meteorConfig.iron[0] + meteorConfig.iron[1]) / 2);
  const rains = upgradeTotal / perRain;
  assert.ok(rains > 1.5 && rains < 4, `rains ${rains}`);
  for (const id of buildingIds) assert.ok(upgrades[id].iron <= 20);
});

test('the reinforced canteen doubles what a fed resident brings, not what they eat', () => {
  const one = { ...newPantry(), meals: 4 }, two = { ...newPantry(), meals: 4 };
  const a = serveBreakfast(one, ['sally', 'Lucia']), b = serveBreakfast(two, ['sally', 'Lucia'], 2);
  assert.equal(one.meals, two.meals);
  assert.deepEqual(b.share.map((s) => s.quantity), a.share.map((s) => s.quantity * 2));
});

test('broken rock and crystals face outwards (an inverted face draws black)', () => {
  const skin = { deep: 0, fresh: 0xffffff, dust: 0x888888 };
  const shapes: ((f: Facets) => void)[] = [
    (f) => f.block(new Vector3(), 1, 1, 1, 0.4, skin),
    (f) => f.slab(new Vector3(), 4, 2, 1, 0.3, 0, skin),
    (f) => f.crystal(new Vector3(), new Vector3(0, 1, 0), 4, 0.6, skin),
  ];
  shapes.forEach((make, i) => {
    const f = new Facets(5);
    make(f);
    const g = f.build(), p = g.getAttribute('position'), n = g.getAttribute('normal');
    g.computeBoundingBox();
    const mid = g.boundingBox!.getCenter(new Vector3());
    let out = 0;
    for (let k = 0; k < p.count; k += 3) {
      const centre = new Vector3();
      for (let j = 0; j < 3; j++) centre.add(new Vector3().fromBufferAttribute(p, k + j));
      centre.divideScalar(3).sub(mid);
      if (centre.dot(new Vector3().fromBufferAttribute(n, k)) > 0) out++;
    }
    assert.ok(out / (p.count / 3) > 0.95, `shape ${i}: ${out} of ${p.count / 3}`);
  });
});
