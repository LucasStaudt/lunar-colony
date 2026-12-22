import { css } from '../rendering/palette.ts';
import { createRandom } from '../utils/math.ts';
import { worldData } from '../world/worldData.ts';

/** Map cells (fog of the field map): 8 m squares, packed into one number. */
export const MAP_CELL = 8;
const CELL_OFFSET = 32;
export function cellKey(x: number, z: number): number {
  return (Math.floor(x / MAP_CELL) + CELL_OFFSET) * 1000 + (Math.floor(z / MAP_CELL) + CELL_OFFSET);
}
function cellOrigin(key: number): { x: number; z: number } {
  return { x: (Math.floor(key / 1000) - CELL_OFFSET) * MAP_CELL, z: ((key % 1000) - CELL_OFFSET) * MAP_CELL };
}

export interface MapPlace {
  readonly x: number;
  readonly z: number;
  readonly label: string;
  readonly kind: 'base' | 'wreck' | 'find' | 'beacon' | 'rock' | 'person';
}

export interface FieldMapModel {
  readonly expanded: boolean;
  readonly surveyed: boolean;
  readonly visited: ReadonlySet<number>;
  readonly places: readonly MapPlace[];
  /** Environments: a colour wash where the player has been, and the name once known. */
  readonly regions?: readonly { x: number; z: number; radius: number; color: string; label: string; known: boolean; here: boolean }[];
  readonly hints: readonly { x: number; z: number; radius: number }[];
  readonly player: { x: number; z: number; facing: number };
  readonly trench: { x1: number; z1: number; x2: number; z2: number };
  readonly rocks: readonly { x: number; z: number; radius: number }[];
  readonly scaleLabel: string;
  /** Current objective, drawn as an orange flag. */
  readonly objective?: { x: number; z: number } | null;
  readonly objectiveLabel?: string;
  /** Crater names to write on the map (only the known ones). */
  readonly craterLabels?: readonly { x: number; z: number; radius: number; label: string }[];
}



/**
 * Hand-drawn style map on a canvas. North (up) is world -Z, east is +X.
 * Terrain features show only where the player has been, unless surveyed.
 */
export function drawFieldMap(canvas: HTMLCanvasElement, m: FieldMapModel): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const target = m.objective;
  const full = m.expanded ? worldData.horizonRadius + 19 : 64;
  const half = target ? Math.max(38, Math.max(Math.abs(target.x-m.player.x),
    Math.abs(target.z-m.player.z)) * 0.68) : full;
  const cx = target ? (target.x+m.player.x)/2 : 0;
  const cz = target ? (target.z+m.player.z)/2 : 0;
  const s = size / (half * 2);
  const px = (x: number): number => (x - cx + half) * s;
  const pz = (z: number): number => (z - cz + half) * s;
  const random = createRandom(7);
  const font = "'Barlow Condensed', 'Arial Narrow', sans-serif";

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = css.cream;
  ctx.fillRect(0, 0, size, size);
  // Faint 10 m grid, like graph paper.
  ctx.strokeStyle = 'rgba(42,38,34,0.08)';
  ctx.lineWidth = 1;
  const grid = half > 160 ? 50 : half > 80 ? 20 : 10;
  for (let x = Math.ceil((cx-half)/grid)*grid; x <= cx+half; x+=grid) {
    ctx.beginPath();
    ctx.moveTo(px(x), 0);
    ctx.lineTo(px(x), size);
    ctx.stroke();
  }
  for (let z = Math.ceil((cz-half)/grid)*grid; z <= cz+half; z+=grid) {
    ctx.beginPath();
    ctx.moveTo(0, pz(z));
    ctx.lineTo(size, pz(z));
    ctx.stroke();
  }

  // ---- terrain (clipped to what has been seen)
  ctx.save();
  if (!m.surveyed) {
    ctx.beginPath();
    for (const key of m.visited) {
      const o = cellOrigin(key);
      ctx.rect(px(o.x) - 1, pz(o.z) - 1, MAP_CELL * s + 2, MAP_CELL * s + 2);
    }
    ctx.clip();
  }
  for (const r of m.regions ?? []) {
    const wash = ctx.createRadialGradient(px(r.x), pz(r.z), 0, px(r.x), pz(r.z), r.radius * s);
    wash.addColorStop(0, r.color + '8c');
    wash.addColorStop(0.72, r.color + '66');
    wash.addColorStop(1, r.color + '00');
    ctx.fillStyle = wash;
    ctx.fillRect(px(r.x - r.radius), pz(r.z - r.radius), r.radius * 2 * s, r.radius * 2 * s);
  }
  ctx.strokeStyle = css.ink;
  for (const c of worldData.craters) {
    const r = c.radius * s;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.5;
    wobblyCircle(ctx, px(c.x), pz(c.z), r, random);
    // Hachures pointing into the bowl.
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    const n = Math.max(14, Math.round(c.radius * 2.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const len = Math.min(8, 2 + c.depth * 2.5);
      ctx.beginPath();
      ctx.moveTo(px(c.x) + Math.cos(a) * r, pz(c.z) + Math.sin(a) * r);
      ctx.lineTo(px(c.x) + Math.cos(a) * (r - len), pz(c.z) + Math.sin(a) * (r - len));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = css.ink;
  for (const r of m.rocks) {
    ctx.beginPath();
    ctx.arc(px(r.x), pz(r.z), Math.max(2, r.radius * s * 0.8), 0, Math.PI * 2);
    ctx.fill();
  }
  // Impact trench: two dashed lines.
  ctx.globalAlpha = 0.6;
  ctx.setLineDash([5, 4]);
  const tx = m.trench.x2 - m.trench.x1;
  const tz = m.trench.z2 - m.trench.z1;
  const len = Math.hypot(tx, tz) || 1;
  for (const side of [-1, 1]) {
    const ox = (-tz / len) * 2.5 * side;
    const oz = (tx / len) * 2.5 * side;
    ctx.beginPath();
    ctx.moveTo(px(m.trench.x1 + ox), pz(m.trench.z1 + oz));
    ctx.lineTo(px(m.trench.x2 + ox), pz(m.trench.z2 + oz));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  ctx.globalAlpha = 1;

  // ---- crater names, in small italic caps along the top of each rim
  if (m.craterLabels && half < 90) {
    ctx.fillStyle = 'rgba(42,38,34,0.7)';
    ctx.textAlign = 'center';
    ctx.font = `italic 600 ${Math.round(size * 0.026)}px ${font}`;
    for (const c of m.craterLabels) {
      const big = c.radius > 30;
      const y = big ? pz(c.z - c.radius) + 22 : pz(c.z - c.radius) - 5;
      ctx.fillText(c.label.toUpperCase(), px(c.x), y);
    }
  }

  // ---- environments: known names stay legible even over unseen paper
  for (const r of m.regions ?? []) {
    if (!r.known) continue;
    const x = px(r.x);
    const y = pz(r.z) + r.radius * s * 0.62;
    const text = r.label.toUpperCase();
    ctx.font = `700 ${Math.round(size * (r.here ? 0.036 : 0.03))}px ${font}`;
    const w = ctx.measureText(text).width / 2;
    if (x + w < 0 || x - w > size || y < 12 || y > size - 8) continue;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = css.cream;
    const at = Math.min(size - w - 8, Math.max(w + 8, x));
    ctx.strokeText(text, at, y);
    ctx.fillStyle = r.color;
    ctx.fillText(text, at, y);
  }

  // ---- heard but not found: pencilled circles with a question mark
  ctx.strokeStyle = css.petrol;
  ctx.fillStyle = css.petrol;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.font = `700 ${Math.round(size * 0.04)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const h of m.hints) {
    ctx.beginPath();
    ctx.arc(px(h.x), pz(h.z), h.radius * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillText('?', px(h.x), pz(h.z));
  }
  ctx.setLineDash([]);

  // A bearing line, not a path through obstacles.
  if (target) {
    ctx.save();
    ctx.setLineDash([9,8]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = css.orange;
    ctx.beginPath();
    ctx.moveTo(px(m.player.x), pz(m.player.z));
    ctx.lineTo(px(target.x), pz(target.z));
    ctx.stroke();
    ctx.restore();
  }

  // ---- known places
  ctx.font = `700 ${Math.round(size * 0.034)}px ${font}`;
  const labels: {left:number;right:number;y:number}[] = [];
  const avoid = (x:number,y:number) => labels.push({left:px(x)-18,right:px(x)+18,y:pz(y)});
  avoid(m.player.x,m.player.z);
  if (target) avoid(target.x,target.z);
  labels.push({left:0,right:110+10*s,y:size-18},{left:size-50,right:size,y:26});
  for (const p of m.places) labels.push({left:px(p.x)-7,right:px(p.x)+7,y:pz(p.z)});
  for (const p of m.places) {
    const x = px(p.x);
    const y = pz(p.z);
    if (x<0 || x>size || y<0 || y>size) continue;
    if (p.kind === 'beacon') {
      ctx.strokeStyle = css.signalRed;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x + 6, y - 6);
      ctx.lineTo(x - 6, y + 6);
      ctx.stroke();
      ctx.fillStyle = css.signalRed;
    } else {
      ctx.fillStyle = p.kind === 'base' ? css.orange : p.kind === 'wreck' || p.kind === 'person' ? css.petrol : css.ink;
      ctx.strokeStyle = css.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (p.kind === 'base') ctx.rect(x - 6, y - 6, 12, 12);
      else if (p.kind === 'person') ctx.arc(x, y, 6, 0, Math.PI * 2);
      else {
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = css.ink;
    }
    const label = p.label.toUpperCase();
    const width = ctx.measureText(label).width;
    if (half>140 && p.kind!=='base') continue;
    for (const sign of [1,-1]) {
      const left = sign>0 ? x+15 : x-15-width, right=left+width;
      if (left<4 || right>size-4 || y<18 || y>size-18) continue;
      if (labels.some(box=>Math.abs(y-box.y)<30 && left<box.right+6 && right>box.left-6)) continue;
      labels.push({left,right,y});
      ctx.textAlign = 'left';
      ctx.lineWidth = 5;
      ctx.strokeStyle = css.cream;
      ctx.strokeText(label,left,y);
      ctx.fillText(label,left,y);
      break;
    }
  }

  // ---- current objective: a little orange flag
  if (m.objective) {
    const ox = px(m.objective.x);
    const oy = pz(m.objective.z);
    ctx.strokeStyle = css.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, oy, 12, 0, 2*Math.PI);
    ctx.strokeStyle = css.orange;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.strokeStyle = css.ink;
    ctx.lineWidth = 2;
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox, oy - 20);
    ctx.stroke();
    ctx.fillStyle = css.orange;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 20);
    ctx.lineTo(ox + 13, oy - 15);
    ctx.lineTo(ox, oy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (m.objectiveLabel) {
      ctx.fillStyle = css.orange;
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(size * 0.028)}px ${font}`;
      const label = m.objectiveLabel.toUpperCase();
      const flip = ox + ctx.measureText(label).width + 18 > size;
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillText(label, ox + (flip ? -10 : 16), Math.max(15, oy - 15));
    }
  }

  // ---- you are here
  const x = px(m.player.x);
  const y = pz(m.player.z);
  const f = m.player.facing;
  // Facing is atan2(vx, vz); on the map +X is right and +Z is down.
  const dx = Math.sin(f);
  const dy = Math.cos(f);
  ctx.fillStyle = css.orange;
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + dx * 10, y + dy * 10);
  ctx.lineTo(x - dx * 6 + dy * 6, y - dy * 6 - dx * 6);
  ctx.lineTo(x - dx * 6 - dy * 6, y - dy * 6 + dx * 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // ---- north arrow and scale bar
  ctx.fillStyle = css.ink;
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(size * 0.035)}px ${font}`;
  ctx.fillText('N', size - 26, 22);
  ctx.beginPath();
  ctx.moveTo(size - 26, 34);
  ctx.lineTo(size - 31, 48);
  ctx.lineTo(size - 21, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(16, size - 20, 10 * s, 3);
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(size * 0.026)}px ${font}`;
  ctx.fillText(m.scaleLabel, 16 + 10 * s + 6, size - 18);
}

function wobblyCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, random: () => number): void {
  const steps = Math.max(24, Math.round(r));
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r + (random() - 0.5) * 1.6;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
