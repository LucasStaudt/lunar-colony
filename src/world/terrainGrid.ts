/**
 * A height function baked on a square grid. `at` interpolates the same two
 * triangles per cell that the mesh draws, so feet never float or sink on
 * steep walls. Baked on first use: planets nobody visits cost nothing.
 */
export function terrainGrid(half: number, cells: number, height: (x: number, z: number) => number) {
  const side = cells + 1, step = (2 * half) / cells;
  let data: Float32Array | undefined;
  const bake = (): Float32Array => {
    if (!data) {
      data = new Float32Array(side * side);
      for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) data[j * side + i] = height(-half + i * step, -half + j * step);
    }
    return data;
  };
  return {
    step,
    side,
    vertex: (i: number, j: number): number => bake()[j * side + i]!,
    at(x: number, z: number): number {
      const d = bake();
      const u = Math.min(cells - 0.0001, Math.max(0, (x + half) / step)), v = Math.min(cells - 0.0001, Math.max(0, (z + half) / step));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * side + i;
      const h00 = d[k]!, h10 = d[k + 1]!, h01 = d[k + side]!, h11 = d[k + side + 1]!;
      // Diagonal from (1,0) to (0,1), as in the index buffer.
      return a + b <= 1 ? h00 + a * (h10 - h00) + b * (h01 - h00) : h11 + (1 - a) * (h01 - h11) + (1 - b) * (h10 - h11);
    },
  };
}
