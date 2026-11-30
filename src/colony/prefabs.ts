import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshToonMaterial, type Object3D, SphereGeometry, type Sprite, TorusGeometry } from 'three';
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
 * Sally's workshop (M7): a small patched module with a lit window, a roof crane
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
  // Roof crane with a hook.
  part(new Mesh(new CylinderGeometry(0.06, 0.08, 1.0, 6), metal), root, 1.0, 2.65, -0.8);
  const arm = part(new Mesh(new BoxGeometry(0.08, 0.08, 1.6), metal), root, 1.0, 3.1, -0.2);
  arm.rotation.x = 0.15;
  part(new Mesh(new CylinderGeometry(0.008, 0.008, 0.8, 4), ink), root, 1.0, 2.6, 0.5, false);
  part(new Mesh(new TorusGeometry(0.07, 0.02, 4, 10, Math.PI * 1.4), metal), root, 1.0, 2.15, 0.5, false);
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
 * Mae's greenhouse (M12b): a low grow module with a warm grow-light window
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

const factories: Readonly<Record<PrefabId, () => Prefab>> = {
  'relay-tower': relayTower,
  workshop,
  greenhouse,
};

export function createPrefab(id: PrefabId): Prefab {
  return factories[id]();
}
