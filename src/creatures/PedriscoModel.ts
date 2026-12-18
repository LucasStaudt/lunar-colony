import { TorusGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import type { CreatureModel } from './SaltadorModel.ts';

/**
 * A lunar geode. Two basalt hemispheres slide shut over a luminous fault.
 * The craters and mineral teeth belong to the shell, not the face.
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
    const shell = toon(rare ? palette.ink : palette.basalt);
    const plate = toon(rare ? palette.inkSoft : palette.regolithShadow);
    const dark = toon(palette.sky);
    const glowColor = rare ? palette.amber : palette.moonGlass;
    this.glow = toon(glowColor, { emissive: glowColor, emissiveIntensity: 0.8 }).clone();
    const vein = toon(rare ? palette.orange : palette.mineral, { emissive: glowColor, emissiveIntensity: 0.14 });
    this.root.add(this.inner);
    this.inner.scale.setScalar(1.58);
    this.inner.add(this.ball);
    this.ball.position.y = this.radius + 0.06;

    const core = new Mesh(new IcosahedronGeometry(0.255, 1), dark);
    core.scale.set(1.135, 0.97, 1.04);
    core.castShadow = true;
    this.ball.add(core);
    for (const side of [1, -1]) {
      const half = new Group();
      this.ball.add(half);
      this.lidsOfShell.push(half);
      const crust = new Mesh(new SphereGeometry(0.272, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), side === 1 ? plate : shell);
      crust.geometry.computeVertexNormals();
      crust.scale.set(1.09, side === 1 ? 0.91 : 0.83, 1.02);
      crust.rotation.x = side === 1 ? 0 : Math.PI;
      crust.castShadow = true;
      half.add(crust);
      const seam = new Mesh(new TorusGeometry(0.265, 0.01, 5, 12), vein);
      seam.rotation.x = Math.PI / 2;
      seam.scale.set(1.09, 1.02, 1);
      half.add(seam);
      // Crater rims and dark floors, like the meteor impacts in the world.
      for (const [x, z, r] of [[-0.104, 0.193, 0.053], [0.145, 0.155, 0.034], [0.04, -0.164, 0.057]] as const) {
        const y = side * (side === 1 ? 0.243 : 0.222) * Math.sqrt(1 - (x / 0.296) ** 2 - (z / 0.277) ** 2);
        const crater = new Group();
        crater.position.set(x, y, z);
        crater.lookAt(x * 1.75, y * 2, z * 1.8);
        half.add(crater);
        crater.add(new Mesh(new TorusGeometry(r, 0.011, 5, 9), toon(rare ? palette.visorGold : palette.regolithMid)));
        const pit = new Mesh(new SphereGeometry(r, 9, 6), dark);
        pit.scale.z = 0.08;
        crater.add(pit);
      }
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const chip = new Mesh(new OctahedronGeometry(0.034, 0), i % 3 === 0 ? this.glow : vein);
        chip.scale.set(0.68, i % 2 ? 0.86 : 1.42, 0.64);
        chip.position.set(Math.sin(a) * 0.287, side * 0.033, Math.cos(a) * 0.268);
        chip.rotation.z = side * Math.sin(a) * 0.36;
        half.add(chip);
      }
      if (side === 1 && rare) {
        for (const x of [-0.08, 0, 0.08]) {
          const shard = new Mesh(new OctahedronGeometry(0.045), this.glow);
          shard.position.set(x, 0.258, 0.04);
          shard.scale.y = x === 0 ? 2.15 : 1.41;
          shard.rotation.z = -x * 5;
          half.add(shard);
        }
      }
    }
    this.ball.add(this.face);
    this.face.add(this.eyes);
    this.face.position.z = 0.245;
    for (const side of [-1, 1]) {
      const socket = new Mesh(new SphereGeometry(0.072, 12, 8), dark);
      socket.position.set(side * 0.088, 0, 0.001);
      socket.scale.set(1.1, 1.07, 0.56);
      this.face.add(socket);
      const eye = new Mesh(new SphereGeometry(0.052, 12, 8), this.glow);
      eye.position.set(side * 0.088, 0, 0.032);
      eye.scale.set(1, 1.17, 0.42);
      this.eyes.add(eye);
      const pupil = new Mesh(new SphereGeometry(0.032, 10, 8), dark);
      pupil.scale.set(0.95, 1.3, 0.42);
      pupil.position.set(side * 0.084, 0.002, 0.048);
      this.eyes.add(pupil);
      const glint = new Mesh(new SphereGeometry(0.011, 6, 4), this.glow);
      glint.position.set(side * 0.084 - 0.01, 0.023, 0.061);
      this.eyes.add(glint);
    }

    // Four stubby legs (they tuck in when it curls up).
    for (const [x, z] of [[-0.14, 0.1], [0.14, 0.1], [-0.14, -0.1], [0.14, -0.1]] as const) {
      const leg = new Group();
      leg.position.set(x, 0.07, z);
      const foot = new Mesh(new DodecahedronGeometry(0.06, 0), shell);
      foot.scale.set(1, 0.8, 1.2);
      foot.castShadow = true;
      leg.add(foot);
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
