/**
 * Static collision shapes as pure data. A capsule is a segment A→B with a
 * radius; a sphere is a capsule with A = B. Enough for rocks, hull sections,
 * habitat modules and poles without a physics engine.
 */
export interface CapsuleCollider {
  readonly id: string;
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly radius: number;
  /** Horizontal bounds (inflated by radius) for cheap rejection. */
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * Collider whose sphere moves every step (loose props). Same shape as a
 * CapsuleCollider so player and camera handle it with no special case.
 */
export interface MovingSphereCollider {
  id: string;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function movingSphereCollider(id: string, radius: number): MovingSphereCollider {
  return { id, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, radius, minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
}

export function moveSphereCollider(c: MovingSphereCollider, x: number, y: number, z: number): void {
  c.ax = c.bx = x;
  c.ay = c.by = y;
  c.az = c.bz = z;
  c.minX = x - c.radius;
  c.maxX = x + c.radius;
  c.minZ = z - c.radius;
  c.maxZ = z + c.radius;
}

/** The same, for a long body lying along `yaw` (the parked rover). */
export function moveLongCollider(c: MovingSphereCollider, x: number, y: number, z: number, yaw: number, half: number): void {
  const dx = Math.sin(yaw) * half;
  const dz = Math.cos(yaw) * half;
  c.ax = x - dx;
  c.az = z - dz;
  c.bx = x + dx;
  c.bz = z + dz;
  c.ay = c.by = y;
  c.minX = x - Math.abs(dx) - c.radius;
  c.maxX = x + Math.abs(dx) + c.radius;
  c.minZ = z - Math.abs(dz) - c.radius;
  c.maxZ = z + Math.abs(dz) + c.radius;
}

/**
 * Flat-topped vertical column (e.g. a rock mesa). Capsules have round tops,
 * which would make standing near the edge sink; columns are flat.
 */
export interface ColumnCollider {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly top: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export function capsuleCollider(id: string, a: Readonly<Point3>, b: Readonly<Point3>, radius: number): CapsuleCollider {
  return {
    id,
    ax: a.x,
    ay: a.y,
    az: a.z,
    bx: b.x,
    by: b.y,
    bz: b.z,
    radius,
    minX: Math.min(a.x, b.x) - radius,
    maxX: Math.max(a.x, b.x) + radius,
    minZ: Math.min(a.z, b.z) - radius,
    maxZ: Math.max(a.z, b.z) + radius,
  };
}

export function sphereCollider(id: string, center: Readonly<Point3>, radius: number): CapsuleCollider {
  return capsuleCollider(id, center, center, radius);
}

/** Writes the point of the collider's segment closest to (px, py, pz) into `out`. */
export function closestPointOnCollider(c: CapsuleCollider, px: number, py: number, pz: number, out: Point3): void {
  const dx = c.bx - c.ax;
  const dy = c.by - c.ay;
  const dz = c.bz - c.az;
  const lenSq = dx * dx + dy * dy + dz * dz;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - c.ax) * dx + (py - c.ay) * dy + (pz - c.az) * dz) / lenSq;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
  }
  out.x = c.ax + dx * t;
  out.y = c.ay + dy * t;
  out.z = c.az + dz * t;
}

const scratch: Point3 = { x: 0, y: 0, z: 0 };

/**
 * Pushes a sphere out of static colliders and reflects part of its velocity.
 * Used by loose props. `skip` excludes the prop's own collider.
 */
export function resolveSphere(p: Point3, v: Point3, r: number, colliders: readonly CapsuleCollider[], skip: CapsuleCollider | null, bounce: number): boolean {
  let hit = false;
  for (const c of colliders) {
    if (c === skip) continue;
    if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r) continue;
    closestPointOnCollider(c, p.x, p.y, p.z, scratch);
    const dx = p.x - scratch.x;
    const dy = p.y - scratch.y;
    const dz = p.z - scratch.z;
    const minDist = c.radius + r;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq >= minDist * minDist) continue;
    const dist = Math.sqrt(distSq) || 0.0001;
    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;
    const push = minDist - dist;
    p.x += nx * push;
    p.y += ny * push;
    p.z += nz * push;
    const into = v.x * nx + v.y * ny + v.z * nz;
    if (into < 0) {
      v.x -= (1 + bounce) * into * nx;
      v.y -= (1 + bounce) * into * ny;
      v.z -= (1 + bounce) * into * nz;
    }
    hit = true;
  }
  return hit;
}

/** True if a sphere at (x, y, z) with radius r overlaps any collider. */
export function overlapsAny(x: number, y: number, z: number, r: number, colliders: readonly CapsuleCollider[]): boolean {
  for (const c of colliders) {
    if (x < c.minX - r || x > c.maxX + r || z < c.minZ - r || z > c.maxZ + r) continue;
    closestPointOnCollider(c, x, y, z, scratch);
    const dx = x - scratch.x;
    const dy = y - scratch.y;
    const dz = z - scratch.z;
    const minDist = c.radius + r;
    if (dx * dx + dy * dy + dz * dz < minDist * minDist) return true;
  }
  return false;
}
