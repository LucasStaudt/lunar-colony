import { DodecahedronGeometry, Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { hash2 } from '../utils/math.ts';
import type { RockInstance } from './rockObstacles.ts';

/** One instanced mesh for every rock: a single draw call. */
export function createRocksMesh(rocks: readonly RockInstance[]): InstancedMesh {
  const geometry = new DodecahedronGeometry(1, 0);
  const material = toon(palette.rock);
  const mesh = new InstancedMesh(geometry, material, rocks.length);
  mesh.name = 'rocks';
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const euler = new Euler();
  const scale = new Vector3();

  rocks.forEach((rock, i) => {
    const r1 = hash2(rock.x, rock.z);
    const r2 = hash2(rock.z, rock.x);
    position.set(rock.x, rock.y, rock.z);
    rotation.setFromEuler(euler.set(r1 * Math.PI, r2 * Math.PI * 2, (r1 - r2) * 0.6));
    scale.setScalar(rock.radius);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
