import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, Quaternion, Vector3 } from 'three';
import { crateTexture } from '../rendering/paintedTextures.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { dampFactor } from '../utils/math.ts';
import type { Prop } from './LooseProps.ts';

const UP = new Vector3(0, 1, 0);
const AXES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)];

/**
 * Meshes for the loose props. Tumbles with the simulated spin and, once a
 * prop sleeps, settles onto its nearest flat face (no crates balanced on a
 * corner). Visual only.
 */
export class LoosePropsView {
  readonly root = new Group();
  private readonly entries: { prop: Prop; mesh: Mesh; lastSpin: number }[] = [];
  private readonly q = new Quaternion();
  private readonly axis = new Vector3();
  private readonly world = new Vector3();
  private readonly target = new Quaternion();

  constructor(props: readonly Prop[]) {
    this.root.name = 'loose-props';
    const crate = toon(0xffffff, { map: crateTexture('A7') });
    const drum = toon(palette.petrol);
    const rock = toon(palette.rock);
    props.forEach((prop, i) => {
      const isDrum = prop.id.includes('drum');
      const isSlab = prop.id.includes('slab');
      const s = prop.radius * 1.8;
      let mesh: Mesh;
      if (isSlab) {
        // A heavy chunk of rock: flattened, faceted.
        const g = new IcosahedronGeometry(prop.radius * 1.05, 0);
        g.scale(1.25, 0.75, 1.0);
        g.computeVertexNormals();
        mesh = new Mesh(g, rock);
      } else mesh = isDrum ? new Mesh(new CylinderGeometry(prop.radius * 0.85, prop.radius * 0.85, s, 12), drum) : new Mesh(new BoxGeometry(s, s, s), crate);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = i * 1.7;
      this.root.add(mesh);
      this.entries.push({ prop, mesh, lastSpin: prop.spin });
    });
    this.update(0);
  }

  update(dt: number): void {
    for (const e of this.entries) {
      const { prop, mesh } = e;
      mesh.position.set(prop.position.x, prop.position.y, prop.position.z);
      const delta = prop.spin - e.lastSpin;
      e.lastSpin = prop.spin;
      if (delta !== 0) {
        this.axis.set(prop.spinAxisX, 0, prop.spinAxisZ).normalize();
        this.q.setFromAxisAngle(this.axis, delta);
        mesh.quaternion.premultiply(this.q);
      }
      if (prop.asleep && dt > 0) this.settle(mesh, dt);
    }
  }

  /** Rotates towards the orientation whose closest local axis points up. */
  private settle(mesh: Mesh, dt: number): void {
    let best = AXES[2]!;
    let bestDot = -2;
    for (const a of AXES) {
      const d = this.world.copy(a).applyQuaternion(mesh.quaternion).y;
      if (d > bestDot) {
        bestDot = d;
        best = a;
      }
    }
    if (bestDot > 0.9999) return;
    this.world.copy(best).applyQuaternion(mesh.quaternion);
    this.target.setFromUnitVectors(this.world, UP).multiply(mesh.quaternion);
    mesh.quaternion.slerp(this.target, dampFactor(6, dt));
  }
}
