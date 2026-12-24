import { Group, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { mapGeometry, mapMaterial } from '../world/models/mapModel.ts';
import type { MapModelId } from '../world/models/mapModels.ts';
import { type CreatureModel, rareHide } from './SaltadorModel.ts';

/**
 * Pedrisco: a living geode shaped like a small armadillo. Basalt bands above,
 * a stone bowl below, a ring of crystals between them; frightened, the two
 * halves shut and it rolls. Sculpted in Blender (tools/blender, `pedrisco`).
 */
export class PedriscoModel implements CreatureModel {
  readonly root = new Group();
  /** Built at ~0.55 m and scaled up: knee-high next to an astronaut (root.scale is the hit squash). */
  private readonly inner = new Group();
  /** Everything that turns over when it rolls. */
  private readonly ball = new Group();
  private readonly face = new Group();
  private readonly legs: Group[] = [];
  private readonly glow: MeshToonMaterial;
  private readonly stars = new Group();
  private blinkTimer = 1 + Math.random() * 3;
  private blink = 0;
  /** 0 = walking, 1 = curled up. */
  private curl = 0;
  private curlTarget = 0;
  /** How far it has turned over while rolling (radians). */
  private spin = 0;
  private readonly radius = 0.26;
  private readonly lidsOfShell: Group[] = [];
  private readonly eyes = new Group();

  constructor(rare = false) {
    const hide = rare ? rareHide() : mapMaterial();
    const glowColor = rare ? palette.amber : palette.moonGlass;
    this.glow = toon(glowColor, { emissive: glowColor, emissiveIntensity: 0.8 }).clone();
    const solid = (id: MapModelId, parent: Group): Mesh => {
      const m = new Mesh(mapGeometry(id), hide);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    this.root.add(this.inner);
    this.inner.scale.setScalar(1.58);
    this.inner.add(this.ball);
    this.ball.position.y = this.radius + 0.06;

    // The geode: a dark heart with a ring of crystals that shows through the open seam.
    const core = new Mesh(new SphereGeometry(0.215, 14, 10), toon(palette.sky));
    core.scale.set(1.06, 0.9, 1);
    this.ball.add(core, new Mesh(mapGeometry('pedrisco-geode'), this.glow));
    for (const id of ['pedrisco-shell', 'pedrisco-base'] as const) {
      const half = new Group();
      this.ball.add(half);
      this.lidsOfShell.push(half);
      solid(id, half);
    }
    this.ball.add(this.face);
    this.face.add(this.eyes);
    this.face.position.set(0, 0.005, 0.265);
    solid('pedrisco-face', this.face);
    // Big round eyes with a dark pupil: this one is afraid of you, not after you.
    const pupil = toon(palette.ink);
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.043, 12, 9), this.glow);
      eye.position.set(side * 0.078, 0.028, 0.052);
      eye.scale.set(0.95, 1.1, 0.6);
      const dot = new Mesh(new SphereGeometry(0.018, 8, 6), pupil);
      dot.position.set(side * 0.072, 0.026, 0.074);
      dot.scale.set(0.8, 1.25, 0.5);
      this.eyes.add(eye, dot);
    }

    // Six stubby legs (they tuck in when it curls up).
    for (const [x, z] of [[-0.17, 0.13], [0.17, 0.13], [-0.19, 0], [0.19, 0], [-0.17, -0.13], [0.17, -0.13]] as const) {
      const leg = new Group();
      leg.position.set(x, 0.07, z);
      solid('pedrisco-leg', leg);
      this.inner.add(leg);
      this.legs.push(leg);
    }

    const starMaterial = new MeshBasicMaterial({ color: palette.mustard });
    for (let i = 0; i < 3; i++) {
      const star = new Mesh(new OctahedronGeometry(0.05, 0), starMaterial);
      star.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.24, 0, Math.sin((i / 3) * Math.PI * 2) * 0.24);
      this.stars.add(star);
    }
    this.stars.position.y = 0.7;
    this.stars.visible = false;
    this.inner.add(this.stars);

    this.pose(0, 0, 0);
    mergeStaticMeshes(this.root);
  }

  /** Curled up (rolling away) or not. */
  setFleeing(on: boolean): void {
    this.curlTarget = on ? 1 : 0;
  }

  /** Rolls forward by `distance` metres (only shows while curled). */
  roll(distance: number): void {
    this.spin = (this.spin + distance * this.curl / (this.radius * 1.58)) % (Math.PI * 2);
  }

  setStunned(on: boolean, elapsed: number): void {
    this.stars.visible = on;
    if (on) {
      this.stars.rotation.y = elapsed * 4;
      this.ball.rotation.z = Math.sin(elapsed * 3) * 0.3;
      this.eyes.visible = false;
      this.glow.emissiveIntensity = 0.3;
      this.curlTarget = 0;
    } else {
      this.ball.rotation.z = 0;
    }
  }

  pose(hop: number, elapsed: number, dt: number): void {
    this.curl += (this.curlTarget - this.curl) * Math.min(1, dt * 10);
    const c = this.curl;
    // Walking: a little waddle in the air, a squash on landing.
    let squash = 0;
    if (hop <= 0) squash = Math.sin(elapsed * 2.6) * 0.03;
    else if (hop < 0.2) squash = (hop / 0.2) * 0.15;
    else if (hop < 0.8) squash = -0.08 * Math.sin(((hop - 0.2) / 0.6) * Math.PI);
    else squash = 0.14 * Math.sin(((hop - 0.8) / 0.2) * Math.PI);
    squash *= 1 - c;
    this.ball.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    this.ball.position.y = (this.radius + 0.06) * (1 - squash * 0.5) - c * 0.05;
    // Curled: face tucked away, turning over as it rolls.
    this.face.visible = c < 0.44;
    // Follow the shortest arc back to rest, even after a very long escape.
    if (this.curlTarget === 0) this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * Math.exp(-dt * 16);
    this.ball.rotation.x = this.spin;
    this.lidsOfShell.forEach((half, i) => {
      const side = i === 0 ? 1 : -1;
      half.rotation.x = -side * 0.31 * (1 - c);
      half.position.y = side * 0.016 * (1 - c);
    });
    for (const [i, leg] of this.legs.entries()) {
      const s = Math.max(0.01, 1 - c);
      leg.scale.setScalar(s);
      leg.position.y = 0.07 + c * 0.1;
      // Little steps while hopping about.
      leg.rotation.x = (1 - c) * Math.sin(elapsed * 14 + i * Math.PI) * (hop > 0 && hop < 0.8 ? 0.6 : 0);
    }
    this.glow.emissiveIntensity = 0.75 + Math.sin(elapsed * 3.3) * 0.19;

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 0.15;
      this.blinkTimer = 1.5 + Math.random() * 3.5;
    }
    this.blink = Math.max(0, this.blink - dt);
    this.eyes.visible = this.blink <= 0;
  }
}
