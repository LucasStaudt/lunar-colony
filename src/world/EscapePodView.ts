import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, TorusGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { clamp } from '../utils/math.ts';
import { drapeOnGround } from './groundDecal.ts';
import type { PodLayout } from './podLayout.ts';

/**
 * Escape pod visual: a stubby capsule on its side, charred heat shield, a
 * round hatch facing the base (opens outward), scorch on the regolith.
 */
export class EscapePodView {
  readonly root = new Group();
  private readonly hatch = new Group();
  private hatchT = 0;
  private opening = false;
  private readonly interiorGlow;

  constructor(l: PodLayout) {
    this.root.name = 'escape-pod';
    // Scorch mark under it.
    // Follows the ground (a flat disc floated over dips; see groundDecal.ts).
    const scorchGeometry = new RingGeometry(0, 3.2, 20, 5);
    scorchGeometry.rotateX(-Math.PI / 2);
    drapeOnGround(scorchGeometry, l.x, l.z, 0, 0.05);
    const scorch = new Mesh(scorchGeometry, new MeshBasicMaterial({ color: palette.inkSoft, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.root.add(scorch);

    const body = new Group();
    body.position.set(l.x, l.y, l.z);
    body.rotation.y = l.facing; // local +Z = hatch side, local X = pod axis
    this.root.add(body);

    const cream = toon(palette.cream);
    const orange = toon(palette.orange);
    const ink = toon(palette.inkSoft);
    const metal = toon(palette.metal);
    const shell = new Mesh(new CylinderGeometry(l.radius, l.radius * 0.8, l.length * 0.7, 14), cream);
    shell.rotation.z = Math.PI / 2;
    shell.castShadow = shell.receiveShadow = true;
    body.add(shell);
    const nose = new Mesh(new SphereGeometry(l.radius * 0.8, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cream);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = l.length * 0.35;
    nose.castShadow = true;
    body.add(nose);
    // Charred heat shield at the base end.
    const shield = new Mesh(new CylinderGeometry(l.radius * 1.08, l.radius * 1.08, 0.25, 14), ink);
    shield.rotation.z = Math.PI / 2;
    shield.position.x = -l.length * 0.36;
    shield.castShadow = true;
    body.add(shield);
    for (const x of [-0.6, 0.5]) {
      const band = new Mesh(new TorusGeometry(l.radius * (x < 0 ? 1.0 : 0.92), 0.05, 5, 20), orange);
      band.rotation.y = Math.PI / 2;
      band.position.x = x;
      body.add(band);
    }
    // Hatch frame and the door (hinged on its left edge).
    const frame = new Mesh(new TorusGeometry(0.5, 0.07, 6, 18), metal);
    frame.position.set(0, 0.1, l.radius * 0.97);
    body.add(frame);
    const dark = new Mesh(new CircleGeometry(0.48, 18), ink);
    dark.position.set(0, 0.1, l.radius * 0.95);
    body.add(dark);
    this.interiorGlow = createGlow(palette.mustard, 0.9);
    this.interiorGlow.position.set(0, 0.1, l.radius * 0.7);
    this.interiorGlow.material.opacity = 0.3;
    body.add(this.interiorGlow);
    this.hatch.position.set(-0.5, 0.1, l.radius + 0.02);
    body.add(this.hatch);
    const door = new Mesh(new CylinderGeometry(0.5, 0.5, 0.08, 18), orange);
    door.rotation.x = Math.PI / 2;
    door.position.x = 0.5;
    door.castShadow = true;
    this.hatch.add(door);
    const wheel = new Mesh(new TorusGeometry(0.2, 0.035, 5, 14), metal);
    wheel.position.set(0.5, 0, 0.06);
    this.hatch.add(wheel);
    const stencil = new Mesh(new BoxGeometry(0.5, 0.07, 0.02), ink);
    stencil.position.set(0.5, -0.3, 0.05);
    this.hatch.add(stencil);
  }

  openHatch(instant = false): void {
    this.opening = true;
    if (instant) this.hatchT = 1;
  }

  update(dt: number, elapsed: number): void {
    if (this.opening && this.hatchT < 1) this.hatchT = Math.min(1, this.hatchT + dt / 0.9);
    const t = this.hatchT;
    const eased = 1 - (1 - t) ** 3;
    this.hatch.rotation.y = -1.9 * clamp(eased, 0, 1);
    // Someone inside: a faint warm flicker until the hatch opens.
    this.interiorGlow.material.opacity = this.opening ? 0.7 : 0.18 + 0.1 * Math.sin(elapsed * 2.1);
  }
}
