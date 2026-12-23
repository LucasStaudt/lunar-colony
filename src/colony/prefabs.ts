import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshToonMaterial, type Object3D, SphereGeometry, type Sprite, TorusGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { crateTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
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
 * Relay tower (ART_BIBLE §3, §6): tripod of patched struts, stencilled
 * cabinet, tall mast with a dish and a slow mustard beacon — a landmark that
 * reads from across the crater.
 */
function relayTower(): Prefab {
  const root = new Group();
  root.name = 'relay-tower';
  const metal = toon(palette.metal);
  const cream = toon(palette.cream);
  const orange = toon(palette.orange);
  const ink = toon(palette.inkSoft);
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.6 });

  // Tripod legs leaning in to the mast
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = part(new Mesh(new CylinderGeometry(0.06, 0.09, 3.3, 6), metal), root, Math.sin(a) * 0.75, 1.55, Math.cos(a) * 0.75);
    // Lean each strut so its top meets the mast.
    leg.rotation.set(-Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
    part(new Mesh(new BoxGeometry(0.3, 0.08, 0.3), ink), root, Math.sin(a) * 1.25, 0.04, Math.cos(a) * 1.25);
  }
  // Equipment cabinet with stencil
  part(new Mesh(new BoxGeometry(1.1, 1.0, 0.8), toon(0xffffff, { map: crateTexture('RL-01') })), root, 0, 0.55, 0.15);
  part(new Mesh(new BoxGeometry(1.14, 0.08, 0.84), ink), root, 0, 1.08, 0.15, false);
  // Mast with orange bands
  part(new Mesh(new CylinderGeometry(0.09, 0.13, 5.6, 8), cream), root, 0, 4.0, 0);
  for (const y of [2.4, 4.2, 6.0]) part(new Mesh(new TorusGeometry(0.13, 0.04, 5, 12), orange), root, 0, y, 0, false).rotation.x = Math.PI / 2;
  // Cross arm + dish
  part(new Mesh(new BoxGeometry(1.6, 0.07, 0.07), metal), root, 0, 5.4, 0);
  const dish = part(new Mesh(new SphereGeometry(0.75, 14, 6, 0, Math.PI * 2, 0, Math.PI / 3), cream), root, 0.6, 5.0, 0.25);
  dish.rotation.set(-1.0, 0, -0.4);
  part(new Mesh(new CylinderGeometry(0.02, 0.02, 1.2, 4), metal), root, -0.7, 6.0, 0);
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
  const cream = toon(palette.cream);
  const shade = toon(palette.creamShade);
  const petrol = toon(palette.petrol);
  const orange = toon(palette.orange);
  const metal = toon(palette.metal);
  const ink = toon(palette.inkSoft);
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 });

  part(new Mesh(new BoxGeometry(2.6, 2.0, 2.0), cream), root, 0, 1.0, -0.15);
  part(new Mesh(new BoxGeometry(2.62, 0.22, 2.02), petrol), root, 0, 0.6, -0.15);
  const roof = part(new Mesh(new BoxGeometry(2.8, 0.14, 2.3), orange), root, 0, 2.1, -0.15);
  roof.rotation.x = -0.08;
  // Door and a lit window on the front (+Z).
  part(new Mesh(new BoxGeometry(0.75, 1.45, 0.06), ink), root, -0.6, 0.78, 0.86);
  part(new Mesh(new BoxGeometry(0.7, 0.45, 0.06), lamp), root, 0.55, 1.35, 0.86, false);
  part(new Mesh(new BoxGeometry(0.82, 0.08, 0.1), shade), root, 0.55, 1.1, 0.88);
  const sign = new Group();
  sign.position.set(-0.54, 2.65, 0.8);
  sign.rotation.z = -0.64;
  root.add(sign);
  part(new Mesh(new BoxGeometry(0.14, 1.14, 0.12), ink), sign, 0, 0, 0);
  part(new Mesh(new BoxGeometry(0.68, 0.26, 0.2), toon(palette.mustard)), sign, 0, 0.45, 0);
  part(new Mesh(new BoxGeometry(0.17, 0.36, 0.15), orange), sign, 0, -0.33, 0);
  mergeStaticMeshes(sign);
  // Roof crane with a hook.
  part(new Mesh(new CylinderGeometry(0.06, 0.08, 1.0, 6), metal), root, 1.0, 2.65, -0.8);
  const arm = part(new Mesh(new BoxGeometry(0.08, 0.08, 1.6), metal), root, 1.0, 3.1, -0.2);
  arm.rotation.x = 0.15;
  part(new Mesh(new CylinderGeometry(0.008, 0.008, 0.8, 4), ink), root, 1.0, 2.6, 0.5, false);
  part(new Mesh(new TorusGeometry(0.07, 0.02, 4, 10, Math.PI * 1.4), metal), root, 1.0, 2.15, 0.5, false);
  // Gagarin discharge coil: the grounded copper winding starts with the workshop.
  const coil = new Group();
  coil.position.set(-1.02, 2.03, -0.85);
  root.add(coil);
  part(new Mesh(new CylinderGeometry(0.085, 0.16, 1.25, 8), petrol), coil, 0, 0.55, 0);
  for (let j = 0; j < 5; j++) {
    const ring = part(new Mesh(new TorusGeometry(0.19, 0.035, 5, 12), orange), coil, 0, 0.38 + 0.14 * j, 0);
    ring.rotation.x = Math.PI / 2;
  }
  part(new Mesh(new SphereGeometry(0.13, 10, 6), toon(palette.moonGlass, { emissive: palette.moonGlass, emissiveIntensity: 1.1 })), coil, 0, 1.2, 0);
  mergeStaticMeshes(coil);
  const corona = createGlow(palette.moonGlass, 0.94);
  corona.position.set(0, 1.2, 0);
  coil.add(corona);
  // Workbench outside, with a vise and a crate.
  part(new Mesh(new BoxGeometry(1.2, 0.08, 0.55), metal), root, 0.6, 0.85, 1.35);
  for (const x of [0.1, 1.1]) part(new Mesh(new BoxGeometry(0.06, 0.85, 0.5), ink), root, x, 0.42, 1.35);
  part(new Mesh(new BoxGeometry(0.2, 0.16, 0.16), orange), root, 0.95, 0.97, 1.3);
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
  const cream = toon(palette.cream);
  const petrol = toon(palette.petrol);
  const metal = toon(palette.metal);
  const soil = toon(palette.regolithShadow);
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.5 });

  // Grow module.
  part(new Mesh(new BoxGeometry(2.6, 1.5, 1.4), cream), root, 0, 0.75, -0.75);
  part(new Mesh(new BoxGeometry(2.62, 0.18, 1.42), petrol), root, 0, 0.42, -0.75);
  part(new Mesh(new BoxGeometry(2.2, 0.4, 0.06), lamp), root, 0, 1.1, -0.03, false);
  const fin = part(new Mesh(new BoxGeometry(2.4, 0.05, 1.0), petrol), root, 0, 2.05, -0.9);
  fin.rotation.x = -0.45;
  part(new Mesh(new CylinderGeometry(0.05, 0.05, 0.6, 6), metal), root, 0, 1.75, -0.9);

  const frame = new Group();
  root.add(frame);
  part(new Mesh(new BoxGeometry(1.04, 0.68, 0.12), petrol), frame, 0, 1.82, -0.17);
  const green = toon(palette.sprout, { emissive: palette.sprout, emissiveIntensity: 0.34 });
  for (const side of [-1, 1]) {
    const leaf = part(new Mesh(new SphereGeometry(1, 10, 8), green), frame, side * 0.135, 1.81 + side * 0.075, -0.087);
    leaf.scale.set(0.12, 0.22, 0.04);
    leaf.rotation.z = -side * 0.74;
  }
  for (const pod of GREENHOUSE_PODS) {
    part(new Mesh(new TorusGeometry(0.383, 0.03, 5, 16, Math.PI), petrol), frame, pod.x, 0.51, pod.z);
    for (const s of [-1, 1]) {
      part(new Mesh(new CylinderGeometry(0.03, 0.03, 0.51, 5), petrol), frame, pod.x + s * 0.383, 0.255, pod.z);
    }
  }
  mergeStaticMeshes(frame);
  // Pods: metal base, soil disc, glass dome (see-through, slightly tinted).
  const glass = new MeshToonMaterial({ color: palette.cream, transparent: true, opacity: 0.28, depthWrite: false });
  for (const pod of GREENHOUSE_PODS) {
    part(new Mesh(new CylinderGeometry(0.34, 0.38, 0.28, 16), metal), root, pod.x, 0.14, pod.z);
    part(new Mesh(new CylinderGeometry(0.3, 0.3, 0.04, 16), soil), root, pod.x, GREENHOUSE_SOIL_Y - 0.02, pod.z, false);
    const dome = part(new Mesh(new SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass), root, pod.x, 0.28, pod.z, false);
    dome.renderOrder = 2;
    // Feed pipe from the module.
    part(new Mesh(new BoxGeometry(0.06, 0.06, 0.5), metal), root, pod.x, 0.1, pod.z - 0.55, false);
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
  const shade = toon(palette.creamShade);
  const petrol = toon(palette.petrol);
  const orange = toon(palette.orange);
  const metal = toon(palette.metal);
  const ink = toon(palette.inkSoft);
  const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 });

  // Module: a box with a rounded (half-cylinder) roof.
  part(new Mesh(new BoxGeometry(2.8, 1.5, 1.7), cream), root, 0, 0.75, -0.55);
  part(new Mesh(new BoxGeometry(2.82, 0.2, 1.72), petrol), root, 0, 0.45, -0.55);
  const roof = part(new Mesh(new CylinderGeometry(0.86, 0.86, 2.8, 14, 1, false, 0, Math.PI), orange), root, 0, 1.5, -0.55);
  roof.rotation.z = Math.PI / 2;
  const awning = new Group();
  root.add(awning);
  for (let j = 0; j < 6; j++) {
    const fabric = j % 2 === 0 ? cream : orange;
    part(new Mesh(new BoxGeometry(0.34, 0.075, 0.64), fabric), awning, (j - 2.5) * 0.34, 1.44, 0.585).rotation.x = 0.28;
    part(new Mesh(new BoxGeometry(0.34, 0.12, 0.04), fabric), awning, (j - 2.5) * 0.34, 1.31, 0.882);
  }
  mergeStaticMeshes(awning);
  // Round portholes, lit from inside.
  for (const x of [-0.95, 0.95]) {
    const ring = part(new Mesh(new TorusGeometry(0.22, 0.05, 6, 14), metal), root, x, 1.05, 0.31, false);
    ring.rotation.y = 0;
    part(new Mesh(new CylinderGeometry(0.2, 0.2, 0.04, 14), lamp), root, x, 1.05, 0.3, false).rotation.x = Math.PI / 2;
  }
  // Serving hatch in the middle, with a little counter.
  part(new Mesh(new BoxGeometry(0.8, 0.5, 0.05), lamp), root, 0, 1.05, 0.31, false);
  part(new Mesh(new BoxGeometry(0.95, 0.07, 0.28), shade), root, 0, 0.78, 0.42);
  // Kitchen vent on the roof (it steams: the kitchen is on).
  part(new Mesh(new CylinderGeometry(0.12, 0.14, 0.5, 8), metal), root, 0.8, 2.45, -0.6);
  part(new Mesh(new CylinderGeometry(0.2, 0.2, 0.06, 8), ink), root, 0.8, 2.72, -0.6);
  const puff = createGlow(palette.cream, 0.9);
  puff.position.set(0.8, 3.0, -0.6);
  root.add(puff);
  // Table and two benches out front.
  part(new Mesh(new BoxGeometry(1.5, 0.08, 0.6), metal), root, 0, 0.7, 1.3);
  for (const x of [-0.6, 0.6]) part(new Mesh(new BoxGeometry(0.07, 0.68, 0.5), ink), root, x, 0.34, 1.3);
  for (const z of [0.82, 1.78]) {
    part(new Mesh(new BoxGeometry(1.4, 0.07, 0.26), petrol), root, 0, 0.42, z);
    for (const x of [-0.55, 0.55]) part(new Mesh(new BoxGeometry(0.06, 0.4, 0.2), ink), root, x, 0.2, z);
  }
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
