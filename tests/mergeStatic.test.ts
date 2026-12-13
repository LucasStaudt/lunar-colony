import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Box3, CylinderGeometry, Group, Mesh, MeshToonMaterial } from 'three';
import { mergeOwnedStatic, mergeStaticMeshes } from '../src/rendering/mergeStatic.ts';
import { toon } from '../src/rendering/toon.ts';

function model() {
  const root = new Group();
  const joint = new Group();
  root.add(joint);
  const a = new Mesh(new BoxGeometry(1, 0.1, 3), toon(0xefe6d2));
  a.position.y = 0.8;
  const b = new Mesh(new CylinderGeometry(0.6, 0.6, 0.4, 12), toon(0xd4622a));
  b.rotation.z = Math.PI / 2;
  b.position.set(-1, 0.5, 1);
  const glow = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), toon(0xe0a83a, { emissive: 0xe0a83a }));
  const glass = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), toon(0xffffff, { transparent: true, opacity: 0.5 }));
  joint.add(a, b, glow, glass);
  return { root, joint, a, b };
}

test('plain toon parts of a joint become one vertex-coloured mesh, same shape', () => {
  const { root, joint } = model();
  root.updateMatrixWorld(true);
  const before = new Box3().setFromObject(root);
  assert.equal(mergeStaticMeshes(root), 1);
  root.updateMatrixWorld(true);
  const after = new Box3().setFromObject(root);
  assert.ok(before.min.distanceTo(after.min) < 1e-6 && before.max.distanceTo(after.max) < 1e-6);
  assert.equal(joint.children.length, 3, 'merged + glow + glass');
  const merged = joint.children.find((c) => (c as Mesh).geometry.attributes.color) as Mesh;
  assert.ok(merged && (merged.material as MeshToonMaterial).vertexColors);
});

test('parts kept in fields are left alone', () => {
  const { root, joint, a } = model();
  const owner = { root, arm: a };
  assert.equal(mergeOwnedStatic(owner, root), 0, 'only one plain part left to merge');
  assert.ok(joint.children.includes(a));
});
