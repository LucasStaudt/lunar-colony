import { BufferAttribute, BufferGeometry, Color, type Group, Mesh, type Material } from 'three';

export interface GroundSpec {
  readonly half: number;
  readonly cells: number;
  readonly tiles: number;
  readonly material: Material;
  readonly vertex: (i: number, j: number) => number;
  /** Writes the colour of a vertex. */
  readonly paint: (x: number, z: number, h: number, out: Color) => void;
}

/** Ground of a planet in tiles the camera can cull. Only cells whose centre passes `keep` are drawn. */
export function planetGround(spec: GroundSpec, parent: Group, keep: (x: number, z: number) => boolean): void {
  const { half, cells, tiles } = spec, step = (2 * half) / cells, span = cells / tiles, c = new Color();
  for (let tj = 0; tj < tiles; tj++) for (let ti = 0; ti < tiles; ti++) {
    const i0 = ti * span, j0 = tj * span;
    const position: number[] = [], color: number[] = [], index: number[] = [];
    for (let j = 0; j <= span; j++) for (let i = 0; i <= span; i++) {
      const x = -half + (i0 + i) * step, z = -half + (j0 + j) * step, h = spec.vertex(i0 + i, j0 + j);
      spec.paint(x, z, h, c);
      position.push(x, h, z);
      color.push(c.r, c.g, c.b);
      if (i < span && j < span && keep(x + step / 2, z + step / 2)) {
        const p = j * (span + 1) + i, q = p + span + 1;
        index.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
    if (!index.length) continue;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    parent.add(new Mesh(geometry, spec.material));
  }
}
