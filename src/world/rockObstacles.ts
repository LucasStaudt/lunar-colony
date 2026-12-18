import { createRandom } from '../utils/math.ts';
import { type CapsuleCollider, sphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { type RockDef, worldData } from './worldData.ts';

/** A rock resolved into world space (pure data). */
export interface RockInstance {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

function isInClearZone(x: number, z: number, margin: number): boolean {
  return worldData.scatter.clearZones.some((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius + margin);
}

function scatterRocks(): RockDef[] {
  const { seed, count, minRadius, maxRadius } = worldData.scatter;
  const random = createRandom(seed);
  const rocks: RockDef[] = [];
  const maxDistance = worldData.boundsRadius - 4;
  for (let i = 0; rocks.length < count && i < count * 20; i++) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * maxDistance;
    const radius = minRadius + random() * random() * (maxRadius - minRadius);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (isInClearZone(x, z, radius)) continue;
    rocks.push({ id: `rock-scatter-${String(rocks.length).padStart(2, '0')}`, x, z, radius });
  }
  return rocks;
}

/** Distance from the Komarov Pass centre line (∞ outside its length). */
export function passSideDistance(x: number, z: number): number {
  const p = worldData.pass;
  const along = x * p.dirX + z * p.dirZ;
  if (along < p.inner - 4 || along > p.outer + 4) return Infinity;
  return Math.abs(x * p.dirZ - z * p.dirX);
}

function scatterOuterRocks(): RockDef[] {
  const { seed, count, minRadius, maxRadius, from, to, clearZones } = worldData.outerScatter;
  const random = createRandom(seed);
  const rocks: RockDef[] = [];
  for (let i = 0; rocks.length < count && i < count * 20; i++) {
    const angle = random() * Math.PI * 2;
    const distance = from + Math.sqrt(random()) * (to - from);
    const radius = minRadius + random() * random() * (maxRadius - minRadius);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (passSideDistance(x, z) < worldData.pass.width + radius) continue;
    if (clearZones.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + radius)) continue;
    rocks.push({ id: `rock-outer-${String(rocks.length).padStart(2, '0')}`, x, z, radius });
  }
  return rocks;
}

/** Resolves rock definitions into world-space instances, partly buried. */
export function createRocks(): RockInstance[] {
  const defs: RockDef[] = [...worldData.landmarkRocks, ...scatterRocks().filter((r) => Math.hypot(r.x+15,r.z-24)>16+r.radius && passSideDistance(r.x, r.z) > worldData.pass.width * 0.6 + r.radius), ...scatterOuterRocks()];
  return defs.map((rock) => ({
    id: rock.id,
    x: rock.x,
    y: terrainHeight(rock.x, rock.z) + rock.radius * 0.3,
    z: rock.z,
    radius: rock.radius,
  }));
}

/** Collision is slightly smaller than the faceted visual. */
export function rockColliders(rocks: readonly RockInstance[]): CapsuleCollider[] {
  return rocks.map((rock) => sphereCollider(rock.id, rock, rock.radius * 0.88));
}
