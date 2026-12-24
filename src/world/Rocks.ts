import { Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { hash2 } from '../utils/math.ts';
import { mapGeometry, mapMaterial } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';
import type { RockInstance } from './rockObstacles.ts';

const shapes: readonly MapModelId[] = ['rock-1', 'rock-2', 'rock-3', 'rock-4', 'rock-5'];

/**
 * Every loose rock, in five sculpted shapes (tools/blender): five draws. Rocks
 * keep their index, whichever shape they got, so the rover can still push one.
 */
export class RockField {
  readonly root = new Group();
  private readonly meshes: InstancedMesh[];
  /** Rock index → its shape and its place in that shape's mesh. */
  private readonly slots: { shape: number; at: number }[] = [];

  constructor(rocks: readonly RockInstance[]) {
    this.root.name = 'rocks';
    const count = shapes.map(() => 0);
    for (const rock of rocks) {
      const shape = Math.floor(hash2(rock.x * 3.1, rock.z * 1.7) * shapes.length) % shapes.length;
      this.slots.push({ shape, at: count[shape]!++ });
    }
    this.meshes = shapes.map((id, i) => {
      const mesh = new InstancedMesh(mapGeometry(id), mapMaterial(), Math.max(1, count[i]!));
      mesh.count = count[i]!;
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
      return mesh;
    });
    const matrix = new Matrix4(), position = new Vector3(), rotation = new Quaternion(), euler = new Euler(), scale = new Vector3();
    rocks.forEach((rock, i) => {
      const r1 = hash2(rock.x, rock.z), r2 = hash2(rock.z, rock.x);
      position.set(rock.x, rock.y, rock.z);
      // Any heading, a small lean: the dust on top was sculpted to lie on top.
      rotation.setFromEuler(euler.set((r1 - 0.5) * 0.5, r2 * Math.PI * 2, (r1 - r2) * 0.35));
      this.setMatrixAt(i, matrix.compose(position, rotation, scale.setScalar(rock.radius)));
    });
    for (const mesh of this.meshes) mesh.computeBoundingSphere();
  }

  getMatrixAt(i: number, out: Matrix4): void {
    const s = this.slots[i]!;
    this.meshes[s.shape]!.getMatrixAt(s.at, out);
  }

  setMatrixAt(i: number, m: Matrix4): void {
    const s = this.slots[i]!, mesh = this.meshes[s.shape]!;
    mesh.setMatrixAt(s.at, m);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
