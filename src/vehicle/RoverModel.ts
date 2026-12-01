import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, type Sprite } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';

const WHEEL_RADIUS = 0.5;

/**
 * The Base Collins pressurised rover: a cream box on four fat wheels with a
 * petrol glass cab, orange stripes, a mast with a dish and two headlights.
 * Same flat, poster look as the base. Origin on the ground, facing +Z,
 * ~3.4 m long. Stuck: leaning on one side, front-left wheel off on the ground.
 */
export class RoverModel {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly wheels: Group[] = [];
  private readonly lights: Sprite[] = [];
  private readonly looseWheel: Group;

  constructor() {
    const cream = toon(palette.cream);
    const orange = toon(palette.orange);
    const ink = toon(palette.ink);
    const glass = toon(palette.petrol);
    const metal = toon(palette.regolithShadow);
    this.root.add(this.body);

    const hull = new Mesh(new BoxGeometry(1.9, 0.75, 3.2), cream);
    hull.position.y = 0.95;
    hull.castShadow = true;
    const cab = new Mesh(new BoxGeometry(1.7, 0.7, 1.4), glass);
    cab.position.set(0, 1.62, 0.55);
    cab.castShadow = true;
    const roof = new Mesh(new BoxGeometry(1.8, 0.12, 1.5), cream);
    roof.position.set(0, 2.0, 0.55);
    const stripe = new Mesh(new BoxGeometry(1.94, 0.16, 3.24), orange);
    stripe.position.y = 1.02;
    const bumper = new Mesh(new BoxGeometry(1.95, 0.22, 0.18), ink);
    bumper.position.set(0, 0.66, 1.65);
    const rack = new Mesh(new BoxGeometry(1.6, 0.4, 1.0), metal);
    rack.position.set(0, 1.5, -0.95);
    const mast = new Mesh(new CylinderGeometry(0.04, 0.04, 1.2, 6), ink);
    mast.position.set(-0.6, 2.2, -1.2);
    const dish = new Mesh(new SphereGeometry(0.28, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), cream);
    dish.position.set(-0.6, 2.8, -1.2);
    dish.rotation.x = -0.8;
    this.body.add(hull, cab, roof, stripe, bumper, rack, mast, dish);

    // Headlights: small cream discs with a glow.
    for (const side of [-0.65, 0.65]) {
      const lamp = new Mesh(new CylinderGeometry(0.13, 0.13, 0.06, 12), new MeshBasicMaterial({ color: palette.cream }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side, 1.05, 1.62);
      const glow = createGlow(palette.mustard, 1.1);
      glow.position.set(side, 1.05, 1.75);
      this.body.add(lamp, glow);
      this.lights.push(glow);
    }

    // Fat wheels with cream hubs.
    const makeWheel = (): Group => {
      const wheel = new Group();
      const tyre = new Mesh(new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.38, 14), ink);
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      const hub = new Mesh(new CylinderGeometry(0.2, 0.2, 0.4, 8), cream);
      hub.rotation.z = Math.PI / 2;
      wheel.add(tyre, hub);
      return wheel;
    };
    for (const [x, z] of [
      [-1.05, 1.1],
      [1.05, 1.1],
      [-1.05, -1.1],
      [1.05, -1.1],
    ] as const) {
      const holder = new Group();
      holder.position.set(x, WHEEL_RADIUS, z);
      const wheel = makeWheel();
      holder.add(wheel);
      this.body.add(holder);
      this.wheels.push(wheel);
    }
    // The wheel that came off (shown only while stuck).
    this.looseWheel = makeWheel();
    this.looseWheel.position.set(-2.2, 0.2, 1.6);
    this.looseWheel.rotation.set(0.3, 0.6, Math.PI / 2);
    this.root.add(this.looseWheel);
  }

  /** Stuck: tilted onto its missing wheel, lights off. Repaired: back on four wheels. */
  setStuck(stuck: boolean): void {
    this.looseWheel.visible = stuck;
    this.wheels[0]!.visible = !stuck;
    this.body.rotation.set(stuck ? 0.08 : 0, 0, stuck ? -0.22 : 0);
    this.body.position.y = stuck ? -0.25 : 0;
    for (const l of this.lights) l.visible = !stuck;
  }

  /** Where it is and how it sits on the ground. */
  setPose(x: number, y: number, z: number, yaw: number, pitch: number, roll: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(pitch, yaw, roll, 'YXZ');
  }

  /** Roll the wheels by the distance driven this frame. */
  spinWheels(distance: number): void {
    for (const w of this.wheels) w.rotation.x += distance / WHEEL_RADIUS;
  }
}
