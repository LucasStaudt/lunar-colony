import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glimpses } from '../src/app/Glimpse.ts';
import { flags } from '../src/progression/objectives.ts';
import { loosePropDefs } from '../src/world/arca7Layout.ts';
import { LooseProps } from '../src/world/LooseProps.ts';
import { createRocks } from '../src/world/rockObstacles.ts';
import { terrainHeight } from '../src/world/terrainHeight.ts';
import { worldData } from '../src/world/worldData.ts';

const flat = (defs: ConstructorParameters<typeof LooseProps>[0]) => new LooseProps(defs, () => 0, [], [], 200);
const run = (p: LooseProps, seconds: number, each?: () => void): void => {
  for (let i = 0; i < seconds * 60; i++) {
    p.fixedUpdate(1 / 60);
    each?.();
  }
};

test('a pressure tank flies far once and never again', () => {
  const p = flat([{ id: 'a', x: 0, z: 0, radius: 0.42, gas: 2.5 }, { id: 'b', x: 60, z: 60, radius: 0.42 }]);
  const tank = p.props[0]!;
  let vents = 0, top = 0;
  p.onVent = () => vents++;
  p.push({ x: -1, y: 0.4, z: 0 }, 1, 0, 6, 0.8, 7, 2);
  run(p, 14, () => (top = Math.max(top, tank.position.y)));
  assert.equal(vents, 1);
  assert.ok(Math.hypot(tank.position.x, tank.position.z) > 12, `flew ${Math.hypot(tank.position.x, tank.position.z)}`);
  assert.ok(top < 12, `top ${top}`);
  assert.ok(tank.asleep && tank.burn === 0 && tank.gas === 0);
  p.push({ x: tank.position.x - 1, y: 0.4, z: tank.position.z }, 1, 0, 6, 0.8, 7, 2);
  assert.equal(vents, 1);
});

test('one tank into another sets it off too', () => {
  const p = flat([{ id: 'a', x: 0, z: 0, radius: 0.42, gas: 1.5 }, { id: 'b', x: 2.2, z: 0, radius: 0.42, gas: 1.5 }]);
  let vents = 0;
  p.onVent = () => vents++;
  p.push({ x: -0.8, y: 0.4, z: 0 }, 1, 0, 2.4, 0.8, 7, 0.5);
  run(p, 3);
  assert.equal(vents, 2);
});

test('tanks and glimpses stand on open ground', () => {
  const rocks = createRocks();
  for (const d of loosePropDefs().filter((d) => d.gas)) {
    assert.ok(rocks.every((r) => Math.hypot(r.x - d.x, r.z - d.z) > r.radius + d.radius), d.id);
  }
  for (const g of glimpses) {
    g.path.forEach(([x, z], i) => {
      assert.ok(rocks.every((r) => Math.hypot(r.x - x, r.z - z) > r.radius + 0.55), `${g.flag} landing ${i}`);
      if (i) assert.ok(Math.abs(terrainHeight(x, z) - terrainHeight(...g.path[i - 1]!)) < 1.6, `${g.flag} hop ${i}`);
    });
  }
  assert.ok(Math.hypot(29.6 - worldData.pod.x, -15.4 - worldData.pod.z) > 6);
});

test('the creature is only glimpsed before anybody names it', () => {
  const at = (...on: string[]) => glimpses.filter((g) => g.ready((f) => on.includes(f))).map((g) => g.flag);
  assert.deepEqual(at(), []);
  assert.deepEqual(at(flags.heardLog), ['glimpse-0']);
  assert.deepEqual(at(flags.heardLog, flags.rescued), ['glimpse-1']);
  assert.deepEqual(at(flags.heardLog, flags.rescued, flags.survivorHome, flags.pulsadorUpgraded), ['glimpse-2']);
});
