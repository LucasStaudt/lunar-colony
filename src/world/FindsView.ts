import { PlaneGeometry } from 'three';
import { drapeOnGround } from './groundDecal.ts';
import type { GameState } from '../core/GameState.ts';
import { garden } from '../progression/garden.ts';
import { glyphs } from '../progression/objectives.ts';
import { drawGlyph } from '../rendering/glyph.ts';
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace, BoxGeometry, type BufferGeometry, CylinderGeometry, Group, type Material, Mesh, type Object3D, type Sprite, TorusGeometry } from 'three';
import { crateTexture } from '../rendering/paintedTextures.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { capsuleCollider, type CapsuleCollider, sphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

export type FindDef = (typeof worldData.finds)[number];

/**
 * The three optional finds of M6: a crashed weather probe, an ARCA-7 supply
 * crate thrown far from the wreck, and an old survey marker. Visual + static
 * colliders; Game decides what examining them does.
 */
export class FindsView {
  readonly root = new Group();
  private readonly glyphMaterials = glyphs.map((g, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const c = canvas.getContext('2d')!;
    c.translate(256,256);
    c.scale(2,2);
    drawGlyph(c, i, true);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const material = new MeshBasicMaterial({ map, transparent:true, depthWrite:false,
      polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
    const field = new PlaneGeometry(7,7,18,18).rotateX(-Math.PI/2);
    this.root.add(new Mesh(drapeOnGround(field,g.x,g.z,0,.035),material));
    return material;
  });

  lightGlyphs(time: number, active: string | undefined, state: GameState): void {
    glyphs.forEach((g,i) => {
      const mat = this.glyphMaterials[i]!;
      mat.opacity = state.hasFlag(g.id) ? .68 : .96;
      mat.color.setRGB(1,1,1);
      if(state.hasFlag(garden.open)) {
        mat.opacity=.95;
        mat.color.setRGB(.35,6+Math.sin(time*2),4);
      } else if(active === g.id) {
        const pulse = .5+.5*Math.sin(time*3);
        mat.color.setRGB(.48,1.8+2*pulse,2.1+2*pulse);
      }
    });
  }

  private readonly lids = new Map<string, { pivot: Group; t: number; opening: boolean }>();
  private readonly lights: { sprite: Sprite; findId: string }[] = [];
  private readonly found = new Set<string>();

  constructor() {
    this.root.name = 'finds';
    for (const f of worldData.finds) {
      const g = new Group();
      g.position.set(f.x, terrainHeight(f.x, f.z), f.z);
      g.rotation.y = f.yaw;
      this.root.add(g);
      if (f.kind === 'probe') this.buildProbe(g, f.id);
      else if (f.kind === 'supply') this.buildSupply(g, f.id);
      else this.buildMarker(g);
    }
  }

  /** Point where the "E — Examinar" prompt anchors. */
  static anchor(f: FindDef): { x: number; y: number; z: number } {
    return { x: f.x, y: terrainHeight(f.x, f.z), z: f.z };
  }

  static colliders(): CapsuleCollider[] {
    const list: CapsuleCollider[] = [];
    for (const f of worldData.finds) {
      const y = terrainHeight(f.x, f.z);
      if (f.kind === 'probe') {
        const dx = Math.sin(f.yaw) * 0.6;
        const dz = Math.cos(f.yaw) * 0.6;
        list.push(capsuleCollider(f.id, { x: f.x - dx, y: y + 0.25, z: f.z - dz }, { x: f.x + dx, y: y + 0.25, z: f.z + dz }, 0.4));
      } else if (f.kind === 'supply') list.push(sphereCollider(f.id, { x: f.x, y: y + 0.35, z: f.z }, 0.75));
      else list.push(capsuleCollider(f.id, { x: f.x, y: y - 0.2, z: f.z }, { x: f.x, y: y + 1.1, z: f.z }, 0.35));
    }
    return list;
  }

  /** Examined: the probe light goes out, the supply crate opens. */
  markFound(id: string, instant = false): void {
    this.found.add(id);
    const lid = this.lids.get(id);
    if (!lid) return;
    lid.opening = true;
    if (instant) {
      lid.t = 1;
      lid.pivot.rotation.x = -1.9;
    }
  }

  update(dt: number, elapsed: number): void {
    for (const lid of this.lids.values()) {
      if (!lid.opening || lid.t >= 1) continue;
      lid.t = Math.min(1, lid.t + dt / 0.6);
      lid.pivot.rotation.x = -1.9 * (1 - (1 - lid.t) ** 3);
    }
    for (const l of this.lights) {
      // Dormant beacon: slow, faint double blink until someone finds it.
      const p = elapsed % 3.2;
      const on = p < 0.12 || (p > 0.35 && p < 0.47);
      l.sprite.material.opacity = this.found.has(l.findId) ? 0 : on ? 0.9 : 0.1;
    }
  }

  private buildProbe(g: Group, id: string): void {
    const body = this.add(g, new CylinderGeometry(0.32, 0.38, 1.3, 10), toon(palette.cream), 0, 0.22, 0);
    body.rotation.x = Math.PI / 2 - 0.25; // half-buried, nose down
    this.add(g, new CylinderGeometry(0.34, 0.34, 0.12, 10), toon(palette.orange), 0, 0.36, -0.42).rotation.x = Math.PI / 2 - 0.25;
    // One solar wing snapped, the other still attached.
    const wing = this.add(g, new BoxGeometry(1.1, 0.03, 0.5), toon(palette.petrol), 0.85, 0.32, 0.1);
    wing.rotation.z = -0.35;
    const broken = this.add(g, new BoxGeometry(0.7, 0.03, 0.45), toon(palette.petrol), -1.4, 0.03, 0.6);
    broken.rotation.set(0.1, 0.6, 0.05);
    this.add(g, new CylinderGeometry(0.012, 0.012, 0.9, 4), toon(palette.metal), 0.1, 0.7, 0.55, false).rotation.x = 0.5;
    const light = createGlow(palette.mustard, 0.6);
    light.position.set(0.1, 1.08, 0.78);
    g.add(light);
    this.lights.push({ sprite: light, findId: id });
  }

  private buildSupply(g: Group, id: string): void {
    const crate = toon(0xffffff, { map: crateTexture('ARCA-7') });
    this.add(g, new BoxGeometry(1.3, 0.75, 0.9), crate, 0, 0.3, 0).rotation.z = 0.08;
    const pivot = new Group();
    pivot.position.set(0, 0.7, -0.45);
    g.add(pivot);
    this.add(pivot, new BoxGeometry(1.34, 0.08, 0.94), toon(palette.orange), 0, 0.02, 0.47);
    this.lids.set(id, { pivot, t: 0, opening: false });
    // Skid it made bouncing here: a few chips of its paint.
    for (const [x, z, r] of [[-1.6, 1.2, 0.3], [-2.9, 2.3, -0.6], [-4.4, 3.1, 1.1]] as const) {
      this.add(g, new BoxGeometry(0.18, 0.02, 0.12), toon(palette.orange), x, 0.02, z, false).rotation.y = r;
    }
  }

  private buildMarker(g: Group): void {
    const concrete = toon(palette.regolithMid);
    this.add(g, new CylinderGeometry(0.28, 0.36, 1.1, 8), concrete, 0, 0.45, 0);
    this.add(g, new CylinderGeometry(0.2, 0.2, 0.04, 16), toon(palette.metal), 0, 1.02, 0);
    this.add(g, new TorusGeometry(0.2, 0.02, 4, 16), toon(palette.inkSoft), 0, 1.04, 0).rotation.x = Math.PI / 2;
    // Striped survey pole next to it, readable from afar.
    for (let i = 0; i < 5; i++) {
      this.add(g, new CylinderGeometry(0.035, 0.035, 0.4, 6), toon(i % 2 === 0 ? palette.orange : palette.cream), 0.6, 0.2 + i * 0.4, 0.15);
    }
  }

  private add(parent: Object3D, geometry: BufferGeometry, material: Material, x: number, y: number, z: number, castShadow = true): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}
