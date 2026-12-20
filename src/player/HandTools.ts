import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

/**
 * Playtest 19/12 ("os bonecos ficam mexendo no nada"): what the crew hold
 * while they work, so a pose reads as a job. Each tool is a few boxes hung
 * from the right hand (the forearm group's end, -0.3 m down, facing +Z).
 */
export type ToolKind = 'torch' | 'wrench' | 'binoculars' | 'sieve' | 'can' | 'trowel' | 'tablet';

const metal = toon(palette.metal);
const ink = toon(palette.inkSoft);
const orange = toon(palette.orange);
const cream = toon(palette.cream);

function box(g: Group, m: typeof metal, x: number, y: number, z: number, w: number, h: number, d: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

export function buildTool(kind: ToolKind): Group {
  const g = new Group();
  g.name = `tool-${kind}`;
  switch (kind) {
    case 'torch': {
      box(g, ink, 0, -0.02, 0.06, 0.05, 0.05, 0.16);
      box(g, metal, 0, -0.02, 0.16, 0.025, 0.025, 0.08);
      const tip = new Mesh(new SphereGeometry(0.018, 6, 4), new MeshBasicMaterial({ color: 0xbff8ff }));
      tip.position.set(0, -0.02, 0.21);
      tip.name = 'tip';
      g.add(tip);
      break;
    }
    case 'wrench':
      box(g, metal, 0, -0.02, 0.09, 0.03, 0.02, 0.2);
      box(g, metal, 0, -0.02, 0.2, 0.07, 0.025, 0.04);
      break;
    case 'binoculars':
      for (const x of [-0.045, 0.045]) {
        const tube = new Mesh(new CylinderGeometry(0.03, 0.035, 0.12, 8), ink);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(x, 0, 0.05);
        g.add(tube);
      }
      break;
    case 'sieve': {
      const rim = new Mesh(new TorusGeometry(0.17, 0.018, 6, 16), metal);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(-0.17, -0.04, 0.12);
      g.add(rim);
      const mesh = new Mesh(new CylinderGeometry(0.16, 0.16, 0.01, 16), toon(palette.regolithShadow));
      mesh.position.set(-0.17, -0.05, 0.12);
      g.add(mesh);
      break;
    }
    case 'can':
      box(g, orange, 0, -0.07, 0.05, 0.12, 0.14, 0.17);
      box(g, orange, 0, -0.03, 0.17, 0.025, 0.025, 0.14).rotation.x = -0.6;
      box(g, ink, 0, 0.01, 0.05, 0.02, 0.06, 0.1);
      break;
    case 'trowel':
      box(g, ink, 0, -0.02, 0.05, 0.025, 0.025, 0.1);
      box(g, metal, 0, -0.03, 0.14, 0.06, 0.01, 0.09);
      break;
    case 'tablet':
      box(g, ink, 0, 0, 0.08, 0.2, 0.015, 0.14);
      box(g, cream, 0, 0.009, 0.08, 0.17, 0.004, 0.11);
      break;
  }
  for (const c of g.children as Mesh[]) c.castShadow = true;
  return g;
}
