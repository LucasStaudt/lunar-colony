/**
 * Lumps the Glenn outcrop (the cave with the vein) is sculpted from. Read by
 * tools/blender only; the walls the player touches are in FieldEvents.
 */
export interface PocketSlab {
  readonly at: readonly [number, number, number];
  readonly size: readonly [number, number, number];
  readonly tilt: number;
}

export function pocketSlabs(): PocketSlab[] {
  const out: PocketSlab[] = [];
  const slab = (x: number, y: number, z: number, w: number, h: number, d: number, tilt: number): void => {
    out.push({ at: [x, y, z], size: [w, h, d], tilt });
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) slab(side * (2.65 + i * 0.12), 1, 2 - i * 2, 1.74, 3.95 - i * 0.21, 2.23, side * (0.2 - i * 0.15));
    for (let i = 0; i < 4; i++) slab(side * (3.5 + i * 0.48), 0.1, 1.8 - i * 1.35, 1.8, 2.7 - i * 0.44, 1.87, side * 0.37);
  }
  slab(0, 1, -3, 3.4, 3.8, 1.56, -0.12);
  slab(0, 4.1, 0, 4.35, 1.44, 4.5, 0.08);
  slab(-1.6, 3.52, 2.22, 1.69, 1.12, 1.34, -0.35);
  slab(1.91, 2.89, 2.19, 1.14, 1.61, 1.76, 0.39);
  slab(-2.7, 3.68, -0.82, 2.48, 1.72, 2.62, -0.47);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1, r = 0.14 + 0.41 * (0.5 + 0.5 * Math.sin(i * 2.45));
    slab(side * (1.62 + i * 0.18), -0.44, 3.85 + 0.74 * Math.sin(i), r, r * 1.36, r * 1.42, 0.43 * side);
  }
  return out;
}
