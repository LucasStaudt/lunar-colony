import { mergeOwnedStatic } from '../rendering/mergeStatic.ts';
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  DoubleSide,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PlaneGeometry,
  type Sprite,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { cargoTexture, scratchTexture } from '../rendering/paintedTextures.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { PulsadorModel } from '../tools/PulsadorModel.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { clamp, hash2 } from '../utils/math.ts';
import type { CargoLayout, MesaLayout } from './arca7Layout.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

const DOOR_OPEN_SECONDS = 1.1;
const BEAM_HEIGHT = 24;

/**
 * Visuals for the M5 story beats around ARCA-7: the sealed cargo container,
 * the Pulsador on its rack, the high rock ("mesa") with Cado's recorder and
 * the escape-pod beacon on the east plateau. Reads no input; Game tells it
 * what happened.
 */
export class Arca7Site {
  readonly root = new Group();
  /** Where the recorder sits on the mesa top (interaction point). */
  readonly recorder: { readonly x: number; readonly y: number; readonly z: number };

  private readonly doorPivot = new Group();
  private doorT = 0;
  private doorOpening = false;
  /** Angle at which the ramp's edge rests on the regolith (terrain is uneven). */
  private doorOpenAngle = Math.PI / 2;
  private readonly rackDevice = new PulsadorModel();
  private readonly radioGlow: Sprite;
  private readonly recorderGlow: Sprite;
  private recorderActive = true;
  private readonly pennant: Mesh;

  private readonly podBeacon = new Group();
  private readonly podGlow: Sprite;
  private readonly podHalo: Sprite;
  private readonly podBeam: Mesh;

  constructor(cargo: CargoLayout, mesa: MesaLayout, scratch: string) {
    this.root.name = 'arca7-site';
    this.radioGlow = createGlow(palette.mustard, 0.9);
    this.buildCargo(cargo, scratch);

    const top = this.buildMesa(mesa);
    this.recorder = top.recorder;
    this.recorderGlow = top.glow;
    this.pennant = top.pennant;

    const pod = worldData.arca7.podBeacon;
    const gy = terrainHeight(pod.x, pod.z);
    this.podBeacon.position.set(pod.x, gy, pod.z);
    this.podBeacon.visible = false;
    this.root.add(this.podBeacon);
    this.add(this.podBeacon, new CylinderGeometry(0.07, 0.12, 4, 6), toon(palette.metal), 0, 2, 0);
    this.podGlow = createGlow(palette.signalRed, 2.6);
    this.podGlow.position.set(0, 4.2, 0);
    this.podHalo = createGlow(palette.signalRed, 5);
    this.podHalo.position.copy(this.podGlow.position);
    // A thin flare going up, soft at the edges and fading with height, so it
    // reads from the far side of the map without becoming a pink wall.
    // Always turned towards the camera around Y (cylindrical billboard).
    const beamMaterial = new MeshBasicMaterial({ map: beamTexture(), color: palette.signalRed, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    const beamGeometry = new PlaneGeometry(1.3, BEAM_HEIGHT);
    beamGeometry.translate(0, BEAM_HEIGHT / 2, 0);
    this.podBeam = new Mesh(beamGeometry, beamMaterial);
    this.podBeam.position.y = 4.2;
    this.podBeacon.add(this.podGlow, this.podHalo, this.podBeam);
    // US-03: fewer draw calls (parts kept in fields stay separate).
    mergeOwnedStatic(this, this.root);
  }

  /** Starts the door animation (or snaps it open, e.g. when loading). */
  openDoor(instant = false): void {
    this.doorOpening = true;
    if (instant) this.doorT = 1;
  }

  get doorProgress(): number {
    return this.doorT;
  }

  /** The rack is empty after the player takes the Pulsador. */
  takePulsador(): void {
    this.rackDevice.root.visible = false;
  }

  /** After the log: the recorder goes quiet and the pod beacon lights up. */
  setLogHeard(): void {
    this.recorderActive = false;
    this.podBeacon.visible = true;
  }

  update(dt: number, elapsed: number, cameraX: number, cameraZ: number): void {
    if (this.doorOpening && this.doorT < 1) this.doorT = Math.min(1, this.doorT + dt / DOOR_OPEN_SECONDS);
    // Heavy hinge: slow start, falls, a small bounce on the regolith.
    const t = this.doorT;
    const fall = t < 0.8 ? (t / 0.8) ** 2.2 : 1 - Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.04;
    this.doorPivot.rotation.x = this.doorOpenAngle * clamp(fall, 0, 1);

    // The emergency radio still loops its message: slow, steady pulse.
    this.radioGlow.material.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 3));

    const blink = elapsed % 1.6 < 0.2;
    this.recorderGlow.material.opacity = this.recorderActive ? (blink ? 1 : 0.15) : 0;
    this.pennant.rotation.y = Math.sin(elapsed * 0.9) * 0.25;

    if (this.podBeacon.visible) {
      const p = elapsed % 2;
      const on = p < 0.12 || (p > 0.3 && p < 0.42);
      this.podGlow.material.opacity = on ? 1 : 0.3;
      this.podHalo.material.opacity = on ? 0.5 : 0.08;
      const beam = this.podBeam.material as MeshBasicMaterial;
      beam.opacity = on ? 0.95 : 0.55;
      const b = this.podBeacon.position;
      this.podBeam.rotation.y = Math.atan2(cameraX - b.x, cameraZ - b.z);
    }
  }

  // ------------------------------------------------------------ cargo bay

  private buildCargo(l: CargoLayout, scratch: string): void {
    const group = new Group();
    group.position.set(l.x, l.y, l.z);
    group.rotation.y = l.yaw;
    this.root.add(group);

    const shell = toon(0xffffff, { map: cargoTexture() });
    const metal = toon(palette.metal);
    const orange = toon(palette.orange);
    const ink = toon(palette.inkSoft);
    const L = l.length;
    const W = l.width;
    const H = l.height;
    const t = 0.1;

    this.add(group, new BoxGeometry(L, t, W), metal, 0, t / 2, 0);
    this.add(group, new BoxGeometry(L + 0.1, t, W + 0.1), shell, 0, H - t / 2, 0);
    this.add(group, new BoxGeometry(L, H, t), shell, 0, H / 2, -W / 2 + t / 2);
    for (const side of [-1, 1]) this.add(group, new BoxGeometry(t, H, W), shell, (side * (L - t)) / 2, H / 2, 0);

    // Inside: scratched message on the back wall, a ceiling strip light, the rack.
    const message = new Mesh(new PlaneGeometry(L - 0.4, H - 0.5), toon(0xffffff, { map: scratchTexture(scratch) }));
    message.position.set(0, H / 2 + 0.05, -W / 2 + t + 0.01);
    message.receiveShadow = true;
    group.add(message);
    this.add(group, new BoxGeometry(L * 0.6, 0.04, 0.12), toon(palette.cream, { emissive: palette.cream, emissiveIntensity: 0.9 }), 0, H - t - 0.03, 0, false);

    const rack = new Group();
    rack.position.set(-0.55, 0, -W / 2 + 0.45);
    group.add(rack);
    for (const x of [-0.3, 0.3]) this.add(rack, new BoxGeometry(0.06, 1.6, 0.06), ink, x, 0.8, 0);
    this.add(rack, new BoxGeometry(0.7, 0.06, 0.3), ink, 0, 1.0, 0);
    this.add(rack, new BoxGeometry(0.7, 0.05, 0.06), orange, 0, 1.5, 0, false);
    this.rackDevice.root.position.set(0, 1.35, 0.05);
    this.rackDevice.root.rotation.z = Math.PI / 2;
    this.rackDevice.setCharges(2);
    rack.add(this.rackDevice.root);

    // Emergency radio on the floor, still looping.
    const radio = new Group();
    radio.position.set(0.75, t, -W / 2 + 0.45);
    group.add(radio);
    this.add(radio, new BoxGeometry(0.5, 0.35, 0.3), toon(palette.cream), 0, 0.175, 0);
    this.add(radio, new BoxGeometry(0.3, 0.12, 0.02), ink, -0.05, 0.2, 0.16, false);
    this.add(radio, new CylinderGeometry(0.01, 0.01, 0.6, 4), metal, 0.2, 0.65, 0, false);
    this.radioGlow.position.set(0.15, 0.3, 0.2);
    radio.add(this.radioGlow);

    // Door frame + the door itself, hinged at the bottom so it opens as a ramp.
    for (const side of [-1, 1]) this.add(group, new BoxGeometry(0.12, H, 0.12), orange, (side * (L - 0.12)) / 2, H / 2, W / 2);
    this.add(group, new BoxGeometry(L, 0.12, 0.12), orange, 0, H - 0.06, W / 2);
    this.doorPivot.position.set(0, 0.04, W / 2 + 0.06);
    group.add(this.doorPivot);
    const doorH = H - 0.16;
    this.add(this.doorPivot, new BoxGeometry(L - 0.24, doorH, 0.08), shell, 0, doorH / 2, 0);
    const wheel = this.add(this.doorPivot, new TorusGeometry(0.22, 0.04, 6, 16), metal, 0, doorH * 0.55, 0.07);
    wheel.rotation.z = 0.4;
    for (const x of [-0.6, 0.6]) this.add(this.doorPivot, new BoxGeometry(0.16, doorH * 0.9, 0.03), ink, x, doorH / 2, 0.055, false);
    this.doorOpenAngle = restingAngle(l, this.doorPivot.position.y, this.doorPivot.position.z, doorH);
  }

  // ------------------------------------------------------------ the mesa

  private buildMesa(m: MesaLayout): { recorder: { x: number; y: number; z: number }; glow: Sprite; pennant: Mesh } {
    const bottom = m.baseY - 1.2;
    const height = m.top - bottom;
    const geometry = facetedColumn(m.radius, height, m.x, m.z);
    const rock = new Mesh(geometry, toon(0xffffff, { vertexColors: true }));
    rock.position.set(m.x, bottom + height / 2, m.z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    this.root.add(rock);

    // Cado's spot: recorder on a little cairn, facing the plateau, plus a pennant
    // that can be seen from the ground (anticipation).
    const pod = worldData.arca7.podBeacon;
    const toPod = Math.atan2(pod.x - m.x, pod.z - m.z);
    const rx = m.x + Math.sin(toPod) * 1.1;
    const rz = m.z + Math.cos(toPod) * 1.1;
    const spot = new Group();
    spot.position.set(rx, m.top, rz);
    spot.rotation.y = toPod;
    this.root.add(spot);
    const stone = toon(palette.rock);
    this.add(spot, new BoxGeometry(0.5, 0.22, 0.4), stone, 0, 0.11, 0).rotation.y = 0.3;
    this.add(spot, new BoxGeometry(0.34, 0.16, 0.3), stone, 0.05, 0.3, 0).rotation.y = -0.2;
    this.add(spot, new BoxGeometry(0.3, 0.18, 0.22), toon(palette.orange), 0, 0.47, 0);
    this.add(spot, new BoxGeometry(0.2, 0.06, 0.02), toon(palette.inkSoft), 0, 0.5, 0.12, false);
    this.add(spot, new CylinderGeometry(0.008, 0.008, 0.45, 4), toon(palette.metal), 0.11, 0.78, 0, false);
    const glow = createGlow(palette.mustard, 0.8);
    glow.position.set(-0.08, 0.6, 0.12);
    spot.add(glow);

    const pole = new Group();
    pole.position.set(m.x - Math.sin(toPod) * 1.4, m.top, m.z - Math.cos(toPod) * 1.4);
    this.root.add(pole);
    this.add(pole, new CylinderGeometry(0.03, 0.03, 1.9, 5), toon(palette.metal), 0, 0.95, 0);
    const flag = new BoxGeometry(0.7, 0.28, 0.02);
    flag.translate(0.36, 0, 0);
    const pennant = this.add(pole, flag, toon(palette.orange), 0, 1.7, 0, false);

    return { recorder: { x: rx, y: m.top, z: rz }, glow, pennant };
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

/** Vertical flare: bright thin core, soft sides, fades out going up. */
function beamTexture(): CanvasTexture {
  const w = 32;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const up = y / (h - 1); // 0 = top of the texture
      const fade = up ** 1.8; // strong at the base (bottom), gone at the top
      for (let x = 0; x < w; x++) {
        const across = Math.abs(x / (w - 1) - 0.5) * 2;
        const soft = Math.exp(-across * across * 9) * 0.55 + Math.exp(-across * across * 60) * 0.45;
        const i = (y * w + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
        image.data[i + 3] = Math.round(255 * soft * fade);
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Falls the door outward until its far edge touches the terrain (sampled at
 * both corners), so the ramp neither floats nor sinks on a slope.
 */
function restingAngle(l: CargoLayout, hingeY: number, hingeZ: number, doorH: number): number {
  const sin = Math.sin(l.yaw);
  const cos = Math.cos(l.yaw);
  const toWorld = (lx: number, lz: number): { x: number; z: number } => ({ x: l.x + lx * cos + lz * sin, z: l.z - lx * sin + lz * cos });
  for (let a = 1.0; a < Math.PI / 2 + 0.7; a += 0.01) {
    const tipY = l.y + hingeY + doorH * Math.cos(a);
    const lz = hingeZ + doorH * Math.sin(a);
    const ground = Math.max(...[-l.length / 2 + 0.3, 0, l.length / 2 - 0.3].map((lx) => {
      const p = toWorld(lx, lz);
      return terrainHeight(p.x, p.z);
    }));
    if (tipY <= ground + 0.06) return a;
  }
  return Math.PI / 2 + 0.7;
}

/**
 * Broken ridge with a flat landing. The rim follows the collision
 * radius so what you see is what you bump into; strata are vertex colours.
 * Non-indexed geometry gives every face its own normal (faceted look).
 */
function facetedColumn(radius: number, height: number, seedX: number, seedZ: number): BufferGeometry {
  const radial = 11;
  const rings = 5;
  const geometry = new CylinderGeometry(radius * 0.97, radius * 1.04, height, radial, rings, false).toNonIndexed();
  const pos = geometry.getAttribute('position');
  const colors: number[] = [];
  // Linear-space shades of the palette rock / regolith (no new colours).
  const top = new Color(palette.regolithLight);
  const mid = new Color(palette.rock);
  const dark = new Color(palette.rock).multiplyScalar(0.82);
  const half = height / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const isTop = y > half - 0.001;
    if (r > 0.01) {
      const a=Math.atan2(z,x);
      const seam=Math.sin(a*3+seedZ)+.6*Math.cos(a*5+seedX);
      const depth=(half-y)/height;
      const jitter=1+.062*seam+depth*(.18+.12*Math.cos(a));
      pos.setX(i,x*jitter);
      pos.setZ(i,z*jitter);
      if(!isTop && depth<.99)pos.setY(i,y+.31*seam);
    }
    const band=hash2(Math.round(x+seedX),Math.round(z+seedZ))<.42;
    const c = isTop ? top : band ? dark : mid;
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
