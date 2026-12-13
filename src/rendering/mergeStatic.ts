import { BufferAttribute, type BufferGeometry, type Material, Mesh, MeshToonMaterial, type Object3D, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * US-03: fewer draw calls. Models here are built from many small primitives
 * (a suit is ~60 boxes, spheres and capsules); each one is a draw call, twice
 * with shadows. This merges, under every parent in `root`, the leaf meshes
 * that share a material into one mesh. Parents (the joints that animate)
 * stay, so a merged arm still swings.
 *
 * Only for parts nobody holds a reference to after building: call it at the
 * end of a model's constructor. Left alone:
 * - anything under an object with `userData.noMerge` (a part animated or
 *   shown/hidden on its own),
 * - transparent materials (their draw order matters),
 * - instanced, skinned or morphing meshes, and meshes with children.
 *
 * Plain toon colours (no texture, no glow) are also merged ACROSS colours:
 * each part's colour goes into its vertices and the merged mesh uses one
 * white vertex-coloured toon material (same light bands, same look).
 *
 * Returns how many meshes were removed.
 */
export function mergeStaticMeshes(root: Object3D): number {
  const parents: Object3D[] = [];
  const collect = (o: Object3D): void => {
    if (o.userData.noMerge) return;
    parents.push(o);
    for (const c of o.children) collect(c);
  };
  collect(root);

  let removed = 0;
  for (const parent of parents) {
    const groups = new Map<string, Mesh[]>();
    for (const c of parent.children) {
      if (!(c instanceof Mesh) || !canMerge(c)) continue;
      const g = c.geometry as BufferGeometry;
      const attrs = Object.keys(g.attributes).sort().join(',');
      const bake = bakeable(c.material);
      const matKey = bake ? `bake:${bake.uuid}` : c.material.uuid;
      const key = `${matKey}|${c.castShadow}|${c.receiveShadow}|${c.renderOrder}|${g.index ? 'i' : 'n'}|${attrs}`;
      const list = groups.get(key);
      if (list) list.push(c);
      else groups.set(key, [c]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const first = list[0]!;
      const gradient = bakeable(first.material as Material);
      const parts = list.map((m) => {
        m.updateMatrix();
        const g = (m.geometry as BufferGeometry).clone().applyMatrix4(m.matrix);
        if (gradient) {
          // The part's colour, per vertex (linear, as three stores colours).
          const c = (m.material as MeshToonMaterial).color;
          const n = g.attributes.position!.count;
          const rgb = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            rgb[i * 3] = c.r;
            rgb[i * 3 + 1] = c.g;
            rgb[i * 3 + 2] = c.b;
          }
          g.setAttribute('color', new BufferAttribute(rgb, 3));
        }
        return g;
      });
      const merged = mergeGeometries(parts, false);
      for (const p of parts) p.dispose();
      if (!merged) continue;
      const mesh = new Mesh(merged, gradient ? vertexColorToon(gradient) : first.material);
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      mesh.name = first.name ? `${first.name}+` : 'merged';
      for (const m of list) parent.remove(m);
      parent.add(mesh);
      removed += list.length - 1;
    }
  }
  return removed;
}

/** A plain toon colour (no texture, no glow, opaque): its gradient map, else null. */
function bakeable(material: Material): Texture | null {
  if (!(material instanceof MeshToonMaterial)) return null;
  if (material.map || material.vertexColors || material.transparent || !material.gradientMap) return null;
  const e = material.emissive;
  if (e.r + e.g + e.b > 0) return null;
  return material.gradientMap;
}

const vertexToons = new Map<string, MeshToonMaterial>();

/** One white, vertex-coloured toon material per light ramp (shared by every merged model). */
function vertexColorToon(gradientMap: Texture): MeshToonMaterial {
  const hit = vertexToons.get(gradientMap.uuid);
  if (hit) return hit;
  const m = new MeshToonMaterial({ color: 0xffffff, gradientMap, vertexColors: true });
  vertexToons.set(gradientMap.uuid, m);
  return m;
}

function canMerge(m: Mesh): boolean {
  if (m.children.length > 0 || m.userData.noMerge || !m.visible) return false;
  if ((m as { isInstancedMesh?: boolean }).isInstancedMesh || (m as { isSkinnedMesh?: boolean }).isSkinnedMesh) return false;
  if (Array.isArray(m.material) || m.material.transparent) return false;
  if (m.morphTargetInfluences && m.morphTargetInfluences.length > 0) return false;
  if (m.onBeforeRender !== Mesh.prototype.onBeforeRender) return false;
  return true;
}

/**
 * mergeStaticMeshes for a class that built `root`: every Object3D the owner
 * keeps in a field (or in an array field, or as `.root` of a field) moves,
 * hides or changes on its own later, so it and its subtree are left alone.
 * Call at the end of the owner's constructor.
 */
export function mergeOwnedStatic(owner: object, root: Object3D): number {
  const keep = (v: unknown): void => {
    if (v && typeof v === 'object' && (v as Object3D).isObject3D && v !== root) (v as Object3D).userData.noMerge = true;
  };
  for (const value of Object.values(owner)) {
    if (Array.isArray(value)) value.forEach(keep);
    else {
      keep(value);
      if (value && typeof value === 'object' && 'root' in value) keep((value as { root: unknown }).root);
    }
  }
  return mergeStaticMeshes(root);
}
