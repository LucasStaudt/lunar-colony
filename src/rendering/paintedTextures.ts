import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { createRandom } from '../utils/math.ts';
import { css } from './palette.ts';

/**
 * Hand-painted-looking textures generated at runtime (no external assets).
 * Every human object gets wear: seams, rivets, stencils, scuffs (ART_BIBLE §1, §6).
 */

const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const textures: CanvasTexture[] = [];

function canvas(width: number, height: number): { ctx: CanvasRenderingContext2D; tex: () => CanvasTexture } {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  const ctx = el.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  return {
    ctx,
    tex: () => {
      const t = new CanvasTexture(el);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      textures.push(t);
      return t;
    },
  };
}

/** Soft blotches + speckles so flat colour never looks factory-new. */
function grime(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number): void {
  const random = createRandom(seed);
  for (let i = 0; i < amount; i++) {
    const x = random() * w;
    const y = random() * h;
    const r = 4 + random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = random() < 0.8;
    g.addColorStop(0, dark ? 'rgba(42,38,34,0.10)' : 'rgba(255,250,235,0.12)');
    g.addColorStop(1, 'rgba(42,38,34,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < amount * 6; i++) {
    ctx.fillStyle = `rgba(42,38,34,${0.05 + random() * 0.12})`;
    ctx.fillRect(random() * w, random() * h, 1 + random() * 2, 1 + random() * 2);
  }
}

/** Dirt creeping up from the bottom edge (things sit in regolith dust). */
function dustLine(ctx: CanvasRenderingContext2D, w: number, h: number, height: number): void {
  const g = ctx.createLinearGradient(0, h, 0, h - height);
  g.addColorStop(0, 'rgba(111,106,98,0.55)');
  g.addColorStop(1, 'rgba(111,106,98,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h - height, w, height);
}

function seams(ctx: CanvasRenderingContext2D, w: number, h: number, spacing: number, rivetRows: number[]): void {
  ctx.strokeStyle = 'rgba(42,38,34,0.35)';
  ctx.lineWidth = 2;
  for (let x = spacing / 2; x < w; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(42,38,34,0.45)';
    for (const ry of rivetRows) {
      ctx.beginPath();
      ctx.arc(x - 6, ry * h, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 6, ry * h, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function stencil(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, alpha = 0.9): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  // Stencil bridges: thin gaps cut through the letters.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(x - 4, y - size * 0.06, ctx.measureText(text).width + 8, size * 0.07);
  ctx.restore();
}

function scorch(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, 'rgba(30,26,22,0.85)');
  g.addColorStop(0.5, 'rgba(60,50,40,0.45)');
  g.addColorStop(1, 'rgba(60,50,40,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Habitat wall: wraps once around the cylinder (u) and covers its height (v). */
export function habitatWallTexture(): CanvasTexture {
  // 1024 px around 16 m of wall, 152 px over 2.4 m: square texels, no stretched text.
  const w = 1024;
  const h = 152;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.cream;
  ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, 11, 40);
  seams(ctx, w, h, 128, [0.08, 0.92]);

  // Petrol service band with warm windows.
  ctx.fillStyle = css.petrol;
  ctx.fillRect(0, h * 0.28, w, h * 0.16);
  for (let x = 40; x < w; x += 128) {
    if (x > 440 && x < 600) continue; // door side
    ctx.fillStyle = css.mustard;
    ctx.fillRect(x, h * 0.3, 46, h * 0.12);
    ctx.fillStyle = 'rgba(255,240,200,0.6)';
    ctx.fillRect(x + 4, h * 0.31, 10, h * 0.04);
  }
  // Orange base stripe
  ctx.fillStyle = css.orange;
  ctx.fillRect(0, h * 0.78, w, h * 0.07);
  // Patch plate (repair)
  ctx.fillStyle = '#e2d6bb';
  ctx.fillRect(760, 72, 56, 36);
  ctx.strokeStyle = 'rgba(42,38,34,0.5)';
  ctx.strokeRect(760, 72, 56, 36);
  ctx.fillStyle = 'rgba(42,38,34,0.55)';
  for (const [px, py] of [[764, 76], [812, 76], [764, 104], [812, 104]] as const) ctx.fillRect(px - 2, py - 2, 3, 3);

  stencil(ctx, 'HAB-01', 120, h * 0.6, 26, css.ink, 0.8);
  stencil(ctx, 'LC · 7', 230, h * 0.6, 18, css.orange);
  stencil(ctx, 'O2 ▲ 40', 640, h * 0.62, 16, css.petrol, 0.75);
  scorch(ctx, 930, h * 0.3, 60, 25);
  dustLine(ctx, w, h, 40);
  return tex();
}

/** Ship hull for a cylinder: big registration, livery band, burn streaks. */
export function hullTexture(registration: string, burnt: boolean): CanvasTexture {
  // Canvas x runs along the hull, y around it (see the rotation at the end).
  const w = 1024;
  const h = 1024;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.cream;
  ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, burnt ? 31 : 37, 120);
  // Horizontal plating (u wraps around the hull, v runs along its length)
  ctx.strokeStyle = 'rgba(42,38,34,0.3)';
  ctx.lineWidth = 2;
  for (let y = 64; y < h; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  seams(ctx, w, h, 170, [0.1, 0.5, 0.9]);
  // Livery: orange band with a thin petrol pinstripe
  ctx.fillStyle = css.orange;
  ctx.fillRect(0, h * 0.62, w, h * 0.09);
  ctx.fillStyle = css.petrol;
  ctx.fillRect(0, h * 0.73, w, h * 0.018);
  // Painted portholes
  for (let y = 0.18; y < 0.56; y += 0.13) {
    for (const x of [250, 760]) {
      ctx.fillStyle = css.ink;
      ctx.beginPath();
      ctx.arc(x, y * h, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = burnt ? '#3a3530' : css.petrolDark;
      ctx.beginPath();
      ctx.arc(x, y * h, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  stencil(ctx, registration, 420, h * 0.3, 92, css.ink, 0.85);
  stencil(ctx, 'EV-0742 · EVAC', 440, h * 0.43, 30, css.orange);
  if (burnt) {
    scorch(ctx, 200, h * 0.9, 220, 60);
    scorch(ctx, 820, h * 0.8, 160, 90);
    for (let i = 0; i < 7; i++) scorch(ctx, 80 + i * 140, h * 0.98, 60, 120);
  } else {
    scorch(ctx, 900, h * 0.15, 120, 50);
  }
  const t = tex();
  // Cylinder UVs: u wraps around, v runs along the axis. Rotate so canvas x follows the length.
  t.center.set(0.5, 0.5);
  t.rotation = -Math.PI / 2;
  return t;
}

/** Top of the landing pad: painted ring, chevrons, ID and boot scuffs. */
export function padTexture(): CanvasTexture {
  const s = 512;
  const { ctx, tex } = canvas(s, s);
  ctx.fillStyle = '#57534c';
  ctx.fillRect(0, 0, s, s);
  grime(ctx, s, s, 51, 120);
  const c = s / 2;
  ctx.strokeStyle = css.mustard;
  ctx.lineWidth = 14;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(c, c, s * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  // Chevrons pointing to the door side
  ctx.fillStyle = css.orange;
  for (let i = 0; i < 3; i++) {
    const y = s * 0.78 + i * 22;
    ctx.beginPath();
    ctx.moveTo(c - 40, y);
    ctx.lineTo(c, y + 16);
    ctx.lineTo(c + 40, y);
    ctx.lineTo(c + 40, y + 9);
    ctx.lineTo(c, y + 25);
    ctx.lineTo(c - 40, y + 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  stencil(ctx, 'LC-01', s * 0.14, s * 0.18, 46, css.cream, 0.7);
  // Worn paint: erase random flecks
  const random = createRandom(77);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 400; i++) {
    ctx.globalAlpha = 0.3 + random() * 0.4;
    ctx.fillRect(random() * s, random() * s, 1 + random() * 5, 1 + random() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#57534c';
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillRect(0, 0, s, s);
  ctx.globalCompositeOperation = 'source-over';
  return tex();
}

export function crateTexture(label: string): CanvasTexture {
  const s = 256;
  const { ctx, tex } = canvas(s, s);
  ctx.fillStyle = css.orange;
  ctx.fillRect(0, 0, s, s);
  grime(ctx, s, s, label.length * 13, 30);
  ctx.strokeStyle = 'rgba(42,38,34,0.6)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, s - 16, s - 16);
  stencil(ctx, label, 40, s * 0.45, 64, css.ink, 0.8);
  ctx.fillStyle = css.ink;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.62);
  ctx.lineTo(s * 0.62, s * 0.78);
  ctx.lineTo(s * 0.38, s * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  dustLine(ctx, s, s, 60);
  return tex();
}

/** Colony flag: an original emblem (crescent + "LC"), no real-world insignia. */
export function flagTexture(): CanvasTexture {
  const w = 256;
  const h = 160;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.cream;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = css.petrol;
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = css.orange;
  ctx.beginPath();
  ctx.arc(92, 66, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = css.cream;
  ctx.beginPath();
  ctx.arc(108, 56, 36, 0, Math.PI * 2);
  ctx.fill();
  stencil(ctx, 'LC', 150, 70, 54, css.ink, 0.85);
  grime(ctx, w, h, 5, 14);
  return tex();
}

/** Arrow plank pointing at the wreck. Uses only a serial, no localised words. */
export function signTexture(): CanvasTexture {
  const w = 512;
  const h = 128;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.mustard;
  ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, 9, 30);
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  stencil(ctx, 'ARCA-7', 36, h / 2, 76, css.ink);
  ctx.fillStyle = css.ink;
  ctx.beginPath();
  ctx.moveTo(w - 40, h / 2);
  ctx.lineTo(w - 110, h / 2 - 38);
  ctx.lineTo(w - 110, h / 2 + 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(w - 200, h / 2 - 12, 100, 24);
  return tex();
}

/** Boot print alpha (white = pressed regolith). Used for player trails. */
export function bootPrintTexture(): CanvasTexture {
  const w = 64;
  const h = 128;
  const { ctx, tex } = canvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  // Sole outline. The canvas bottom ends up pointing forward (+Z at yaw 0,
  // the way the astronaut walks), so the wide forefoot goes at the bottom
  // and the round heel at the top.
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.68, 24, 34, 0, 0, Math.PI * 2);
  ctx.ellipse(w / 2, h * 0.22, 20, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tread grooves cut out
  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 10; y < h - 6; y += 11) ctx.fillRect(10, y, w - 20, 4);
  ctx.globalCompositeOperation = 'source-over';
  const t = tex();
  t.colorSpace = NoColorSpace;
  return t;
}

/** Dashed ring marking collectibles: shape cue that does not rely on colour. */
export function dashedRingTexture(): CanvasTexture {
  const s = 256;
  const { ctx, tex } = canvas(s, s);
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  return tex();
}

/** Rover tread strip, tiled along the track. */
export function treadTexture(): CanvasTexture {
  const w = 64;
  const h = 64;
  const { ctx, tex } = canvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < h; y += 16) {
    ctx.fillRect(4, y, w - 8, 9);
  }
  const t = tex();
  t.colorSpace = NoColorSpace;
  t.wrapT = RepeatWrapping;
  return t;
}

/** Square build pad: concrete slab, dashed mustard frame, corner chevrons, stencil id. */
export function buildPadTexture(label: string): CanvasTexture {
  const s = 256;
  const { ctx, tex } = canvas(s, s);
  ctx.fillStyle = '#6a665e';
  ctx.fillRect(0, 0, s, s);
  grime(ctx, s, s, label.length * 7, 50);
  ctx.strokeStyle = css.mustard;
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 14]);
  ctx.strokeRect(18, 18, s - 36, s - 36);
  ctx.setLineDash([]);
  ctx.fillStyle = css.orange;
  for (const [cx, cy, r] of [[18, 18, 0], [s - 18, 18, 1], [s - 18, s - 18, 2], [18, s - 18, 3]] as const) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((r * Math.PI) / 2);
    ctx.fillRect(-6, -6, 40, 12);
    ctx.fillRect(-6, -6, 12, 40);
    ctx.restore();
  }
  stencil(ctx, label, 62, s / 2, 48, css.cream, 0.75);
  return tex();
}

/** Cargo container side: petrol panels, ribs, stencilled registration. */
export function cargoTexture(): CanvasTexture {
  const w = 512;
  const h = 256;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.petrol;
  ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, 707, 50);
  // Corrugation ribs
  for (let x = 12; x < w; x += 24) {
    ctx.fillStyle = 'rgba(255,250,235,0.07)';
    ctx.fillRect(x, 0, 6, h);
    ctx.fillStyle = 'rgba(30,26,22,0.18)';
    ctx.fillRect(x + 6, 0, 4, h);
  }
  ctx.fillStyle = css.orange;
  ctx.fillRect(0, 18, w, 14);
  stencil(ctx, 'ARCA-7  ·  CARGA 02', 34, h * 0.52, 54, css.cream, 0.85);
  stencil(ctx, 'ENG / EQUIP. PRESSÃO', 36, h * 0.74, 26, css.cream, 0.6);
  dustLine(ctx, w, h, 90);
  return tex();
}

/** Words scratched into a wall with something sharp: shaky, doubled strokes. */
export function scratchTexture(text: string): CanvasTexture {
  const w = 512;
  const h = 256;
  const { ctx, tex } = canvas(w, h);
  ctx.fillStyle = css.creamShade;
  ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, 99, 40);
  const random = createRandom(text.length * 7 + 3);
  ctx.font = `600 64px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lines = text.split(' — ');
  lines.forEach((line, i) => {
    const y = h * (lines.length === 1 ? 0.5 : 0.36 + i * 0.32);
    for (let pass = 0; pass < 3; pass++) {
      ctx.save();
      ctx.translate(30 + (random() - 0.5) * 3, y + (random() - 0.5) * 3);
      ctx.rotate(-0.03 + (random() - 0.5) * 0.02);
      ctx.strokeStyle = pass === 2 ? 'rgba(255,250,235,0.55)' : 'rgba(42,38,34,0.75)';
      ctx.lineWidth = pass === 2 ? 1 : 2.2;
      ctx.strokeText(i === 0 ? line : `— ${line}`, pass === 2 ? -1 : 0, pass === 2 ? -1 : 0);
      ctx.restore();
    }
  });
  // A few stray gouges.
  ctx.strokeStyle = 'rgba(42,38,34,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const x = random() * w;
    const y = random() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10 + random() * 30, y + (random() - 0.5) * 8);
    ctx.stroke();
  }
  return tex();
}

/** Disposes every texture created here (teardown / hot reload). */
export function disposePaintedTextures(): void {
  for (const t of textures) t.dispose();
  textures.length = 0;
}

/**
 * Meteor crater, as two alpha maps over the regolith: `floor` darkens the bowl
 * (deeper toward the middle, a shadowed inner wall), `rim` is the bright lip of
 * thrown-out regolith with a few short ejecta rays.
 */
export function craterTextures(): { floor: CanvasTexture; rim: CanvasTexture } {
  const s = 128;
  const c = s / 2;
  const a = canvas(s, s);
  a.ctx.clearRect(0, 0, s, s);
  const g = a.ctx.createRadialGradient(c, c, 0, c, c, c * 0.66);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  a.ctx.fillStyle = g;
  a.ctx.fillRect(0, 0, s, s);
  const floor = a.tex();
  floor.colorSpace = NoColorSpace;

  const b = canvas(s, s);
  b.ctx.clearRect(0, 0, s, s);
  const r = b.ctx.createRadialGradient(c, c, c * 0.56, c, c, c * 0.92);
  r.addColorStop(0, 'rgba(255,255,255,0)');
  r.addColorStop(0.3, 'rgba(255,255,255,0.9)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.5)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  b.ctx.fillStyle = r;
  b.ctx.fillRect(0, 0, s, s);
  // Ejecta rays: short, uneven streaks out of the lip.
  b.ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  b.ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + (i % 3) * 0.21;
    const len = c * (0.86 + ((i * 37) % 10) / 80);
    b.ctx.lineWidth = 2 + (i % 3);
    b.ctx.beginPath();
    b.ctx.moveTo(c + Math.cos(ang) * c * 0.7, c + Math.sin(ang) * c * 0.7);
    b.ctx.lineTo(c + Math.cos(ang) * len, c + Math.sin(ang) * len);
    b.ctx.stroke();
  }
  const rim = b.tex();
  rim.colorSpace = NoColorSpace;
  return { floor, rim };
}
