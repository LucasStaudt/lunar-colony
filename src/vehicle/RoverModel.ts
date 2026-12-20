import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { DoubleSide, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, type Sprite } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';

const WHEEL_RADIUS = 0.5;
const WHEEL_SPOTS = [
  [-1.0, 1.1],
  [1.0, 1.1],
  [-1.0, -1.1],
  [1.0, -1.1],
] as const;

/**
 * The Base Collins rover, after the Apollo Lunar Roving Vehicle (playtest:
 * "poderia parecer mais com um carro lunar"): an open flat chassis on four
 * treaded wheels under orange fenders, two seats side by side with a
 * T-handle console between them, the umbrella high-gain antenna and TV camera
 * up front, a tool pallet at the back and two small lamps (the game has
 * nights). The astronaut shows in the left seat while driving. Same flat,
 * poster look as the base. Origin on the ground, facing +Z, ~3.2 m long.
 * Stuck: leaning on one side, front-left wheel off on the ground.
 */
export class RoverModel {
  readonly root = new Group();
  private springs=new Group();
  private jet=new Group();
  private exhaust=new Group();
  setModules(hop:boolean,boost:boolean,lit:boolean){
    this.springs.visible=hop;
    this.jet.visible=boost;
    this.exhaust.visible=boost&&lit;
  }
  private readonly body = new Group();
  private readonly wheels: Group[] = [];
  private readonly lights: Sprite[] = [];
  private readonly looseWheel: Group;
  readonly pilot = new PlayerModel();

  constructor() {
    const cream = toon(palette.cream);
    const orange = toon(palette.orange);
    const ink = toon(palette.ink);
    const petrol = toon(palette.petrol);
    const metal = toon(palette.metal);
    const dark = toon(palette.regolithShadow);
    const mustard = toon(palette.mustard);
    this.root.add(this.body);
    const add = (mesh: Mesh, x: number, y: number, z: number, shadow = true): Mesh => {
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      this.body.add(mesh);
      return mesh;
    };

    // Chassis: a thin flat deck on a tube frame, high off the ground.
    add(new Mesh(new BoxGeometry(1.75, 0.1, 3.0), metal), 0, 0.78, 0);
    for (const x of [-0.85, 0.85]) add(new Mesh(new BoxGeometry(0.08, 0.08, 3.2), dark), x, 0.7, 0, false);
    for (const z of [-1.1, 1.1]) add(new Mesh(new BoxGeometry(2.1, 0.07, 0.07), dark), 0, 0.62, z, false);

    // Two seats side by side (petrol webbing on metal frames).
    for (const x of [-0.42, 0.42]) {
      add(new Mesh(new BoxGeometry(0.62, 0.08, 0.55), petrol), x, 1.02, -0.05);
      add(new Mesh(new BoxGeometry(0.62, 0.55, 0.08), petrol), x, 1.3, -0.35);
      for (const sx of [-0.27, 0.27]) add(new Mesh(new BoxGeometry(0.04, 0.22, 0.04), metal), x + sx, 0.92, -0.05, false);
    }
    // Console between the seats with the T-handle.
    add(new Mesh(new BoxGeometry(0.42, 0.3, 0.32), cream), 0, 1.15, 0.45);
    add(new Mesh(new BoxGeometry(0.36, 0.08, 0.02), mustard), 0, 1.22, 0.62, false);
    add(new Mesh(new CylinderGeometry(0.025, 0.025, 0.32, 6), ink), 0, 1.33, 0.3, false);
    add(new Mesh(new BoxGeometry(0.22, 0.04, 0.04), ink), 0, 1.49, 0.3, false);

    // Front: TV camera, the umbrella high-gain antenna, a low-gain helix, an orange stripe.
    add(new Mesh(new BoxGeometry(0.22, 0.2, 0.3), cream), 0.55, 1.18, 1.25);
    add(new Mesh(new CylinderGeometry(0.06, 0.06, 0.12, 8), ink), 0.55, 1.18, 1.43, false).rotation.x = Math.PI / 2;
    add(new Mesh(new CylinderGeometry(0.035, 0.035, 1.12, 6), ink), -0.55, 1.39, 1.24, false);
    const mount = new Group();
    mount.position.set(-0.55, 1.95, 1.24);
    mount.rotation.x = -1.0;
    this.body.add(mount);
    mount.add(new Mesh(new SphereGeometry(0.078, 8, 6), mustard));
    const reflector = cream.clone();
    reflector.side = DoubleSide;
    const dish = new Mesh(new SphereGeometry(0.45, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.8), reflector);
    dish.castShadow = true;
    mount.add(dish);
    const strut = new Mesh(new CylinderGeometry(0.032, 0.032, 0.48, 8), ink);
    strut.position.y = 0.24;
    mount.add(strut);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const rib = new Mesh(new CylinderGeometry(0.011, 0.011, 0.45, 5), metal);
      rib.rotation.set(0, a, -Math.PI / 2.8, 'YXZ');
      rib.position.set(0, 0.225, 0).applyQuaternion(rib.quaternion);
      mount.add(rib);
    }
    add(new Mesh(new CylinderGeometry(0.07, 0.07, 0.6, 8), metal), 0.2, 1.4, 1.15, false);
    add(new Mesh(new BoxGeometry(1.76, 0.1, 0.1), orange), 0, 0.86, 1.5, false);

    // Back: tool pallet with a sample box and a hand tool rack.
    add(new Mesh(new BoxGeometry(1.4, 0.35, 0.7), cream), 0, 1.02, -1.15);
    add(new Mesh(new BoxGeometry(1.42, 0.08, 0.72), orange), 0, 1.0, -1.15, false);
    for (const x of [-0.5, -0.3, 0.6]) add(new Mesh(new CylinderGeometry(0.025, 0.025, 0.9, 6), ink), x, 1.45, -1.48, false);
    add(new Mesh(new BoxGeometry(0.45, 0.06, 0.06), ink), 0.6, 1.88, -1.48, false);

    // Lamps (the LRV had none; the nights here need them).
    for (const side of [-0.7, 0.7]) {
      const lamp = new Mesh(new CylinderGeometry(0.1, 0.1, 0.06, 12), new MeshBasicMaterial({ color: palette.cream }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side, 0.92, 1.56);
      const glow = createGlow(palette.mustard, 1.0);
      glow.position.set(side, 0.92, 1.68);
      this.body.add(lamp, glow);
      this.lights.push(glow);
    }

    // Orange fenders over each wheel (half shells).
    for (const [x, z] of WHEEL_SPOTS) {
      const fender = new Mesh(new CylinderGeometry(WHEEL_RADIUS + 0.1, WHEEL_RADIUS + 0.1, 0.36, 14, 1, true, 0, Math.PI), orange);
      fender.rotation.z = Math.PI / 2;
      fender.position.set(x, WHEEL_RADIUS + 0.02, z);
      fender.material = orange;
      fender.castShadow = true;
      this.body.add(fender);
    }

    // Dark tyres with chevron treads and a contrasting hub.
    const makeWheel = (): Group => {
      const wheel = new Group();
      const drum = new Mesh(new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.32, 16), toon(palette.inkSoft));
      drum.rotation.z = Math.PI / 2;
      drum.castShadow = true;
      wheel.add(drum);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        for (const side of [-1, 1]) {
          const tread = new Mesh(new BoxGeometry(0.16, 0.05, 0.07), ink);
          tread.position.set(side * 0.08, Math.cos(a) * (WHEEL_RADIUS + 0.005), Math.sin(a) * (WHEEL_RADIUS + 0.005));
          tread.rotation.set(-a, side * 0.45, 0);
          wheel.add(tread);
        }
      }
      const hub = new Mesh(new CylinderGeometry(0.16, 0.16, 0.36, 8), metal);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      const rim = new Mesh(new CylinderGeometry(0.285, 0.285, 0.335, 12), mustard);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      return wheel;
    };
    for (const [x, z] of WHEEL_SPOTS) {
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

    this.pilot.seat();
    const suit = this.pilot.root;
    suit.position.set(-0.42, 0.425, -0.044);
    suit.scale.setScalar(0.91);
    suit.visible = false;
    suit.userData.noMerge = true;
    this.body.add(suit);
    add(new Mesh(new BoxGeometry(0.66, 0.05, 0.05), ink), -0.38, 1.32, 0.44);
    const column = add(new Mesh(new CylinderGeometry(0.025, 0.025, 0.53, 6), ink), -0.38, 1.08, 0.54);
    column.rotation.x = -0.39;

    // US-03: was ~145 draw calls (each tread block its own); merge per joint.
    mergeStaticMeshes(this.root);
    const copper=new MeshBasicMaterial({color:0xffa337}),blue=new MeshBasicMaterial({color:0x74fff2});
    for(const side of [-1,1]){
      for(const z of [-1.1,1.1]){
        const hub=new Mesh(new CylinderGeometry(.22,.22,.12,8),copper);
        hub.rotation.z=Math.PI/2;
        hub.position.set(side*1.24,.5,z);
        this.springs.add(hub);
      }
      const pod=new Mesh(new CylinderGeometry(.19,.24,.72,8),toon(0x233347));
      pod.rotation.x=Math.PI/2;
      pod.position.set(side*.64,.86,-1.48);
      this.jet.add(pod);
      const nozzle=new Mesh(new CylinderGeometry(.13,.16,.09,8),blue);
      nozzle.rotation.x=Math.PI/2;
      nozzle.position.set(side*.64,.86,-1.86);
      this.jet.add(nozzle);
      const plume=new Mesh(new CylinderGeometry(.15,.02,.73,7),blue);
      plume.rotation.x=Math.PI/2;
      plume.position.set(side*.64,.86,-2.22);
      this.exhaust.add(plume);
    }
    for(const part of [this.springs,this.jet,this.exhaust]){
      mergeStaticMeshes(part);
      this.body.add(part);
      part.visible=false;
    }
  }

  /** Show the astronaut in the seat (driving) or not (parked, stuck). */
  setDriver(visible: boolean): void {
    this.pilot.root.visible = visible;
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
