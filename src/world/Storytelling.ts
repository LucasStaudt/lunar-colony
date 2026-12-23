import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, type Texture } from 'three';
import { Footprints } from '../effects/Footprints.ts';
import { palette } from '../rendering/palette.ts';
import { createRandom } from '../utils/math.ts';
import { mesaTrail } from './arca7Layout.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * Environmental storytelling without text (ART_BIBLE §1, §6):
 *  - an old trail of boot prints from the crash site to the base — someone
 *    walked out of that wreck before you got here;
 *  - rover tracks leaving the base towards the crater rim, and no rover.
 * Pure decoration: no collision, no gameplay state.
 */
export class Storytelling {
  readonly root = new Group();

  constructor(bootPrint: Texture, tread: Texture) {
    this.root.name = 'storytelling';
    this.root.add(this.oldTrail(bootPrint));
    this.root.add(this.crewTrail(bootPrint));
    this.root.add(this.cadoTrail(bootPrint));
    for (const track of this.roverTracks(tread)) this.root.add(track);
  }

  private oldTrail(bootPrint: Texture): Footprints['mesh'] {
    const prints = new Footprints(160, bootPrint, terrainHeight, 0.45);
    const w = worldData.wreck;
    const b = worldData.base;
    // From beside the front hull section towards the base door, with a detour
    // around the landmark rock, as a tired person would walk.
    const waypoints: readonly [number, number][] = [
      [w.x + 5, w.z + 4],
      [-14, -24],
      [-7, -10],
      [-2, -3],
      [b.x - 4, b.z - 7],
    ];
    const random = createRandom(808);
    let left = true;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const [ax, az] = waypoints[i]!;
      const [bx, bz] = waypoints[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.floor(len / 0.85);
      const dirX = (bx - ax) / len;
      const dirZ = (bz - az) / len;
      const yaw = Math.atan2(dirX, dirZ);
      for (let s = 0; s < steps; s++) {
        const t = s * 0.85 + random() * 0.15;
        const side = left ? -0.14 : 0.14;
        left = !left;
        // Occasional gap: the trail is old and partly scuffed away.
        if (random() < 0.12) continue;
        prints.stamp(ax + dirX * t + dirZ * side, az + dirZ * t - dirX * side, yaw + (random() - 0.5) * 0.25);
      }
    }
    return prints.mesh;
  }

  /** Cadó, from the cargo bay round the high rock to the side where it can be climbed. */
  private cadoTrail(bootPrint: Texture): Footprints['mesh'] {
    const prints = new Footprints(90, bootPrint, terrainHeight, 0.72);
    const random = createRandom(77);
    let left = true;
    for (let i = 0; i < mesaTrail.length - 1; i++) {
      const [ax, az] = mesaTrail[i]!, [bx, bz] = mesaTrail[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az), dirX = (bx - ax) / len, dirZ = (bz - az) / len;
      for (let t = 0; t < len; t += 0.72) {
        const side = left ? -0.15 : 0.15;
        left = !left;
        prints.stamp(ax + dirX * t + dirZ * side, az + dirZ * t - dirX * side, Math.atan2(dirX, dirZ) + (random() - 0.5) * 0.2);
      }
    }
    return prints.mesh;
  }

  /**
   * Two sets of prints from the Komarov Pass to the camp and on to Chawla
   * station (M11): Guga and Lucia, one of them dragging a foot.
   */
  private crewTrail(bootPrint: Texture): Footprints['mesh'] {
    const prints = new Footprints(700, bootPrint, terrainHeight, 0.4);
    const p = worldData.pass;
    const camp = worldData.finds.find((f) => f.id === 'find-camp') ?? { x: -16, z: -100 };
    const st = worldData.chawla;
    const waypoints: readonly [number, number][] = [
      [worldData.wreck.x + 4, worldData.wreck.z - 2],
      [-16, -45],
      [p.dirX * 53, p.dirZ * 53],
      [p.dirX * 60, p.dirZ * 60],
      [p.dirX * 66, p.dirZ * 66],
      [p.dirX * 84 + 2, p.dirZ * 84],
      [camp.x + 1.5, camp.z + 2],
      [camp.x - 2, camp.z - 3],
      [-22, -118],
      [st.x + 3, st.z + 4],
    ];
    const random = createRandom(1961);
    for (const [offset, drag] of [[-0.55, false], [0.55, true]] as const) {
      let left = true;
      for (let i = 0; i < waypoints.length - 1; i++) {
        const [ax, az] = waypoints[i]!;
        const [bx, bz] = waypoints[i + 1]!;
        const len = Math.hypot(bx - ax, bz - az);
        const dirX = (bx - ax) / len;
        const dirZ = (bz - az) / len;
        const yaw = Math.atan2(dirX, dirZ);
        const stride = drag ? 0.65 : 0.85;
        const steps = Math.floor(len / stride);
        for (let s = 0; s < steps; s++) {
          const t = s * stride + random() * 0.12;
          const side = (left ? -0.14 : 0.14) + offset;
          left = !left;
          if (random() < 0.15) continue;
          // The limping one: the left foot lands short and turned in.
          const turn = drag && left ? 0.35 : 0;
          prints.stamp(ax + dirX * t + dirZ * side, az + dirZ * t - dirX * side, yaw + turn + (random() - 0.5) * 0.2);
        }
      }
    }
    return prints.mesh;
  }

  private roverTracks(tread: Texture): Mesh[] {
    const b = worldData.base;
    const end = worldData.rover;
    // Centreline: off the pad, east over the crater rim and down the outer
    // slope to where the rover is stuck (it ends exactly there).
    const startX = b.x + 7;
    const startZ = b.z - 2;
    const centre: [number, number][] = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const x = startX + t * (end.x - startX);
      const z = startZ + t * (end.z - startZ) + Math.sin(t * Math.PI * 2) * 5;
      centre.push([x, z]);
    }
    const material = new MeshBasicMaterial({
      color: palette.regolithShadow,
      alphaMap: tread,
      transparent: true,
      opacity: 0.5,
      side: DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    return [-0.8, 0.8].map((offset) => {
      const mesh = new Mesh(this.ribbon(centre, offset, 0.36), material);
      mesh.name = 'rover-track';
      return mesh;
    });
  }

  /** Flat strip following the terrain, `offset` metres to the side of the centreline. */
  private ribbon(centre: readonly [number, number][], offset: number, width: number): BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let distance = 0;
    for (let i = 0; i < centre.length; i++) {
      const [x, z] = centre[i]!;
      const [nx, nz] = centre[Math.min(i + 1, centre.length - 1)]!;
      const [px, pz] = centre[Math.max(i - 1, 0)]!;
      const dx = nx - px;
      const dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      const sideX = dz / len;
      const sideZ = -dx / len;
      if (i > 0) {
        const [qx, qz] = centre[i - 1]!;
        distance += Math.hypot(x - qx, z - qz);
      }
      for (const edge of [-width / 2, width / 2]) {
        const vx = x + sideX * (offset + edge);
        const vz = z + sideZ * (offset + edge);
        positions.push(vx, terrainHeight(vx, vz) + 0.03, vz);
        uvs.push(edge < 0 ? 0 : 1, distance / 0.6);
      }
      if (i > 0) {
        const a = (i - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
}
