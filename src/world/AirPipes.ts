import { Group, Mesh, MeshBasicMaterial } from 'three';
import { refuges } from '../player/refuges.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { airCollar, airCollarHeight } from './ArcaSpur.ts';
import { mapModel } from './models/mapModel.ts';
import { terrainHeight } from './terrainHeight.ts';
import { type CapsuleCollider, capsuleCollider } from './collision.ts';

/**
 * The bottle that marks a refuge: the same one as on the ARCA-7 crag, with a
 * collar that is lit while it has air.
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
      const lamp = new Mesh(airCollar(), this.off);
      lamp.position.y = airCollarHeight;
      g.add(mapModel('air-tank'), lamp);
      this.lamps.push({ needs: r.needs, lamp });
      this.root.add(g);
      this.solids.push(capsuleCollider(`air-pipe-${i}`, { x: r.x, y, z: r.z }, { x: r.x, y: y + 1.4, z: r.z }, 0.34));
    });
  }

  update(has: (flag: string) => boolean): void {
    for (const { needs, lamp } of this.lamps) lamp.material = !needs || has(needs) ? this.on : this.off;
  }
}
