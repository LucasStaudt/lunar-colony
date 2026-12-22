import { type CapsuleCollider, capsuleCollider, type Point3, sphereCollider } from './collision.ts';
import { basePadY, terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * Pure layouts of handmade structures, shared by visuals (Three.js) and
 * collision. Local +Z is the structure's "front".
 */

/** Rotates a local (x, z) offset by `yaw` and adds an origin. */
function toWorld(originX: number, originZ: number, yaw: number, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: originX + lx * c + lz * s, z: originZ - lx * s + lz * c };
}

/** Unit direction for a yaw/pitch pair (pitch > 0 points up). */
function direction(yaw: number, pitch: number): Point3 {
  const cp = Math.cos(pitch);
  return { x: cp * Math.sin(yaw), y: Math.sin(pitch), z: cp * Math.cos(yaw) };
}

// ---------------------------------------------------------------- Base

export const baseLayout = {
  sign:{x:2.4,z:6.1,yaw:-.15},
  flag:{x:-4.6,z:4.2},
  habitat: { radius: 2.6, wallHeight: 2.4 },
  solarPanels: [
    { id: 'solar-01', x: -5.2, z: -1.6, broken: false },
    { id: 'solar-02', x: -5.2, z: 1.8, broken: true },
  ],
  solarPanel: { width: 3, depth: 1.6, poleHeight: 1.6 },
  antenna: { id: 'antenna-01', x: 3.4, z: -2.6, height: 10.5 },
  crates: [
    { id: 'crate-01', x: 3.6, z: 2.4, size: 0.9 },
    { id: 'crate-02', x: 4.4, z: 3.5, size: 0.7 },
    { id: 'crate-03', x: 4.5, z: 2.3, size: 0.6 },
  ],
} as const;

/**
 * A solar panel: thin pole + the board along its 3 m width (the board is what
 * you bump into). The fallen one is a slab leaning on the ground; once Cado
 * stands it up (M7) Game swaps in the upright version (same id prefix).
 */
export function solarPanelColliders(panelId: string, broken: boolean): CapsuleCollider[] {
  const panel = baseLayout.solarPanels.find((p) => p.id === panelId);
  if (!panel) return [];
  const b = worldData.base;
  const y = basePadY();
  const sp = baseLayout.solarPanel;
  const at = (lx: number, lz: number) => toWorld(b.x, b.z, b.yaw, lx, lz);
  const pole = at(panel.x, panel.z);
  const top = broken ? 0.6 : sp.poleHeight;
  const r = broken ? 0.55 : 0.42;
  const boardY = broken ? y + 0.55 : y + sp.poleHeight + 0.05;
  const half = sp.width / 2 - r * 0.6;
  const e1 = at(panel.x, panel.z - half);
  const e2 = at(panel.x, panel.z + half);
  return [
    capsuleCollider(`base-${panel.id}-pole`, { x: pole.x, y, z: pole.z }, { x: pole.x, y: y + top, z: pole.z }, 0.15),
    capsuleCollider(`base-${panel.id}-board`, { x: e1.x, y: boardY, z: e1.z }, { x: e2.x, y: boardY, z: e2.z }, r),
  ];
}

/** In front of the habitat door (where you go in to sleep). */
export function habitatDoor(): { x: number; z: number } {
  const b = worldData.base;
  return toWorld(b.x, b.z, b.yaw, 0, baseLayout.habitat.radius + 1);
}

export function baseColliders(): CapsuleCollider[] {
  const b = worldData.base;
  const y = basePadY();
  const at = (lx: number, lz: number) => toWorld(b.x, b.z, b.yaw, lx, lz);
  const colliders: CapsuleCollider[] = [];

  const h = baseLayout.habitat;
  const hab = at(0, 0);
  // Vertical capsule: the round top matches the dome.
  colliders.push(capsuleCollider('base-habitat', { x: hab.x, y: y - h.radius, z: hab.z }, { x: hab.x, y: y + h.wallHeight, z: hab.z }, h.radius));

  for (const panel of baseLayout.solarPanels) colliders.push(...solarPanelColliders(panel.id, panel.broken));

  const sign=baseLayout.sign, pole=at(sign.x,sign.z);
  const end=(offset:number)=>({...at(sign.x+Math.sin(sign.yaw)*offset,sign.z+Math.cos(sign.yaw)*offset),y:y+1.45});
  const flag=at(baseLayout.flag.x,baseLayout.flag.z);
  colliders.push(
    capsuleCollider('base-sign-post',{...pole,y},{...pole,y:y+1.65},.09),
    capsuleCollider('base-sign-board',end(-.5),end(.6),.145),
    capsuleCollider('base-flag-pole',{...flag,y},{...at(baseLayout.flag.x-.16,baseLayout.flag.z),y:y+3.2},.08)
  );
  const ant = at(baseLayout.antenna.x, baseLayout.antenna.z);
  colliders.push(capsuleCollider('base-antenna', { x: ant.x, y, z: ant.z }, { x: ant.x, y: y + baseLayout.antenna.height, z: ant.z }, 0.15));

  for (const crate of baseLayout.crates) {
    const p = at(crate.x, crate.z);
    colliders.push(sphereCollider(`base-${crate.id}`, { x: p.x, y: y + crate.size * 0.45, z: p.z }, crate.size * 0.6));
  }
  return colliders;
}

// ---------------------------------------------------------------- Wreck

interface WreckSectionDef {
  id: string;
  /** Local offset from the wreck origin. */
  x: number;
  z: number;
  yawOffset: number;
  pitch: number;
  roll: number;
  length: number;
  radius: number;
  /** How much of the radius sits below ground (0..1). */
  burial: number;
}

export const wreckLayout = {
  sections: [
    { id: 'hull-front', x: 0, z: 2, yawOffset: 0.08, pitch: 0.16, roll: 0.35, length: 11, radius: 2.2, burial: 0.45 },
    { id: 'hull-rear', x: 1.8, z: -10.5, yawOffset: 0.5, pitch: -0.06, roll: -0.6, length: 9, radius: 2.2, burial: 0.35 },
  ] satisfies WreckSectionDef[],
  noseLength: 3.4,
  debris: { seed: 99, count: 22, startZ: -15, endZ: -34, spread: 4 },
} as const;

export interface ResolvedSection {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  length: number;
  radius: number;
  /** World-space endpoints of the hull axis: back (A) and front (B). */
  back: Point3;
  front: Point3;
}

export function resolveWreckSections(): ResolvedSection[] {
  const w = worldData.wreck;
  return wreckLayout.sections.map((s) => {
    const p = toWorld(w.x, w.z, w.heading, s.x, s.z);
    const y = terrainHeight(p.x, p.z) + s.radius * (1 - s.burial * 2) + 0.2;
    const yaw = w.heading + s.yawOffset;
    const d = direction(yaw, s.pitch);
    const half = s.length / 2;
    return {
      id: s.id,
      x: p.x,
      y,
      z: p.z,
      yaw,
      pitch: s.pitch,
      roll: s.roll,
      length: s.length,
      radius: s.radius,
      back: { x: p.x - d.x * half, y: y - d.y * half, z: p.z - d.z * half },
      front: { x: p.x + d.x * half, y: y + d.y * half, z: p.z + d.z * half },
    };
  });
}

export function wreckColliders(sections: readonly ResolvedSection[]): CapsuleCollider[] {
  const colliders: CapsuleCollider[] = [];
  for (const s of sections) {
    colliders.push(capsuleCollider(`wreck-${s.id}`, s.back, s.front, s.radius * 0.95));
  }
  // Nose cone on the front section.
  const front = sections[0];
  if (front) {
    const d = direction(front.yaw, front.pitch);
    const tip = { x: front.front.x + d.x * 1.6, y: front.front.y + d.y * 1.6, z: front.front.z + d.z * 1.6 };
    colliders.push(capsuleCollider('wreck-nose', front.front, tip, 1.3));
  }
  // Engine block at the back of the rear section.
  const rear = sections[1];
  if (rear) colliders.push(sphereCollider('wreck-engines', rear.back, 1.9));
  return colliders;
}
