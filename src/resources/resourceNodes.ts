import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import type { ResourceKind } from './resourceDefinitions.ts';

/** A collectible placed in the world (pure data, stable id). */
export interface ResourceNode {
  readonly id: string;
  readonly kind: ResourceKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Initial quantity; the remaining amount lives in GameState. */
  readonly quantity: number;
  /** Random-looking but deterministic yaw for visual variety. */
  readonly yaw: number;
}

export function createResourceNodes(): ResourceNode[] {
  const w = worldData.wreck;
  const dirX = Math.sin(w.heading);
  const dirZ = Math.cos(w.heading);
  const nodes: ResourceNode[] = [];

  worldData.scrapNodes.forEach((n, i) => {
    const x = w.x + dirX * n.along + dirZ * n.side;
    const z = w.z + dirZ * n.along - dirX * n.side;
    nodes.push({ id: n.id, kind: 'resource-scrap', x, y: terrainHeight(x, z), z, quantity: n.quantity, yaw: i * 2.1 });
  });
  worldData.outerScrapNodes.forEach((n, i) => {
    nodes.push({ id: n.id, kind: 'resource-scrap', x: n.x, y: terrainHeight(n.x, n.z), z: n.z, quantity: n.quantity, yaw: i * 2.7 });
  });
  worldData.regolithNodes.forEach((n, i) => {
    nodes.push({ id: n.id, kind: 'resource-regolith', x: n.x, y: terrainHeight(n.x, n.z), z: n.z, quantity: n.quantity, yaw: i * 1.7 });
  });
  return nodes;
}
