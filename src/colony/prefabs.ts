import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshToonMaterial, type Object3D, SphereGeometry, type Sprite, TorusGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { crateTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
import { mapModel } from '../world/models/mapModel.ts';
import { createGlow } from '../utils/glowTexture.ts';
import type { PrefabId } from './buildingDefinitions.ts';

/** A building's visual, built from its definition's prefab id. */
export interface Prefab {
  readonly root: Group;
  update(elapsed: number): void;
}

function part(mesh: Mesh, parent: Object3D, x: number, y: number, z: number, castShadow = true): Mesh {
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Relay tower (ART_BIBLE §3, §6): braced tripod, stencilled cabinet, tall mast
 * with a dish and a slow mustard beacon — a landmark that reads from across
 * the crater. Bodies come from tools/blender; what glows or moves is here.
 */
function relayTower(): Prefab {
  const root = new Group();
  root.name = 'relay-tower';
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.6 });
  root.add(mapModel('relay-tower'));
  part(new Mesh(new BoxGeometry(1.06, 0.96, 0.76), toon(0xffffff, { map: crateTexture('RL-01') })), root, 0, 0.58, 0.15);
  // Beacon
  part(new Mesh(new SphereGeometry(0.12, 8, 6), lamp), root, 0, 6.9, 0, false);
  const glow: Sprite = createGlow(palette.mustard, 2.2);
  glow.position.set(0, 6.9, 0);
  root.add(glow);

  return {
    root,
    update(elapsed: number) {
      // Slow radio "breathing" so it never competes with the red distress beacon.
      glow.material.opacity = 0.45 + 0.55 * Math.max(0, Math.sin(elapsed * 1.6));
    },
  };
}

/**
 * Cado's workshop (M7): a small patched module with a lit window, a roof crane
 * and a workbench out front — where the colony starts making things.
 */
function workshop(): Prefab {
  const root = new Group();
  root.name = 'workshop';
  const ink = toon(palette.inkSoft);
  root.add(mapModel('workshop'));
  // The lit window, behind its bars.
  part(new Mesh(new BoxGeometry(0.7, 0.46, 0.06), toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 })), root, 0.55, 1.35, 0.84, false);
  // Gagarin discharge coil: the charge gathers at the top.
  const coil = new Group();
  coil.position.set(-1.02, 2.03, -0.85);
  root.add(coil);
  part(new Mesh(new SphereGeometry(0.13, 10, 6), toon(palette.moonGlass, { emissive: palette.moonGlass, emissiveIntensity: 1.1 })), coil, 0, 1.2, 0);
  const corona = createGlow(palette.moonGlass, 0.94);
  corona.position.set(0, 1.2, 0);
  coil.add(corona);
  part(new Mesh(new BoxGeometry(0.5, 0.42, 0.42), toon(0xffffff, { map: crateTexture('A7') })), root, -1.35, 0.21, 1.15);
  // Vent fan on the side wall (spins: the workshop is "on").
  const fan = new Group();
  fan.position.set(1.32, 1.35, -0.2);
  root.add(fan);
  for (let i = 0; i < 3; i++) {
    const blade = part(new Mesh(new BoxGeometry(0.03, 0.34, 0.08), ink), fan, 0, 0, 0, false);
    blade.rotation.x = (i / 3) * Math.PI * 2;
  }
  const glow = createGlow(palette.mustard, 1.6);
  glow.position.set(0.55, 1.35, 1.05);
  root.add(glow);
  return {
    root,
    update(elapsed: number) {
      fan.rotation.x = elapsed * 4;
      corona.material.opacity = 0.5 + 0.3 * Math.sin(4 * elapsed);
      glow.material.opacity = 0.55 + 0.1 * Math.sin(elapsed * 9) * Math.sin(elapsed * 2.3);
    },
  };
}

/** Pod layout shared with the farming rules (building-local, +Z = front). */
export const GREENHOUSE_PODS: readonly { x: number; z: number }[] = [
  { x: -1.2, z: 1.0 },
  { x: -0.4, z: 1.0 },
  { x: 0.4, z: 1.0 },
  { x: 1.2, z: 1.0 },
];
export const GREENHOUSE_SOIL_Y = 0.32;

/**
 * Anne's greenhouse (M12b): a low grow module with a warm grow-light window
 * and a solar fin, and four sealed glass growing pods in a row in front
 * (the plants themselves are added by the farming code).
 */
function greenhouse(): Prefab {
  const root = new Group();
  root.name = 'greenhouse';
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.5 });
  root.add(mapModel('greenhouse'));
  part(new Mesh(new BoxGeometry(2.24, 0.42, 0.06), lamp), root, 0, 1.1, -0.03, false);

  const frame = new Group();
  root.add(frame);
  const green = toon(palette.sprout, { emissive: palette.sprout, emissiveIntensity: 0.34 });
  for (const side of [-1, 1]) {
    const leaf = part(new Mesh(new SphereGeometry(1, 10, 8), green), frame, side * 0.135, 1.81 + side * 0.075, -0.087);
    leaf.scale.set(0.12, 0.22, 0.04);
    leaf.rotation.z = -side * 0.74;
  }
  mergeStaticMeshes(frame);
  // Glass domes over the pods (see-through, slightly tinted).
  const glass = new MeshToonMaterial({ color: palette.cream, transparent: true, opacity: 0.28, depthWrite: false });
  for (const pod of GREENHOUSE_PODS) {
    const dome = part(new Mesh(new SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass), root, pod.x, 0.28, pod.z, false);
    dome.renderOrder = 2;
  }
  const glow = createGlow(palette.mustard, 2.2);
  glow.position.set(0, 1.1, 0.2);
  root.add(glow);
  return {
    root,
    update(elapsed: number) {
      glow.material.opacity = 0.5 + 0.08 * Math.sin(elapsed * 1.3);
    },
  };
}

/**
 * The canteen (card 2): a long patched module with round lit portholes and a
 * serving hatch, a kitchen vent on the roof, and a table with two benches out
 * front — the first place on the Moon built for sitting down together.
 */
function canteen(): Prefab {
  const root = new Group();
  root.name = 'canteen';
  const cream = toon(palette.cream);
  const petrol = toon(palette.petrol);
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 });
  root.add(mapModel('canteen'));
  // Lit from inside: two portholes and the serving hatch.
  for (const x of [-0.95, 0.95]) part(new Mesh(new CylinderGeometry(0.22, 0.22, 0.04, 14), lamp), root, x, 1.05, 0.31, false).rotation.x = Math.PI / 2;
  part(new Mesh(new BoxGeometry(0.84, 0.56, 0.05), lamp), root, 0, 1.05, 0.3, false);
  const puff = createGlow(palette.cream, 0.9);
  puff.position.set(0.8, 3.0, -0.6);
  root.add(puff);
  // The five mugs at the end of the LUNA-3 radio story, in suit colours.
  const mugs = new Group();
  root.add(mugs);
  const cups = [palette.petrol, palette.mustard, palette.inkSoft, palette.orangeDark, palette.orange];
  cups.forEach((color, i) => {
    const x = i < 3 ? (i - 1) * 0.49 : (i - 3.5) * 0.75;
    const z = i < 3 ? 1.14 : 1.46;
    const material = toon(color);
    part(new Mesh(new CylinderGeometry(0.078, 0.066, 0.15, 10), material), mugs, x, 0.815, z);
    part(new Mesh(new TorusGeometry(0.045, 0.014, 5, 10), material), mugs, x + (i < 3 ? 0.084 : -0.084), 0.82, z);
    part(new Mesh(new TorusGeometry(0.073, 0.01, 5, 10), cream), mugs, x, 0.89, z).rotation.x = Math.PI / 2;
    // Outdoor table: sockets, pressure lids and a suit drinking valve.
    part(new Mesh(new CylinderGeometry(0.092, 0.099, 0.028, 10), petrol), mugs, x, 0.75, z);
    part(new Mesh(new CylinderGeometry(0.061, 0.078, 0.04, 10), cream), mugs, x, 0.91, z);
    part(new Mesh(new CylinderGeometry(0.023, 0.027, 0.044, 8), material), mugs, x - 0.026, 0.947, z);
  });
  mergeStaticMeshes(mugs);
  const glow = createGlow(palette.mustard, 2.0);
  glow.position.set(0, 1.05, 0.55);
  root.add(glow);
  return {
    root,
    update(elapsed: number) {
      // Steam rises and fades from the vent, over and over.
      const k = (elapsed * 0.4) % 1;
      puff.position.y = 2.85 + k * 0.9;
      puff.material.opacity = 0.5 * (1 - k);
      puff.scale.setScalar(0.6 + k * 0.9);
      glow.material.opacity = 0.5 + 0.06 * Math.sin(elapsed * 1.7);
    },
  };
}

const factories: Readonly<Record<PrefabId, () => Prefab>> = {
  'relay-tower': relayTower,
  workshop,
  greenhouse,
  canteen,
};

export function createPrefab(id: PrefabId): Prefab {
  const prefab = factories[id]();
  // Whatever stands still becomes one mesh per material (23/12: four buildings cost 120 draw calls).
  mergeStaticMeshes(prefab.root);
  return prefab;
}
