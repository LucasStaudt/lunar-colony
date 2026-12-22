import { mergeOwnedStatic } from '../rendering/mergeStatic.ts';
import {
  BoxGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  type Object3D,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  type Sprite,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { palette } from '../rendering/palette.ts';
import { crateTexture, flagTexture, habitatWallTexture, padTexture, signTexture } from '../rendering/paintedTextures.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { baseLayout } from './structureLayout.ts';
import { basePadY, terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

/**
 * Visual of the damaged starter base (ART_BIBLE §6): lived-in, patched,
 * stencilled; with a flag, cables and a sign pointing at the wreck.
 * Layout numbers come from `baseLayout` so collision matches.
 */
export class StarterBase {
  readonly root = new Group();
  private readonly antennaGlow: Sprite;
  private readonly doorGlow: Sprite;
  private readonly flag: Mesh;
  /** Pad perimeter lamps: dim on emergency power until the panel is fixed. */
  private readonly padLamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 0.15 });
  private brokenPanel: { group: Group; pole: Mesh; board: Mesh } | null = null;
  private repairT = -1;
  private powered = false;
  private readonly doorLight: PointLight;
  private readonly floodLight: PointLight;
  /** 0 by day, 1 at night: lamps work harder in the dark. */
  private night = 0;

  constructor() {
    const b = worldData.base;
    this.root.name = b.id;
    this.root.position.set(b.x, basePadY(), b.z);
    this.root.rotation.y = b.yaw;

    const cream = toon(palette.cream);
    const creamShade = toon(palette.creamShade);
    const metal = toon(palette.metal);
    const ink = toon(palette.inkSoft);
    const petrol = toon(palette.petrol);
    const orange = toon(palette.orange);
    const lamp = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.4 });
    const solar = toon(palette.petrol);

    // Pad: painted disc with markings, thin rim.
    const pad = this.add(new Mesh(new CircleGeometry(worldData.base.padRadius, 8), toon(0xffffff, { map: padTexture() })), 0, 0.07, 0, false, true);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = Math.PI / 8;
    // Rim sits just below the painted disc so the two never z-fight.
    this.add(new Mesh(new CylinderGeometry(worldData.base.padRadius + 0.05, worldData.base.padRadius + 0.3, 0.1, 8), ink), 0, 0.0, 0, false, true).rotation.y = Math.PI / 8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = worldData.base.padRadius - 0.25;
      this.add(new Mesh(new BoxGeometry(0.22, 0.07, 0.22), this.padLamp), Math.sin(a) * r, 0.1, Math.cos(a) * r, false);
    }

    // Habitat: painted wall, dome, door frame, service ring.
    const h = baseLayout.habitat;
    const wall = this.add(new Mesh(new CylinderGeometry(h.radius, h.radius, h.wallHeight, 24, 1, true), toon(0xffffff, { map: habitatWallTexture() })), 0, h.wallHeight / 2 + 0.08, 0);
    wall.rotation.y = Math.PI; // puts the window-free strip at the door
    this.add(new Mesh(new SphereGeometry(h.radius, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), cream), 0, h.wallHeight + 0.08, 0);
    this.add(new Mesh(new TorusGeometry(h.radius + 0.03, 0.08, 6, 32), metal), 0, h.wallHeight + 0.1, 0).rotation.x = Math.PI / 2;
    this.add(new Mesh(new TorusGeometry(h.radius + 0.05, 0.13, 6, 32), ink), 0, 0.25, 0).rotation.x = Math.PI / 2;
    // Dome hatch + vent
    this.add(new Mesh(new CylinderGeometry(0.55, 0.6, 0.18, 12), creamShade), 0, h.wallHeight + h.radius + 0.02, 0);
    this.add(new Mesh(new BoxGeometry(0.5, 0.35, 0.5), metal), 1.2, h.wallHeight + 1.9, -0.6).rotation.z = -0.5;

    // Door: frame, dark recess, warning stripes.
    this.add(new Mesh(new BoxGeometry(1.4, 2.05, 0.45), creamShade), 0, 1.1, h.radius - 0.08);
    this.add(new Mesh(new BoxGeometry(1.0, 1.7, 0.1), petrol), 0, 1.0, h.radius + 0.16, false);
    this.add(new Mesh(new BoxGeometry(1.42, 0.12, 0.47), orange), 0, 2.08, h.radius - 0.08, false);
    this.add(new Mesh(new BoxGeometry(0.16, 0.16, 0.06), lamp), 0.48, 1.25, h.radius + 0.2, false);

    // A torn hull panel lying on the pad (damage story).
    const loose = this.add(new Mesh(new BoxGeometry(1.6, 0.06, 1.0), creamShade), -2.6, 0.13, 3.6);
    loose.rotation.set(0.05, 0.7, 0.12);

    // Solar array (one collapsed) with cables running to the habitat.
    const sp = baseLayout.solarPanel;
    for (const panel of baseLayout.solarPanels) {
      const group = new Group();
      group.position.set(panel.x, 0, panel.z);
      this.root.add(group);
      const poleHeight = panel.broken ? 0.6 : sp.poleHeight;
      const pole = this.add(new Mesh(new CylinderGeometry(0.07, 0.09, sp.poleHeight, 6), metal), 0, poleHeight / 2, 0, true, false, group);
      pole.scale.y = poleHeight / sp.poleHeight;
      const board = this.add(new Mesh(new BoxGeometry(sp.depth, 0.06, sp.width), solar), 0, poleHeight + 0.05, 0, true, false, group);
      board.rotation.z = panel.broken ? 0.9 : -0.55;
      if (panel.broken) {
        board.rotation.x = 0.25;
        this.brokenPanel = { group, pole, board };
      }
      // Thin cream frame lines on the panel
      const frame = this.add(new Mesh(new BoxGeometry(sp.depth + 0.04, 0.03, 0.05), cream), 0, 0.035, 0, false, false, board);
      frame.position.z = 0;
      this.cable(new Vector3(panel.x, 0.12, panel.z), new Vector3(-h.radius * 0.95, 0.12, panel.z * 0.4), ink);
    }

    // Antenna mast with dish and blinking light.
    const ant = baseLayout.antenna;
    this.add(new Mesh(new CylinderGeometry(0.05, 0.1, ant.height, 6), metal), ant.x, ant.height / 2, ant.z);
    // Collins has a striped crown and a split orange receiver, visible from the pod.
    for (let i=0; i<5; i++) {
      const y = ant.height - 4.6 + i*.54;
      this.add(new Mesh(new CylinderGeometry(.19,.19,.54,8),i%2 ? cream : orange),ant.x,y,ant.z);
    }
    const dish = this.add(new Mesh(new SphereGeometry(1.26, 16, 6, 0, Math.PI*2, 0, Math.PI/3), cream), ant.x, ant.height-1.52, ant.z);
    dish.rotation.x = -.94;
    const rim = this.add(new Mesh(new TorusGeometry(1.1,.079,6,24), orange), ant.x, ant.height-1.15, ant.z-.51);
    rim.rotation.x = Math.PI/2-.94;
    for (const side of [-1,1]) {
      const fork = this.add(new Mesh(new BoxGeometry(.16,1.62,.19), orange), ant.x+side*.49,ant.height-.75,ant.z);
      fork.rotation.z = -side*.51;
      this.add(new Mesh(new SphereGeometry(.12,6,4), lamp), ant.x+side*.89,ant.height-.045,ant.z,false);
    }
    this.add(new Mesh(new SphereGeometry(.18, 8, 6), lamp), ant.x, ant.height + .1, ant.z, false);
    this.antennaGlow = createGlow(palette.mustard, 2.7);
    this.antennaGlow.position.set(ant.x, ant.height + 0.1, ant.z);
    this.root.add(this.antennaGlow);
    this.cable(new Vector3(ant.x, 0.12, ant.z), new Vector3(h.radius * 0.8, 0.12, -h.radius * 0.5), ink);

    // Supply crates with stencils.
    const labels = ['SUP-04', 'SUP-11', 'H2O'];
    baseLayout.crates.forEach((c, i) => {
      const box = this.add(new Mesh(new BoxGeometry(c.size, c.size, c.size), toon(0xffffff, { map: crateTexture(labels[i] ?? 'SUP') })), c.x, c.size / 2 + 0.08, c.z);
      box.rotation.y = c.x * 0.7;
    });

    // Colony flag: stiff top bar (no wind on the Moon), slightly crooked.
    const pole = new Group();
    pole.position.set(baseLayout.flag.x, 0, baseLayout.flag.z);
    pole.rotation.z = 0.05;
    this.root.add(pole);
    this.add(new Mesh(new CylinderGeometry(0.035, 0.04, 3.2, 6), metal), 0, 1.6, 0, true, false, pole);
    this.add(new Mesh(new CylinderGeometry(0.025, 0.025, 1.3, 5), metal), 0.65, 3.1, 0, false, false, pole).rotation.z = Math.PI / 2;
    this.flag = this.add(new Mesh(new PlaneGeometry(1.3, 0.8, 6, 2), toon(0xffffff, { map: flagTexture() })), 0.65, 2.68, 0, true, false, pole);
    (this.flag.material as Material).side = DoubleSide;
    this.crumpleFlag();

    // Signpost pointing toward the wreck (local +Z faces the wreck).
    const sign = new Group();
    sign.position.set(baseLayout.sign.x, 0, baseLayout.sign.z);
    sign.rotation.y = baseLayout.sign.yaw;
    this.root.add(sign);
    this.add(new Mesh(new CylinderGeometry(0.05, 0.06, 1.7, 6), metal), 0, 0.85, 0, true, false, sign);
    const plank = this.add(new Mesh(new BoxGeometry(1.2, 0.3, 0.05), toon(0xffffff, { map: signTexture() })), 0, 1.45, 0.05, true, false, sign);
    plank.rotation.y = -Math.PI / 2; // arrow points along +Z
    plank.rotation.z = 0.04;

    // Warm door lamp: the only point light in the scene, no shadows.
    const light = new PointLight(palette.mustard, 16, 13, 2);
    light.position.set(0, 2.5, h.radius + 1);
    this.root.add(light);
    this.doorLight = light;
    // Night floodlight over the pad (off by day; needs the panel fixed).
    this.floodLight = new PointLight(palette.cream, 0, 30, 1.6);
    this.floodLight.position.set(0, 6, 0);
    this.root.add(this.floodLight);
    this.doorGlow = createGlow(palette.mustard, 1.0);
    this.doorGlow.position.set(0.48, 1.25, h.radius + 0.28);
    this.root.add(this.doorGlow);
    // US-03: fewer draw calls (parts kept in fields stay separate).
    mergeOwnedStatic(this, this.root);
  }

  /** M7: Cado stands the fallen panel back up; the pad lamps come on after. */
  repairPanel(instant = false): void {
    if (this.repairT >= 0) return;
    this.repairT = instant ? 1 : 0;
    if (instant) {
      this.applyRepair(1);
      this.powered = true;
      this.padLamp.emissiveIntensity = 1.5;
    }
  }

  /** 0 = full day … 1 = night. */
  setNight(k: number): void {
    this.night = Math.min(1, Math.max(0, k));
  }

  get isPowered(): boolean {
    return this.powered;
  }

  private applyRepair(t: number): void {
    const p = this.brokenPanel;
    if (!p) return;
    const sp = baseLayout.solarPanel;
    const e = 1 - (1 - t) ** 3;
    const height = 0.6 + (sp.poleHeight - 0.6) * e;
    p.pole.scale.y = height / sp.poleHeight;
    p.pole.position.y = height / 2;
    p.board.position.y = height + 0.05;
    p.board.rotation.z = 0.9 + (-0.55 - 0.9) * e;
    p.board.rotation.x = 0.25 * (1 - e);
  }

  /** Visual-only animation (blinking lights, the panel repair). */
  update(elapsed: number, dt = 0): void {
    if (this.repairT >= 0 && this.repairT < 1) {
      this.repairT = Math.min(1, this.repairT + dt / 1.6);
      this.applyRepair(this.repairT);
    }
    if (this.repairT >= 1 && !this.powered) this.powered = true;
    // Lamps flicker on, then stay steady.
    const target = this.powered ? 1.5 + this.night * 1.2 : 0.15;
    const power = Math.max(0,this.repairT);
    this.doorLight.intensity = (16 + this.night * 14)*(.22+.78*power);
    this.floodLight.intensity = this.powered ? this.night * 55 : 0;
    this.padLamp.emissiveIntensity += (target - this.padLamp.emissiveIntensity) * Math.min(1, dt * 3);
    // Collins: a long, soft pulse and a short echo, distinct from the wreck's SOS.
    const phase = elapsed % 3.6;
    const pulse = (center:number, width:number) =>
      .5 + .5*Math.cos(Math.PI*Math.min(1,Math.abs(phase-center)/width));
    const signal = pulse(.68,.63) + .76*pulse(1.67,.29);
    this.antennaGlow.material.opacity = .22 + .16*this.night + signal*(.78-.16*this.night);
    const span = 2.7 + this.night*(1.2+1.4*signal);
    this.antennaGlow.scale.set(span,span,1);
    this.doorGlow.material.opacity = .24+.51*power + Math.sin(elapsed * 1.3) * .08;
  }

  /** A cable lying on the ground between two local points, sagging into the dust. */
  private cable(from: Vector3, to: Vector3, material: Material): void {
    const mid = from.clone().lerp(to, 0.5);
    mid.x += (to.z - from.z) * 0.15;
    mid.z -= (to.x - from.x) * 0.15;
    const points = [from, from.clone().lerp(mid, 0.5), mid, mid.clone().lerp(to, 0.5), to];
    // Follow the real ground (the pad is flat, outside it the terrain is not).
    const cos = Math.cos(this.root.rotation.y);
    const sin = Math.sin(this.root.rotation.y);
    for (const p of points) {
      const wx = this.root.position.x + p.x * cos + p.z * sin;
      const wz = this.root.position.z - p.x * sin + p.z * cos;
      p.y = Math.max(0.1, terrainHeight(wx, wz) - this.root.position.y + 0.06);
    }
    const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 24, 0.035, 5), material);
    tube.receiveShadow = true;
    this.root.add(tube);
  }

  /** Static ripples so the flag reads as fabric, not a board. */
  private crumpleFlag(): void {
    const pos = this.flag.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin((x + 0.65) * 7) * 0.04 * (x + 0.65));
    }
    pos.needsUpdate = true;
    this.flag.geometry.computeVertexNormals();
  }

  private add(mesh: Mesh, x: number, y: number, z: number, castShadow = true, receiveShadow = true, parent: Object3D = this.root): Mesh {
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  }
}

