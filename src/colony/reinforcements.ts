import { BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, type Material, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import type { PrefabId } from './buildingDefinitions.ts';

/**
 * The piece iron adds to each building of Collins. Raw metal with orange bands,
 * so a reinforced base looks reinforced from the other side of the crater.
 */
export function createReinforcement(id: PrefabId): Group {
  const g = new Group();
  const iron = toon(palette.metal), dark = toon(palette.inkSoft), orange = toon(palette.orange), cream = toon(palette.cream);
  const put = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number): Mesh => {
    const m = new Mesh(geo, mat);
    // Drawn on the right, bolted on the left (upgradeSide): the crew works on the right.
    m.position.set(id === 'relay-tower' ? x : -x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const bottle = (x: number, y: number, z: number, r: number, h: number): void => {
    put(new CapsuleGeometry(r, h, 5, 12), cream, x, y, z);
    for (const s of [-0.32, 0.32]) put(new TorusGeometry(r * 1.02, r * 0.13, 5, 14), orange, x, y + s * h, z).rotation.x = Math.PI / 2;
    put(new CylinderGeometry(r * 0.24, r * 0.32, r * 0.7, 8), dark, x, y + h / 2 + r * 1.2, z);
  };
  switch (id) {
    case 'relay-tower': {
      // A second, bigger dish on a braced iron arm: it listens to what falls.
      put(new BoxGeometry(0.1, 0.1, 1.7), iron, 0, 4.7, -0.75);
      put(new CylinderGeometry(0.035, 0.035, 1.5, 6), iron, 0, 4.2, -0.55).rotation.x = -0.95;
      const dish = put(new SphereGeometry(1.05, 16, 6, 0, Math.PI * 2, 0, Math.PI / 3), iron, 0, 4.35, -1.5);
      dish.rotation.x = Math.PI - 0.85;
      put(new CylinderGeometry(0.03, 0.03, 0.8, 5), dark, 0, 5.05, -1.95).rotation.x = -0.72;
      put(new SphereGeometry(0.09, 8, 6), orange, 0, 5.36, -2.2);
      for (const y of [1.5, 2.9]) put(new CylinderGeometry(0.2, 0.22, 0.2, 8), iron, 0, y, 0);
      break;
    }
    case 'workshop':
      // The rack of emergency bottles on the side wall.
      put(new BoxGeometry(0.1, 1.5, 1.15), iron, 1.36, 0.95, -0.35);
      put(new BoxGeometry(0.5, 0.08, 1.15), dark, 1.6, 0.2, -0.35);
      for (const z of [-0.7, -0.35, 0]) bottle(1.62, 0.78, z, 0.14, 0.62);
      put(new BoxGeometry(0.06, 0.09, 1.15), orange, 1.8, 0.95, -0.35);
      for (const x of [-1.32, 1.32]) for (const z of [-1.17, 0.87]) put(new BoxGeometry(0.13, 2.05, 0.13), iron, x, 1.02, z);
      break;
    case 'greenhouse':
      // Two tall tanks: what the plants breathe out.
      for (const z of [-1.1, -0.45]) bottle(1.72, 0.95, z, 0.26, 1.15);
      put(new CylinderGeometry(0.045, 0.045, 0.9, 6), iron, 1.72, 1.98, -0.78).rotation.x = Math.PI / 2;
      put(new CylinderGeometry(0.045, 0.045, 0.62, 6), iron, 1.42, 1.98, -0.78).rotation.z = Math.PI / 2;
      put(new BoxGeometry(0.72, 0.1, 1.35), dark, 1.7, 0.06, -0.78);
      put(new BoxGeometry(2.7, 0.1, 0.1), iron, 0, 1.54, -0.02);
      break;
    case 'canteen':
      // A real stove: iron box, oven door and a second chimney.
      put(new BoxGeometry(0.62, 1.05, 1.1), iron, 1.72, 0.53, -0.6);
      put(new BoxGeometry(0.05, 0.42, 0.62), dark, 2.05, 0.48, -0.6);
      put(new BoxGeometry(0.07, 0.06, 0.5), orange, 2.08, 0.76, -0.6);
      put(new CylinderGeometry(0.13, 0.15, 2.3, 9), iron, 1.72, 2.15, -0.8);
      put(new CylinderGeometry(0.22, 0.2, 0.12, 9), dark, 1.72, 3.32, -0.8);
      put(new TorusGeometry(0.15, 0.035, 5, 12), orange, 1.72, 2.5, -0.8).rotation.x = Math.PI / 2;
      break;
  }
  mergeStaticMeshes(g);
  return g;
}
