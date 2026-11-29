import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, NormalBlending, type Sprite } from 'three';
import { crateTexture } from '../rendering/paintedTextures.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { type CapsuleCollider, capsuleCollider, sphereCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * LUNA-3, the player's lander: on its side with a snapped leg, a scorch
 * fan, scattered cargo, a smoke plume that rises and thins (no air: it
 * spreads and falls, it doesn't billow) and sparks from a torn panel.
 */
export class CrashSiteView {
  readonly root = new Group();
  private readonly smoke: { sprite: Sprite; age: number; life: number; vx: number; vz: number; vy: number }[] = [];
  private readonly sparks: Sprite[] = [];
  private readonly random = createRandom(303);
  private smokeTimer = 0;
  private readonly origin: { x: number; y: number; z: number };

  constructor() {
    const c = worldData.crashSite;
    const y = terrainHeight(c.x, c.z);
    this.origin = { x: c.x, y, z: c.z };
    this.root.name = 'crash-luna3';

    const scorch = new Mesh(new CircleGeometry(4.5, 24), new MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.28, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2;
    scorch.scale.set(1.6, 1, 1);
    scorch.position.set(c.x, y + 0.04, c.z);
    scorch.rotation.z = c.yaw;
    this.root.add(scorch);

    const body = new Group();
    body.position.set(c.x, y + 1.05, c.z);
    body.rotation.set(0, c.yaw, 1.15); // on its side
    this.root.add(body);
    const cream = toon(palette.cream);
    const orange = toon(palette.orange);
    const ink = toon(palette.inkSoft);
    const metal = toon(palette.metal);
    const add = (mesh: Mesh, x: number, y2: number, z: number, parent: Group = body): Mesh => {
      mesh.position.set(x, y2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    add(new Mesh(new CylinderGeometry(1.2, 1.35, 1.6, 8), cream), 0, 0, 0);
    add(new Mesh(new CylinderGeometry(1.36, 1.36, 0.22, 8), orange), 0, -0.55, 0);
    add(new Mesh(new CylinderGeometry(0.7, 1.15, 0.7, 8), cream), 0, 1.1, 0);
    add(new Mesh(new CylinderGeometry(0.35, 0.35, 0.12, 12), ink), 0, 1.5, 0); // docking hatch
    add(new Mesh(new BoxGeometry(0.5, 0.36, 0.05), toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 0.4 })), 0.7, 0.3, 1.05); // cracked window
    add(new Mesh(new CylinderGeometry(0.5, 0.8, 0.6, 10), toon(palette.inkSoft)), 0, -1.05, 0); // engine bell
    // Legs: two still attached (bent), one snapped off lying nearby.
    for (const a of [0.4, 2.5]) {
      const leg = add(new Mesh(new CylinderGeometry(0.06, 0.06, 1.8, 5), metal), Math.cos(a) * 1.2, -0.9, Math.sin(a) * 1.2);
      leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    const snapped = add(new Mesh(new CylinderGeometry(0.06, 0.06, 1.8, 5), metal), c.x + 2.6, y + 0.08, c.z - 1.2, this.root);
    snapped.rotation.set(Math.PI / 2, 0.8, 0);
    add(new Mesh(new CylinderGeometry(0.22, 0.22, 0.05, 10), metal), c.x + 3.3, y + 0.05, c.z - 1.9, this.root);
    // Torn panel + cargo thrown out.
    const panel = add(new Mesh(new BoxGeometry(1.2, 0.05, 0.8), orange), c.x - 2.4, y + 0.25, c.z + 1.8, this.root);
    panel.rotation.set(0.3, 0.9, 0.4);
    const crate = toon(0xffffff, { map: crateTexture('L3') });
    add(new Mesh(new BoxGeometry(0.55, 0.55, 0.55), crate), c.x + 1.8, y + 0.27, c.z + 2.6, this.root).rotation.y = 0.5;
    add(new Mesh(new BoxGeometry(0.4, 0.4, 0.4), crate), c.x - 3.2, y + 0.2, c.z - 0.6, this.root).rotation.set(0.4, 1.2, 0.2);

    for (let i = 0; i < 3; i++) {
      const spark = createGlow(palette.mustard, 0.5);
      spark.material.opacity = 0;
      spark.position.set(c.x - 0.9 + i * 0.25, y + 1.6, c.z + 0.7);
      this.root.add(spark);
      this.sparks.push(spark);
    }
    for (let i = 0; i < 14; i++) {
      const puff = createGlow(palette.regolithShadow, 1);
      puff.material.blending = NormalBlending;
      puff.material.opacity = 0;
      this.root.add(puff);
      this.smoke.push({ sprite: puff, age: 99, life: 1, vx: 0, vz: 0, vy: 0 });
    }
  }

  static colliders(): CapsuleCollider[] {
    const c = worldData.crashSite;
    const y = terrainHeight(c.x, c.z);
    const ax = Math.cos(c.yaw) * 0.9;
    const az = -Math.sin(c.yaw) * 0.9;
    return [capsuleCollider('crash-luna3', { x: c.x - ax, y: y + 1.0, z: c.z - az }, { x: c.x + ax, y: y + 1.0, z: c.z + az }, 1.25), sphereCollider('crash-luna3-crate', { x: c.x + 1.8, y: y + 0.3, z: c.z + 2.6 }, 0.4)];
  }

  update(dt: number): void {
    const r = this.random;
    // Smoke: a slow trickle of puffs that rise, spread and fade.
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.35;
      const puff = this.smoke.find((p) => p.age >= p.life);
      if (puff) {
        puff.age = 0;
        puff.life = 3.5 + r() * 2;
        puff.vx = (r() - 0.5) * 0.3;
        puff.vz = (r() - 0.5) * 0.3;
        puff.vy = 0.7 + r() * 0.4;
        puff.sprite.position.set(this.origin.x - 0.4, this.origin.y + 1.7, this.origin.z + 0.3);
      }
    }
    for (const p of this.smoke) {
      if (p.age >= p.life) {
        p.sprite.material.opacity = 0;
        continue;
      }
      p.age += dt;
      const t = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * (1 - t * 0.7) * dt;
      p.sprite.position.z += p.vz * dt;
      p.sprite.scale.setScalar(0.8 + t * 3.2);
      p.sprite.material.opacity = 0.42 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * (1 - t);
    }
    // Sparks: random crackle from the torn panel.
    for (const s of this.sparks) s.material.opacity = r() < 0.06 ? 1 : Math.max(0, s.material.opacity - dt * 8);
  }
}
