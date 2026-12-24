import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { mesaLayout } from '../src/world/arca7Layout.ts';
import { cragAt, crags, shelves } from '../src/world/ArcaSpur.ts';
import { buildingDefinitions } from '../src/colony/buildingDefinitions.ts';
import { mapGeometry, mapModel } from '../src/world/models/mapModel.ts';
import { type MapModelId, mapModels } from '../src/world/models/mapModels.ts';
import { terrainHeight } from '../src/world/terrainHeight.ts';
import { worldData } from '../src/world/worldData.ts';

const ids = Object.keys(mapModels) as MapModelId[];

/** First thing hit going from a point (model space) in a direction. */
function hit(id: MapModelId, from: [number, number, number], dir: [number, number, number]): number | null {
  const mesh = mapModel(id);
  mesh.updateMatrixWorld(true);
  return new Raycaster(new Vector3(...from), new Vector3(...dir).normalize()).intersectObject(mesh)[0]?.distance ?? null;
}

test('every Blender piece unpacks, faces outwards and stays light', () => {
  let total = 0;
  for (const id of ids) {
    const p = mapGeometry(id).getAttribute('position'), c = mapGeometry(id).getAttribute('color');
    assert.equal(p.count % 3, 0);
    assert.equal(c.count, p.count, `${id}: one colour per corner`);
    let volume = 0;
    const a = new Vector3(), b = new Vector3(), d = new Vector3();
    for (let i = 0; i < p.count; i += 3) volume += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(d.fromBufferAttribute(p, i + 2)));
    if (id !== 'tear' && id !== 'root-chamber' && !id.startsWith('scrap-')) assert.ok(volume > 0, `${id} is inside out`);
    total += p.count / 3;
  }
  assert.ok(total < 160_000, `${total} triangles`);
});

test('loose rocks fill the sphere the player bumps into', () => {
  for (const id of ids.filter((x) => x.startsWith('rock-'))) {
    const p = mapGeometry(id).getAttribute('position'), v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      const r = v.fromBufferAttribute(p, i).length();
      assert.ok(r > 0.8 && r < 1.2, `${id}: ${r.toFixed(2)}`);
    }
  }
});

test('the ledges of the ARCA-7 crag are flat where the player lands', () => {
  const base = terrainHeight(cragAt.x, cragAt.z);
  for (const s of shelves) {
    for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) {
      const d = hit('crag', [s.x - cragAt.x + dx * s.radius, s.top - base + 0.6, s.z - cragAt.z + dz * s.radius], [0, -1, 0]);
      assert.ok(d !== null && Math.abs(d - 0.6) < 0.12, `ledge at ${s.x},${s.z}: ${d}`);
    }
  }
});

test('the crag is solid rock wherever its colliders are', () => {
  const base = terrainHeight(cragAt.x, cragAt.z), mesh = new Mesh(mapGeometry('crag'), new MeshBasicMaterial({ side: DoubleSide }));
  const up = new Vector3(0.013, 1, 0.017).normalize();
  let edge = 0, edges = 0;
  for (const [x, z, y, r] of crags) for (let i = 0; i < 8; i++) for (const k of [0.3, 0.75]) {
    const a = (i / 8) * Math.PI * 2, px = x + Math.sin(a) * r * k, py = y + r * k * 0.4, pz = z + Math.cos(a) * r * k;
    if (py < terrainHeight(px, pz) + 0.1) continue;
    // Straight up from inside a solid, the surface is crossed an odd number of times.
    const solid = new Raycaster(new Vector3(px - cragAt.x, py - base, pz - cragAt.z), up).intersectObject(mesh).length % 2 === 1;
    if (k === 0.3) assert.ok(solid, `hollow at the heart of ${x},${z}`);
    else { edges++; if (solid) edge++; }
  }
  // Near the rim a chip may be missing here and there.
  assert.ok(edges > 50 && edge / edges > 0.85, `${edge} of ${edges} points near the rim are inside rock`);
});

test('the mesa top is where the Pulsador is', () => {
  const m = mesaLayout(), top = m.top - terrainHeight(m.x, m.z);
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const d = hit('mesa', [dx, top + 1, dz], [0, -1, 0]);
    assert.ok(d !== null && Math.abs(d - 1) < 0.12, `${d}`);
  }
});

test('the cave can be walked into and is closed at the back', () => {
  for (const x of [-0.5, 0, 0.5]) for (const y of [0.9, 1.7]) {
    const d = hit('pocket', [x, y, 7], [0, 0, -1]);
    assert.ok(d !== null && d > 6.5 && d < 11, `${x},${y}: ${d}`);
  }
});

test('Collins buildings stay on their pad and under the height that rises from the ground', () => {
  for (const def of Object.values(buildingDefinitions)) {
    const g = mapGeometry(def.prefab);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    assert.ok(Math.max(-min.x, max.x, -min.z, max.z) < 1.95, `${def.prefab} spills over the pad: ${JSON.stringify(g.boundingBox)}`);
    assert.ok(min.y > -0.05 && max.y < def.height + 0.2, `${def.prefab}: ${min.y.toFixed(2)}..${max.y.toFixed(2)}`);
  }
});

test('the oxygen bottle is as wide as what the player bumps into', () => {
  const g = mapGeometry('air-tank');
  g.computeBoundingBox();
  assert.ok(g.boundingBox!.max.x < 0.45 && g.boundingBox!.min.x > -0.45 && g.boundingBox!.max.y < 1.75);
});

test('the way down in the roots is clear: the floor stays under the boots', () => {
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, r = 13 * Math.sqrt(i / 60), d = hit('root-chamber', [Math.sin(a) * r, 0.6, Math.cos(a) * r], [0, -1, 0]);
    assert.ok(d !== null && d > 0.25 && d < 0.75, `floor at ${(0.6 - (d ?? 9)).toFixed(2)}`);
  }
});

test('the Chawla roof stays clear: window rims and ribs belong on the wall', () => {
  // A second helper called `polar` in build.py once sent them floating above the roof.
  const p = mapGeometry('chawla').getAttribute('position');
  let top = 0;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < 4) top = Math.max(top, p.getY(i));
  assert.ok(top < worldData.chawla.height + 0.35, `something sits ${top.toFixed(2)} m up`);
  const names = [...readFileSync(new URL('../tools/blender/build.py', import.meta.url), 'utf8').matchAll(/^def (\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], 'two functions with the same name in build.py');
});
