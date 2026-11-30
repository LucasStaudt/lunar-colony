import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capsuleCollider } from '../src/world/collision.ts';
import { LooseProps } from '../src/world/LooseProps.ts';

const flat = () => 0;
// A low board lying on the ground from x = -1 to x = 1 (like the broken solar panel).
const board = capsuleCollider('board', { x: -1, y: 0.5, z: 0 }, { x: 1, y: 0.5, z: 0 }, 0.5);

test('restoring a prop keeps a free saved spot', () => {
  const props = new LooseProps([{ id: 'crate', x: 5, z: 5, radius: 0.4 }], flat, [board], [], 50);
  props.restore('crate', 4, 0.4, -3);
  const p = props.props[0]!.position;
  assert.deepEqual([p.x, p.z], [4, -3]);
});

test('a saved spot inside or on top of a structure is ignored (prop stays at spawn)', () => {
  const props = new LooseProps([{ id: 'crate', x: 5, z: 5, radius: 0.4 }], flat, [board], [], 50);
  props.restore('crate', 0.2, 1.5, 0.1); // resting on the board
  assert.deepEqual([props.props[0]!.position.x, props.props[0]!.position.z], [5, 5]);
  props.restore('crate', 0, 0.4, 0); // inside it
  assert.deepEqual([props.props[0]!.position.x, props.props[0]!.position.z], [5, 5]);
});
