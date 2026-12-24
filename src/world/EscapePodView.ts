import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { clamp } from '../utils/math.ts';
import { drapeOnGround } from './groundDecal.ts';
import { mapModel } from './models/mapModel.ts';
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

    // Hull, heat shield and the seat behind the hatch: sculpted in tools/blender.
    body.add(mapModel('pod'));
    this.interiorGlow = createGlow(palette.mustard, 0.55);
    this.interiorGlow.position.set(0, 0.12, l.radius * 0.72);
    this.interiorGlow.material.opacity = 0.3;
    body.add(this.interiorGlow);
    this.hatch.position.set(-0.5, 0.1, l.radius + 0.02);
    body.add(this.hatch);
    this.hatch.add(mapModel('pod-door'));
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
