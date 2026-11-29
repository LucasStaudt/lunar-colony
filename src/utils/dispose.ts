import { type Material, Mesh, type Object3D, Points, Sprite } from 'three';

/**
 * Disposes geometries and materials under `root` (each shared resource once).
 * Textures shared across many materials are disposed by their owners.
 */
export function disposeObject3D(root: Object3D): void {
  const materials = new Set<Material>();
  root.traverse((obj) => {
    if (obj instanceof Mesh || obj instanceof Points || obj instanceof Sprite) {
      obj.geometry.dispose();
      const mat: Material | Material[] = obj.material;
      for (const m of Array.isArray(mat) ? mat : [mat]) materials.add(m);
    }
  });
  for (const m of materials) m.dispose();
}
