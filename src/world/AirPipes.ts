import { type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, type Material, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry } from 'three';
import { refuges } from '../player/refuges.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { terrainHeight } from './terrainHeight.ts';
import { type CapsuleCollider, capsuleCollider } from './collision.ts';

/**
 * The bottle that marks a refuge: same cream and orange as every ARCA-7 tank,
 * standing, with a hose and a small lamp that is lit while it has air.
 */
export class AirPipes {
  readonly root = new Group();
  readonly solids: CapsuleCollider[] = [];
  private readonly lamps: { needs: string | undefined; lamp: Mesh }[] = [];
  private readonly on = new MeshBasicMaterial({ color: 0x77ffe1 });
  private readonly off = toon(palette.inkSoft);

  constructor() {
    this.root.name = 'air-pipes';
    refuges.forEach((r, i) => {
      if (!r.pipe) return;
      const g = new Group(), y = terrainHeight(r.x, r.z);
      g.position.set(r.x, y, r.z);
      g.rotation.y = i * 1.3 + 0.4;
      const put = (geo: BufferGeometry, mat: Material, x: number, h: number, z: number): Mesh => {
        const m = new Mesh(geo, mat);
        m.position.set(x, h, z);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        return m;
      };
      put(new CapsuleGeometry(0.27, 0.85, 5, 14), toon(palette.cream), 0, 0.72, 0);
      for (const h of [0.42, 1.02]) put(new TorusGeometry(0.275, 0.035, 5, 16), toon(palette.orange), 0, h, 0).rotation.x = Math.PI / 2;
      put(new CylinderGeometry(0.36, 0.42, 0.14, 10), toon(palette.inkSoft), 0, 0.06, 0);
      put(new CylinderGeometry(0.06, 0.09, 0.2, 8), toon(palette.metal), 0, 1.5, 0);
      put(new TorusGeometry(0.11, 0.025, 5, 12), toon(palette.orange), 0, 1.62, 0).rotation.x = Math.PI / 2;
      // The hose, coiled on its hook.
      put(new TorusGeometry(0.17, 0.035, 6, 16), toon(palette.inkSoft), 0, 0.78, 0.31);
      mergeStaticMeshes(g);
      const lamp = put(new SphereGeometry(0.055, 8, 6), this.off, 0.16, 1.32, 0.17);
      this.lamps.push({ needs: r.needs, lamp });
      this.root.add(g);
      this.solids.push(capsuleCollider(`air-pipe-${i}`, { x: r.x, y, z: r.z }, { x: r.x, y: y + 1.4, z: r.z }, 0.34));
    });
  }

  update(has: (flag: string) => boolean): void {
    for (const { needs, lamp } of this.lamps) lamp.material = !needs || has(needs) ? this.on : this.off;
  }
}
