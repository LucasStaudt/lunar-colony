import type { CapsuleCollider, ColumnCollider } from './collision.ts';
import { capsuleCollider } from './collision.ts';
import type { PropDef } from './LooseProps.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * Resolved (world-space) layout of the ARCA-7 story beats. Pure data shared
 * by visuals, collision and interaction.
 */

/** Wreck-local (along heading, side to the right) → world XZ. */
export function wreckLocal(along: number, side: number): { x: number; z: number } {
  const w = worldData.wreck;
  const dx = Math.sin(w.heading);
  const dz = Math.cos(w.heading);
  return { x: w.x + dx * along + dz * side, z: w.z + dz * along - dx * side };
}

export interface CargoLayout {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Door faces local +Z; yaw points it back towards the base. */
  readonly yaw: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  /** Where the player stands to use the door / rack. */
  readonly doorX: number;
  readonly doorZ: number;
}

export function cargoLayout(): CargoLayout {
  const c = worldData.arca7.cargo;
  const p = wreckLocal(c.along, c.side);
  const yaw = worldData.wreck.heading + Math.PI;
  const y = Math.max(terrainHeight(p.x, p.z), terrainHeight(p.x + 1.4, p.z), terrainHeight(p.x - 1.4, p.z)) - 0.15;
  const doorOffset = c.width / 2 + 0.6;
  return {
    id: c.id,
    x: p.x,
    y,
    z: p.z,
    yaw,
    length: c.length,
    width: c.width,
    height: c.height,
    doorX: p.x + Math.sin(yaw) * doorOffset,
    doorZ: p.z + Math.cos(yaw) * doorOffset,
  };
}

/** Container collision: one horizontal capsule along its length. */
export function cargoColliders(l: CargoLayout): CapsuleCollider[] {
  const half = l.length / 2 - l.width / 2 + 0.2;
  const ax = Math.cos(l.yaw);
  const az = -Math.sin(l.yaw);
  const y = l.y + l.height / 2;
  return [capsuleCollider('arca7-cargo', { x: l.x - ax * half, y, z: l.z - az * half }, { x: l.x + ax * half, y, z: l.z + az * half }, l.width / 2 + 0.05)];
}

export interface MesaLayout extends ColumnCollider {
  /** Lowest ground around the base (for the visual skirt). */
  readonly baseY: number;
}

export function mesaLayout(): MesaLayout {
  const m = worldData.arca7.mesa;
  const p = wreckLocal(m.along, m.side);
  let maxG = Number.NEGATIVE_INFINITY;
  let minG = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const g = terrainHeight(p.x + Math.cos(t) * (m.radius + 0.5), p.z + Math.sin(t) * (m.radius + 0.5));
    maxG = Math.max(maxG, g);
    minG = Math.min(minG, g);
  }
  return { id: m.id, x: p.x, z: p.z, radius: m.radius, top: maxG + m.heightAboveGround, baseY: minG };
}

/** Camera-only approximation of the mesa so the boom pulls in at its walls. */
export function mesaCameraCollider(m: MesaLayout): CapsuleCollider {
  return capsuleCollider(`${m.id}-camera`, { x: m.x, y: m.baseY - 6, z: m.z }, { x: m.x, y: m.top - m.radius, z: m.z }, m.radius);
}

/** Loose props in world XZ (some are placed relative to the wreck). */
export function loosePropDefs(): PropDef[] {
  return worldData.looseProps.map((d) => {
    const p = 'along' in d ? wreckLocal(d.along, d.side) : { x: d.worldX, z: d.worldZ };
    return { id: d.id, x: p.x, z: p.z, radius: d.radius, ...('gas' in d ? { gas: d.gas } : {}) };
  });
}

/**
 * The rock can only be climbed from uphill: on the side facing ARCA-7 its wall
 * is over 9 m, twice what a pulse-jump reaches (23/12). Cadó's prints go round
 * it, from the cargo bay to the foot of the climb.
 */
export const mesaTrail: readonly (readonly [number, number])[] = [[-13.7, -36.6], [-13.2, -41], [-13.8, -46.5], [-15.6, -52], [-19.8, -54.2], [-24.2, -51.4]];
export const mesaFoot = { x: -24.4, z: -51.6 } as const;
const mesaCorner = { x: -16, z: -52.6 } as const;

/** Where the marker points: round the rock, then its foot, then the top. */
export function mesaAim(x: number, y: number, z: number): { x: number; z: number } {
  const m = mesaLayout();
  if (y > m.top - 3 || Math.hypot(x - mesaFoot.x, z - mesaFoot.z) < 3.4) return { x: m.x, z: m.z };
  const turn = Math.atan2(x - m.x, z - m.z) - Math.atan2(mesaFoot.x - m.x, mesaFoot.z - m.z);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 1.75 ? mesaFoot : mesaCorner;
}
