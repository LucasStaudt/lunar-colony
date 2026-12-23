import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, type Object3D, Quaternion, TorusGeometry, Vector3 } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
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
  private readonly entries: { prop: Prop; mesh: Object3D; lastSpin: number }[] = [];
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
      let mesh: Object3D;
      if (prop.gas > 0) mesh = tank(prop.radius);
      else if (isSlab) {
        // A heavy chunk of rock: flattened, faceted.
        const g = new IcosahedronGeometry(prop.radius * 1.05, 0);
        g.scale(1.25, 0.75, 1.0);
        g.computeVertexNormals();
        mesh = new Mesh(g, rock);
      } else mesh = isDrum ? new Mesh(new CylinderGeometry(prop.radius * 0.85, prop.radius * 0.85, s, 12), drum) : new Mesh(new BoxGeometry(s, s, s), crate);
      mesh.traverse((o) => { o.castShadow = o.receiveShadow = true; });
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
      if (prop.burn > 0) {
        // Nose first, along the way it flies.
        this.world.set(prop.velocity.x, prop.velocity.y * 0.6, prop.velocity.z).normalize();
        this.target.setFromUnitVectors(UP, this.world);
        mesh.quaternion.slerp(this.target, dampFactor(14, dt));
      } else if (delta !== 0) {
        this.axis.set(prop.spinAxisX, 0, prop.spinAxisZ).normalize();
        this.q.setFromAxisAngle(this.axis, delta);
        mesh.quaternion.premultiply(this.q);
      }
      if (prop.asleep && dt > 0) this.settle(mesh, dt);
    }
  }

  /** Rotates towards the orientation whose closest local axis points up. */
  private settle(mesh: Object3D, dt: number): void {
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

/** An ARCA-7 pressure bottle: cream body, orange bands and valve, tail at local -Y. Two colours, two draws. */
function tank(r: number): Group {
  const g = new Group();
  const add = (mesh: Mesh, y: number): Mesh => {
    mesh.position.y = y;
    g.add(mesh);
    return mesh;
  };
  add(new Mesh(new CapsuleGeometry(r * 0.72, r * 1.5, 5, 12), toon(palette.cream)), 0);
  for (const y of [-0.62, 0.62]) add(new Mesh(new TorusGeometry(r * 0.73, r * 0.09, 5, 14), toon(palette.orange)), y * r).rotation.x = Math.PI / 2;
  add(new Mesh(new CylinderGeometry(r * 0.24, r * 0.3, r * 0.36, 8), toon(palette.orange)), -r * 1.52);
  add(new Mesh(new TorusGeometry(r * 0.27, r * 0.07, 5, 10), toon(palette.orange)), -r * 1.72).rotation.x = Math.PI / 2;
  mergeStaticMeshes(g);
  return g;
}
