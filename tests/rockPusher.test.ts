import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InstancedMesh, BoxGeometry, MeshBasicMaterial, Matrix4 } from 'three';
import { ColliderSet } from '../src/world/ColliderSet.ts';
import { rockColliders } from '../src/world/rockObstacles.ts';
import { RockPusher } from '../src/world/RockPusher.ts';

function setup() {
  const rocks = [
    { id: 'rock-a', x: 0, y: 0.1, z: 3, radius: 0.4 },
    { id: 'rock-big', x: 10, y: 0.5, z: 3, radius: 2 },
  ];
  const statics = rockColliders(rocks);
  const colliders = new ColliderSet(statics, [], [], []);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), rocks.length);
  rocks.forEach((r, i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(r.x, r.y, r.z)));
  return { rocks, colliders, pusher: new RockPusher(rocks, mesh, colliders, () => 0) };
}

test('small rocks are pushable, big ones are not', () => {
  const { colliders, pusher } = setup();
  assert.equal(pusher.isPushable(colliders.statics.find((c) => c.id === 'rock-a')!), true);
  assert.equal(pusher.isPushable(colliders.statics.find((c) => c.id === 'rock-big')!), false);
});

test('the rover body shoves a pebble out of the way and its collider follows', () => {
  const { rocks, colliders, pusher } = setup();
  const before = colliders.statics.find((c) => c.id === 'rock-a')!;
  assert.equal(pusher.ram(0, 1, 2, 0, 8, 1.5), 1);
  assert.ok(rocks[0]!.z > 3.5, `pushed ahead (z=${rocks[0]!.z.toFixed(2)})`);
  const after = colliders.statics.find((c) => c.id === 'rock-a')!;
  assert.notEqual(after, before, 'new collider in the list');
  assert.equal(after.az, rocks[0]!.z);
  assert.equal(colliders.player.includes(before), false);
  assert.equal(pusher.isPushable(after), true, 'still pushable after moving');
  assert.equal(pusher.ram(0, 1, -10, 0, 8, 1.5), 0, 'nothing in reach');
});
