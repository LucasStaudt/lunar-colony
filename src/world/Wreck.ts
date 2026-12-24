import { mergeOwnedStatic } from '../rendering/mergeStatic.ts';
import {
  BoxGeometry, Vector3,
  ConeGeometry,
  CylinderGeometry,
  type BufferGeometry,
  Group,
  Mesh,
  type Material,
  type MeshToonMaterial,
  type Sprite,
  TorusGeometry,
} from 'three';
import { palette } from '../rendering/palette.ts';
import { hullTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { type ResolvedSection, wreckLayout } from './structureLayout.ts';
import { refuges } from '../player/refuges.ts';
import { mapModel } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

const UP = new Vector3(0, 1, 0);

/**
 * Crashed evacuation transport: two broken hull sections, engines, a debris
 * trail along the impact trench and a blinking beacon readable from afar.
 */
export class Wreck {
  readonly root = new Group();
  private readonly beaconGlow: Sprite;
  private readonly beaconHalo: Sprite;

  private readonly hull = toon(palette.cream);
  private readonly burnt = toon(palette.ink);
  private readonly metal = toon(palette.metal);
  private readonly window = toon(palette.petrolDark);
  private readonly hullFront: MeshToonMaterial = toon(0xffffff, { map: hullTexture('ARCA-7', false) });
  private readonly hullRear: MeshToonMaterial = toon(0xffffff, { map: hullTexture('ARCA-7', true) });

  constructor(sections: readonly ResolvedSection[]) {
    this.root.name = worldData.wreck.id;

    sections.forEach((section, index) => this.buildSection(section, index === 0));

    // Beacon on top of the front section, roughly at its middle.
    const front = sections[0];
    const beaconY = front ? front.y + front.radius + 2.6 : 3;
    const bx = front?.x ?? worldData.wreck.x;
    const bz = front?.z ?? worldData.wreck.z;
    this.addMesh(new CylinderGeometry(0.06, 0.1, 2.6, 6), this.metal, bx, beaconY - 1.3, bz);
    this.beaconGlow = createGlow(palette.signalRed, 2.2);
    this.beaconGlow.position.set(bx, beaconY, bz);
    this.beaconHalo = createGlow(palette.signalRed, 7);
    this.beaconHalo.position.copy(this.beaconGlow.position);
    this.root.add(this.beaconGlow, this.beaconHalo);

    this.buildDebris();
    // US-03: fewer draw calls (parts kept in fields stay separate).
    mergeOwnedStatic(this, this.root);
  }

  update(elapsed: number): void {
    // Slow distress pulse: two quick flashes every 2 seconds.
    const t = elapsed % 2;
    const on = t < 0.12 || (t > 0.3 && t < 0.42);
    this.beaconGlow.material.opacity = on ? 1 : 0.25;
    this.beaconHalo.material.opacity = on ? 0.55 : 0.05;
  }

  private buildSection(s: ResolvedSection, isFront: boolean): void {
    const group = new Group();
    group.position.set(s.x, s.y, s.z);
    group.rotation.order = 'YXZ';
    group.rotation.set(-s.pitch, s.yaw, s.roll);
    this.root.add(group);

    const half = s.length / 2;
    const body = new CylinderGeometry(s.radius, s.radius, s.length, 16, 1, true);
    body.rotateX(Math.PI / 2);
    // Livery, portholes, registration and burns are painted (paintedTextures.hullTexture).
    this.attach(group, new Mesh(body, isFront ? this.hullFront : this.hullRear));

    // One raised structural ring per section.
    const ring = this.attach(group, new Mesh(new TorusGeometry(s.radius + 0.02, 0.12, 6, 24), this.metal));
    ring.position.z = isFront ? half * 0.6 : -half * 0.5;

    // Torn, scorched edge where the hull broke.
    const breakZ = isFront ? -half : half;
    const torn = this.attach(group, mapModel('tear'));
    torn.position.z = breakZ;
    if (isFront) torn.rotation.y = Math.PI;

    if (isFront) {
      const nose = new ConeGeometry(s.radius, wreckLayout.noseLength, 16);
      nose.rotateX(Math.PI / 2);
      const noseMesh = this.attach(group, new Mesh(nose, this.hull));
      noseMesh.position.z = half + wreckLayout.noseLength / 2;
      const cockpit = this.attach(group, new Mesh(new BoxGeometry(1.6, 0.5, 1.2), this.window), false);
      cockpit.position.set(0, s.radius * 0.72, half + 0.3);
    } else {
      // Engine cluster and a bent fin at the rear.
      for (const [ex, ey] of [[-0.9, -0.6], [0.9, -0.6], [0, 0.9]] as const) {
        const bell = new CylinderGeometry(.72, .29, 1.6, 12, 1, true);
        bell.rotateX(-Math.PI / 2);
        const engine = this.attach(group, new Mesh(bell, this.metal));
        engine.position.set(ex, ey, -half - 0.7);
        const lip = this.attach(group, new Mesh(new TorusGeometry(.72,.075,5,12),this.burnt));
        lip.position.set(ex,ey,-half-1.5);
        const throat = this.attach(group, new Mesh(new CylinderGeometry(.64,.64,.08,12),this.burnt));
        throat.rotation.x = Math.PI/2;
        throat.position.set(ex,ey,-half-1.24);
      }
      const back = new CylinderGeometry(s.radius, s.radius, 0.2, 16);
      back.rotateX(Math.PI / 2);
      this.attach(group, new Mesh(back, this.metal)).position.z = -half;
      const fin = this.attach(group, mapModel('fin'));
      fin.position.set(0, s.radius + 0.9, -half + 1.4);
      fin.rotation.z = 0.35;
    }
  }

  private buildDebris(): void {
    const w = worldData.wreck;
    const d = wreckLayout.debris;
    const random = createRandom(d.seed);
    const dirX = Math.sin(w.heading);
    const dirZ = Math.cos(w.heading);
    const plateOf = (roll: number): MapModelId => roll < 0.25 ? 'scrap-2' : roll < 0.6 ? 'scrap-3' : 'scrap-1';

    for (let i = 0; i < d.count; i++) {
      const along = d.startZ + (d.endZ - d.startZ) * random();
      const side = (random() - 0.5) * 2 * d.spread;
      const x = w.x + dirX * along + dirZ * side;
      const z = w.z + dirZ * along - dirX * side;
      const isPlate = random() < 0.7;
      const kind = isPlate ? plateOf(random()) : 'scrap-4';
      const size = 0.6 + random() * 0.9;
      const yaw = random() * Math.PI * 2;
      // Nothing lies across a refuge: the player walks up to those bottles.
      if (refuges.some((q) => q.pipe && Math.hypot(q.x - x, q.z - z) < 1.6)) continue;
      const mesh = mapModel(kind);
      mesh.scale.setScalar(size);
      const y = terrainHeight(x, z);
      mesh.position.set(x, y - 0.03, z);
      // Lies on the slope it fell on.
      mesh.quaternion.setFromUnitVectors(UP, new Vector3(y - terrainHeight(x + 1, z), 1, y - terrainHeight(x, z + 1)).normalize());
      mesh.rotateY(yaw);
      this.root.add(mesh);
    }
  }

  private addMesh(geometry: BufferGeometry, material: Material, x: number, y: number, z: number): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  private attach(group: Group, mesh: Mesh, castShadow = true): Mesh {
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
}
