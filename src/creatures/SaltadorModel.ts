import { CapsuleGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, type MeshToonMaterial, OctahedronGeometry, SphereGeometry } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

/**
 * Saltador ("hopper"): the first alien (GAME_DESIGN §13). Friendly-looking on
 * purpose — the game's tone is Pokémon/Palworld/Minecraft, not horror: a
 * round bean body, big eyes, springy back feet, tiny arms, a little antenna
 * with a glowing tip. Mischief, not menace.
 *
 * Built from primitives, origin at the feet, facing +Z, ~0.75 m tall.
 * Purely visual: `pose()` takes where it is in a hop; the brain lives elsewhere.
 */
export class SaltadorModel {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly head = new Group();
  private readonly footL = new Group();
  private readonly footR = new Group();
  private readonly armL: Mesh;
  private readonly armR: Mesh;
  private readonly antenna = new Group();
  private readonly lids: Mesh[] = [];
  private readonly tip: MeshToonMaterial;
  /** Dizzy stars that circle the head while stunned. */
  private readonly stars = new Group();
  private blinkTimer = 2 + Math.random() * 3;
  private blink = 0;

  constructor(skin: number = palette.petrol) {
    const hide = toon(skin);
    const belly = toon(palette.creamShade);
    const ink = toon(palette.ink);
    const shine = toon(palette.cream);
    this.tip = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 });

    this.root.add(this.body);
    this.body.position.y = 0.36;

    // Bean body: wider than tall, a cream belly patch.
    const trunk = new Mesh(new SphereGeometry(0.34, 20, 14), hide);
    trunk.scale.set(1, 0.9, 0.95);
    trunk.castShadow = true;
    this.body.add(trunk);
    const tummy = new Mesh(new SphereGeometry(0.25, 16, 12), belly);
    tummy.scale.set(1, 1.05, 0.55);
    tummy.position.set(0, -0.05, 0.19);
    this.body.add(tummy);

    // Head is the top of the bean (no neck): eyes, cheeks, antenna.
    this.head.position.set(0, 0.12, 0.05);
    this.body.add(this.head);
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.085, 14, 10), ink);
      eye.scale.set(0.9, 1.15, 0.6);
      eye.position.set(side * 0.13, 0.04, 0.26);
      this.head.add(eye);
      const glint = new Mesh(new SphereGeometry(0.026, 8, 6), shine);
      glint.position.set(side * 0.13 + 0.025, 0.08, 0.31);
      this.head.add(glint);
      // Eyelid: a skin-coloured shell over the eye, shown only while blinking.
      const lid = new Mesh(new SphereGeometry(0.09, 14, 10), hide);
      lid.position.copy(eye.position);
      lid.scale.set(0.95, 1.2, 0.66);
      lid.visible = false;
      this.head.add(lid);
      this.lids.push(lid);
      const cheek = new Mesh(new SphereGeometry(0.045, 10, 8), toon(palette.orange));
      cheek.scale.set(1, 0.6, 0.4);
      cheek.position.set(side * 0.22, -0.06, 0.24);
      this.head.add(cheek);
    }
    // Little smile: a flattened dark capsule.
    const mouth = new Mesh(new CapsuleGeometry(0.012, 0.06, 4, 8), ink);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.06, 0.315);
    this.head.add(mouth);

    // Antenna with a glowing bulb (what draws it to light, and how you spot it at night).
    this.antenna.position.set(0, 0.26, -0.02);
    this.head.add(this.antenna);
    const stalk = new Mesh(new CapsuleGeometry(0.018, 0.2, 4, 6), hide);
    stalk.position.y = 0.11;
    this.antenna.add(stalk);
    const bulb = new Mesh(new SphereGeometry(0.05, 12, 8), this.tip);
    bulb.position.y = 0.24;
    this.antenna.add(bulb);

    // Tiny arms.
    const arm = (side: number): Mesh => {
      const m = new Mesh(new CapsuleGeometry(0.04, 0.1, 4, 8), hide);
      m.position.set(side * 0.26, -0.08, 0.17);
      m.rotation.set(0.6, 0, side * -0.5);
      this.body.add(m);
      return m;
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // Big springy back feet (the "saltador" part).
    for (const [foot, side] of [[this.footL, -1], [this.footR, 1]] as const) {
      foot.position.set(side * 0.24, 0.12, -0.04);
      this.root.add(foot);
      const thigh = new Mesh(new SphereGeometry(0.17, 12, 10), hide);
      thigh.scale.set(0.75, 1, 1.15);
      thigh.castShadow = true;
      foot.add(thigh);
      const sole = new Mesh(new CapsuleGeometry(0.075, 0.3, 4, 8), belly);
      sole.rotation.x = Math.PI / 2;
      sole.position.set(0, -0.1, 0.12);
      foot.add(sole);
    }

    const starMaterial = new MeshBasicMaterial({ color: palette.mustard });
    for (let i = 0; i < 3; i++) {
      const star = new Mesh(new OctahedronGeometry(0.06, 0), starMaterial);
      star.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.28, 0, Math.sin((i / 3) * Math.PI * 2) * 0.28);
      this.stars.add(star);
    }
    this.stars.position.y = 0.5;
    this.stars.visible = false;
    this.body.add(this.stars);

    // Stubby tail for balance.
    const tail = new Mesh(new ConeGeometry(0.07, 0.2, 8), hide);
    tail.rotation.x = -1.9;
    tail.position.set(0, -0.12, -0.32);
    this.body.add(tail);
  }

  /** Stunned: wobbling on the spot, stars round the head, eyes shut. */
  setStunned(on: boolean, elapsed: number): void {
    this.stars.visible = on;
    if (on) {
      this.stars.rotation.y = elapsed * 4;
      this.body.rotation.z = Math.sin(elapsed * 3) * 0.25;
      for (const lid of this.lids) lid.visible = true;
    } else {
      this.body.rotation.z = 0;
    }
  }

  /**
   * hop: 0 standing → crouch (0–0.2) → launch/air (0.2–0.8) → land squash (0.8–1).
   */
  pose(hop: number, elapsed: number, dt: number): void {
    let squash = 0;
    let feet = 0;
    let arms = 0;
    if (hop <= 0) {
      // Idle: breathing bob.
      squash = Math.sin(elapsed * 2.4) * 0.03;
    } else if (hop < 0.2) {
      squash = (hop / 0.2) * 0.22; // crouch
      arms = hop / 0.2;
    } else if (hop < 0.8) {
      const k = (hop - 0.2) / 0.6;
      squash = -0.16 * Math.sin(k * Math.PI); // stretch tall in the air
      feet = Math.sin(k * Math.PI);
      arms = 1 - k;
    } else {
      const k = (hop - 0.8) / 0.2;
      squash = 0.2 * Math.sin(k * Math.PI); // land
    }
    this.body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    this.body.position.y = 0.36 * (1 - squash * 0.6);
    // Feet kick back while airborne.
    for (const foot of [this.footL, this.footR]) foot.rotation.x = -feet * 0.9;
    this.armL.rotation.x = 0.6 - arms * 1.4;
    this.armR.rotation.x = 0.6 - arms * 1.4;
    // Antenna lags behind the body: a springy wobble.
    this.antenna.rotation.x = -squash * 1.8 + Math.sin(elapsed * 3.1) * 0.06;
    this.antenna.rotation.z = Math.sin(elapsed * 2.3) * 0.08;
    this.tip.emissiveIntensity = 1.2 + Math.sin(elapsed * 4) * 0.3;

    // Blink every few seconds.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 0.16;
      this.blinkTimer = 2 + Math.random() * 4;
    }
    this.blink = Math.max(0, this.blink - dt);
    for (const lid of this.lids) lid.visible = this.blink > 0;
  }
}
