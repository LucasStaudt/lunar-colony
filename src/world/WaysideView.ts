import { BoxGeometry, type BufferGeometry, CanvasTexture, CylinderGeometry, DodecahedronGeometry, Group, type Material, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { PedriscoModel } from '../creatures/PedriscoModel.ts';
import type { WaysideKind } from '../progression/wayside.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { type CapsuleCollider } from './collision.ts';
import { propCollider } from './propColliders.ts';
import { wayside } from './regions.ts';
import { terrainHeight } from './terrainHeight.ts';

const lampColor = 0xffc46a;

function mesh(parent: Object3D, geo: BufferGeometry, mat: Material, x: number, y: number, z: number): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w: number, h: number, d: number): BoxGeometry => new BoxGeometry(w, h, d);
const rod = (r: number, h: number, r2 = r): CylinderGeometry => new CylinderGeometry(r, r2, h, 7);

function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map });
}

const TRACE = 96;

/** Collision of the stops, in world space. */
export function waysideColliders(): CapsuleCollider[] {
  const at = (kind: WaysideKind, part: string, dx: number, dz: number, yaw: number, half: number, radius: number, y: number, top?: number): CapsuleCollider =>
    propCollider(`${wayside[kind].id}-${part}`, wayside[kind].x + dx, wayside[kind].z + dz, yaw, top === undefined ? { half, radius, y } : { half, radius, y, top });
  return [
    at('lookout', 'chair1', -0.75, 0, 0, 0.1, 0.33, 0.35),
    at('lookout', 'chair2', 0.75, 0, 0, 0.1, 0.33, 0.35),
    at('lookout', 'lamp', 0, -0.95, 0, 0, 0.14, 0, 1.9),
    at('hearth', 'stove', 0, 0, 0, 0, 0.36, 0, 0.65),
    at('capsule', 'box', 0, 0, 0, 0.3, 0.38, 0.12),
    at('capsule', 'plate', -1.25, -0.3, 0, 0, 0.14, 0, 1),
    at('needle', 'desk', 0, 0, 0, 0.36, 0.38, 0.45),
  ];
}

/** Four handmade stops. Each one changes for good when the player uses it. */
export class WaysideView {
  readonly root = new Group();
  private readonly sites = new Map<WaysideKind, Group>();
  // lookout, hearth
  private readonly lantern = createGlow(lampColor, 5);
  private readonly wick = new MeshBasicMaterial({ color: 0x4a4038 });
  private readonly ember = createGlow(0xff8a3c, 3.2);
  private readonly coil = new MeshBasicMaterial({ color: 0x40302c });
  private readonly pedriscos: { model: PedriscoModel; angle: number }[] = [];
  // capsule
  private readonly lid = new Group();
  private readonly drawing: Mesh;
  // needle
  private readonly trace: { ctx: CanvasRenderingContext2D; map: CanvasTexture; values: number[]; next: number };
  private readonly arm = new Group();

  constructor() {
    this.root.name = 'wayside';
    this.root.userData.noMerge = true;
    const cream = toon(palette.cream), orange = toon(palette.orange), petrol = toon(palette.petrol);
    const metal = toon(palette.metal), ink = toon(palette.inkSoft);
    const site = (kind: WaysideKind): { g: Group; fixed: Group } => {
      const g = new Group(), fixed = new Group();
      g.position.set(wayside[kind].x, terrainHeight(wayside[kind].x, wayside[kind].z), wayside[kind].z);
      g.add(fixed);
      this.root.add(g);
      this.sites.set(kind, g);
      return { g, fixed };
    };

    {
      const { g, fixed } = site('lookout');
      // Both chairs look at the Earth, low over the southern horizon.
      g.rotation.y = 0;
      for (const [x, tilt] of [[-0.75, 0.12], [0.75, -0.1]] as const) {
        const chair = new Group();
        chair.position.x = x;
        chair.rotation.y = tilt;
        fixed.add(chair);
        mesh(chair, box(0.62, 0.05, 0.56), x < 0 ? orange : petrol, 0, 0.46, 0).rotation.x = 0.1;
        mesh(chair, box(0.62, 0.72, 0.05), x < 0 ? orange : petrol, 0, 0.82, -0.36).rotation.x = -0.32;
        for (const sx of [-0.29, 0.29]) for (const lean of [0.55, -0.55]) mesh(chair, rod(0.02, 0.72), metal, sx, 0.25, 0).rotation.x = lean;
        mergeStaticMeshes(chair);
      }
      mesh(fixed, box(0.34, 0.3, 0.34), ink, 0, 0.14, 0.12);
      mesh(fixed, new CylinderGeometry(0.06, 0.05, 0.13, 9), cream, 0.06, 0.36, 0.12);
      mesh(fixed, rod(0.04, 2), metal, 0, 1, -0.95);
      mesh(fixed, rod(0.13, 0.05, 0.16), petrol, 0, 2.28, -0.95);
      mesh(fixed, rod(0.13, 0.05), petrol, 0, 1.98, -0.95);
      mergeStaticMeshes(fixed);
      mesh(g, rod(0.09, 0.25), this.wick, 0, 2.13, -0.95);
      this.lantern.position.set(0, 2.13, -0.95);
      g.add(this.lantern);
    }
    {
      const { g, fixed } = site('hearth');
      mesh(fixed, new CylinderGeometry(0.32, 0.4, 0.5, 9), petrol, 0, 0.26, 0);
      mesh(fixed, new CylinderGeometry(0.36, 0.36, 0.06, 9), cream, 0, 0.54, 0);
      mesh(fixed, new CylinderGeometry(0.36, 0.36, 0.05, 9), cream, 0, 0.86, 0);
      for (let i = 0; i < 3; i++) mesh(fixed, rod(0.02, 0.3), metal, 0.3 * Math.sin(i * 2.09), 0.7, 0.3 * Math.cos(i * 2.09));
      const stone = new DodecahedronGeometry(1);
      for (let i = 0; i < 9; i++) {
        const r = 0.13 + 0.07 * Math.abs(Math.sin(i * 3));
        mesh(fixed, stone, toon(i % 2 ? palette.rock : palette.regolithShadow), 0.85 * Math.sin(i * 0.7), r * 0.3, 0.85 * Math.cos(i * 0.7)).scale.setScalar(r);
      }
      mergeStaticMeshes(fixed);
      for (let i = 0; i < 3; i++) mesh(g, new TorusGeometry(0.2, 0.026, 5, 18), this.coil, 0, 0.62 + i * 0.08, 0).rotation.x = Math.PI / 2;
      this.ember.position.y = 0.72;
      g.add(this.ember);
      for (const angle of [0.5, 2.5, 4.5]) {
        const model = new PedriscoModel();
        model.root.position.set(1.5 * Math.sin(angle), 0, 1.5 * Math.cos(angle));
        model.root.rotation.y = angle + Math.PI;
        model.root.scale.setScalar(0.62);
        g.add(model.root);
        this.pedriscos.push({ model, angle });
      }
    }
    {
      const { g, fixed } = site('capsule');
      mesh(fixed, box(1.3, 0.62, 0.8), petrol, 0, 0.12, 0).rotation.z = 0.05;
      for (const x of [-0.45, 0.45]) mesh(fixed, box(0.1, 0.65, 0.84), orange, x, 0.13, 0).rotation.z = 0.05;
      mesh(fixed, rod(0.035, 1.1), metal, -1.25, 0.5, -0.3);
      const plate = picture(256, 160, (c) => {
        c.fillStyle = '#e0a83a';
        c.fillRect(0, 0, 256, 160);
        c.strokeStyle = '#2a2622';
        c.lineWidth = 8;
        c.strokeRect(10, 10, 236, 140);
        // A house under a tree: no words needed.
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(70, 122); c.lineTo(70, 82); c.lineTo(104, 54); c.lineTo(138, 82); c.lineTo(138, 122); c.closePath();
        c.moveTo(184, 122); c.lineTo(184, 88);
        c.moveTo(208, 66); c.arc(184, 66, 24, 0, Math.PI * 2);
        c.stroke();
      });
      mesh(fixed, box(0.74, 0.48, 0.04), ink, -1.25, 1.12, -0.3);
      for (const s of [1, -1]) {
        const face = mesh(fixed, new PlaneGeometry(0.7, 0.44), plate, -1.25, 1.12, -0.3 + s * 0.026);
        if (s < 0) face.rotation.y = Math.PI;
      }
      mergeStaticMeshes(fixed);
      this.lid.position.set(0, 0.44, -0.4);
      mesh(this.lid, box(1.34, 0.09, 0.84), cream, 0, 0, 0.4);
      g.add(this.lid);
      const paper = picture(320, 224, (c) => {
        c.fillStyle = '#f7efdc';
        c.fillRect(0, 0, 320, 224);
        c.fillStyle = '#1b2440';
        c.fillRect(12, 12, 296, 120);
        c.fillStyle = '#c9c4b8';
        c.fillRect(12, 124, 296, 88);
        c.fillStyle = '#4f8fd0';
        c.beginPath(); c.arc(250, 52, 25, 0, 7); c.fill();
        c.fillStyle = '#6fa858';
        c.beginPath(); c.arc(243, 46, 10, 0, 7); c.arc(258, 60, 8, 0, 7); c.fill();
        c.fillStyle = '#d4622a';
        c.fillRect(70, 92, 78, 56);
        c.beginPath(); c.moveTo(60, 92); c.lineTo(109, 56); c.lineTo(158, 92); c.fill();
        c.fillStyle = '#ffd27a';
        c.fillRect(98, 112, 24, 36);
        c.strokeStyle = '#2a2622';
        c.lineWidth = 4;
        for (const [x, h] of [[180, 40], [204, 28], [226, 34]] as const) {
          c.beginPath();
          c.arc(x, 176 - h, 8, 0, 7);
          c.moveTo(x, 184 - h); c.lineTo(x, 172); c.moveTo(x - 10, 160); c.lineTo(x + 10, 160);
          c.stroke();
        }
      });
      this.drawing = mesh(g, new PlaneGeometry(0.76, 0.53), paper, 0, 0.62, 0.05);
      this.drawing.rotation.x = -0.5;
    }
    {
      const { g, fixed } = site('needle');
      mesh(fixed, box(1.3, 0.1, 0.72), cream, 0, 0.78, 0);
      for (const x of [-0.55, 0.55]) mesh(fixed, box(0.1, 0.78, 0.6), petrol, x, 0.38, 0);
      mesh(fixed, box(0.34, 0.3, 0.42), orange, -0.42, 0.97, 0);
      const drum = mesh(fixed, new CylinderGeometry(0.2, 0.2, 0.72, 16), metal, 0.2, 1.02, -0.05);
      drum.rotation.z = Math.PI / 2;
      mesh(fixed, rod(0.03, 1.5), metal, -0.55, 1.4, -0.28);
      mesh(fixed, box(0.6, 0.3, 0.03), toon(palette.signalRed), -0.55, 1.98, -0.28);
      mergeStaticMeshes(fixed);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 160;
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      this.trace = { ctx: canvas.getContext('2d')!, map, values: new Array<number>(TRACE).fill(0), next: 0 };
      const paper = mesh(g, new PlaneGeometry(0.72, 0.45), new MeshBasicMaterial({ map }), 0.2, 1.06, 0.2);
      paper.rotation.x = -0.32;
      this.arm.position.set(-0.24, 1.08, 0.26);
      mesh(this.arm, box(0.36, 0.014, 0.014), toon(palette.signalRed), 0.18, 0, 0);
      g.add(this.arm);
      this.drawTrace();
    }
  }

  private drawTrace(): void {
    const { ctx, map, values } = this.trace;
    ctx.fillStyle = '#f3ead6';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = 'rgba(47,93,98,.28)';
    ctx.lineWidth = 1;
    for (let y = 20; y < 160; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#b3281c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    values.forEach((v, i) => ctx.lineTo((i / (TRACE - 1)) * 256, 80 - v * 62));
    ctx.stroke();
    map.needsUpdate = true;
  }

  /**
   * `needle` is what the seismograph feels (-1..1),
   * `awake` which stops have been used.
   */
  update(x: number, z: number, time: number, dt: number, daylight: number, needle: number, awake: (kind: WaysideKind) => boolean): void {
    for (const [kind, g] of this.sites) g.visible = Math.hypot(x - wayside[kind].x, z - wayside[kind].z) < (kind === 'lookout' ? 130 : 75);
    if (this.sites.get('lookout')!.visible) {
      const on = awake('lookout');
      this.wick.color.setHex(on ? 0xffe0a0 : 0x4a4038);
      this.lantern.visible = on;
      this.lantern.material.opacity = (0.95 - 0.5 * daylight) * (0.94 + 0.06 * Math.sin(time * 7));
    }
    if (this.sites.get('hearth')!.visible) {
      const on = awake('hearth');
      this.coil.color.setHex(on ? 0xff8438 : 0x40302c);
      this.ember.visible = on;
      this.ember.material.opacity = 0.55 + 0.1 * Math.sin(time * 5);
      for (const [i, p] of this.pedriscos.entries()) {
        p.model.setFleeing?.(!on);
        const beat = (time * 0.9 + i * 0.33) % 1;
        const hop = on && beat < 0.45 ? beat / 0.45 : 0;
        p.model.root.position.y = terrainHeight(wayside.hearth.x + 1.5 * Math.sin(p.angle), wayside.hearth.z + 1.5 * Math.cos(p.angle))
          - this.sites.get('hearth')!.position.y + 0.42 * 4 * hop * (1 - hop);
        p.model.pose(hop, time + i, dt);
      }
    }
    if (this.sites.get('capsule')!.visible) {
      const open = awake('capsule') ? 1 : 0;
      this.lid.rotation.x += (-1.95 * open - this.lid.rotation.x) * Math.min(1, dt * 4);
      this.drawing.visible = this.lid.rotation.x < -0.7;
    }
    if (this.sites.get('needle')!.visible) {
      this.arm.rotation.z = needle * 0.5;
      this.trace.next -= dt;
      if (this.trace.next <= 0 && dt > 0) {
        this.trace.next = 0.05;
        this.trace.values.shift();
        this.trace.values.push(needle);
        this.drawTrace();
      }
    }
  }
}
