import type { Mesh, Object3D } from 'three';

/**
 * Small things (crates, scrap, regolith piles) only cast a shadow near the
 * player: a second draw for each of them, far away, bought a two-pixel stain.
 * Every child of `root` sits at its own place on the ground.
 */
export class NearShadows {
  private readonly items: { child: Object3D; casters: Mesh[]; on: boolean }[] = [];
  private readonly reach: number;

  constructor(root: Object3D, reach: number) {
    this.reach = reach;
    for (const child of root.children) {
      const casters: Mesh[] = [];
      child.traverse((o) => {
        if ((o as Mesh).isMesh && o.castShadow) casters.push(o as Mesh);
      });
      if (casters.length) this.items.push({ child, casters, on: true });
    }
  }

  update(x: number, z: number): void {
    for (const item of this.items) {
      const { x: cx, z: cz } = item.child.position;
      const on = Math.hypot(cx - x, cz - z) < this.reach + (item.on ? 2 : 0);
      if (on === item.on) continue;
      item.on = on;
      for (const m of item.casters) m.castShadow = on;
    }
  }
}
