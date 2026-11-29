import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { css, palette } from './palette.ts';

/** Where the Earth hangs in the sky (unit vector, from the observer). South, ~25° up. */
export const EARTH_DIRECTION = new Vector3(0.3, 0.42, 0.86).normalize();

/** Impact site on the texture (u, v), i.e. on the sphere before it is turned. */
const IMPACT_U = 0.32;
const IMPACT_V = 0.42;

/** Unit direction of a texture point on a three.js SphereGeometry. */
function uvDirection(u: number, v: number, out = new Vector3()): Vector3 {
  const phi = u * Math.PI * 2;
  const theta = v * Math.PI;
  return out.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
}

/** Inverse of uvDirection. */
function directionUv(d: Vector3): { u: number; v: number } {
  const theta = Math.acos(Math.max(-1, Math.min(1, d.y)));
  let phi = Math.atan2(d.z, -d.x);
  if (phi < 0) phi += Math.PI * 2;
  return { u: phi / (Math.PI * 2), v: theta / Math.PI };
}

/**
 * The Earth after the impact, painted like a 60s space poster: still our
 * planet (round, blue-green, clouds) so the loss reads at a glance, with one
 * glowing impact crater, clean molten rifts running out across the globe, a
 * warm plume of ejecta and a thin debris ring starting to form.
 * Plausible (a giant impact melts and cracks the crust, throws a plume and
 * builds a ring; gravity keeps the planet round) but drawn in flat, calm
 * shapes — no noise. It hangs in the sky the whole game.
 */
export class BrokenEarth {
  readonly root = new Group();
  private readonly planet = new Group();
  private readonly plume: { sprite: Sprite; s: number; speed: number; lane: number; size: number }[] = [];
  private readonly plumePath: (s: number, lane: number, out: Vector3) => Vector3;
  private readonly ring: Mesh;
  private readonly halo;
  private readonly radius: number;
  private readonly baseQuaternion = new Quaternion();
  private readonly wobble = new Quaternion();

  constructor(distance: number) {
    this.root.name = 'broken-earth';
    this.root.position.copy(EARTH_DIRECTION).multiplyScalar(distance);
    const radius = distance * 0.11;
    this.radius = radius;
    const random = createRandom(66);
    const impact = uvDirection(IMPACT_U, IMPACT_V).normalize();

    const { map, emissive } = paintEarth(impact);
    this.planet.add(new Mesh(new SphereGeometry(radius, 64, 40), new MeshLambertMaterial({ map, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 1.8, fog: false })));

    // Thin atmosphere: cool on the far side, heated orange around the impact.
    const cool = new Color(palette.petrol).lerp(new Color(palette.cream), 0.55);
    this.planet.add(
      new Mesh(
        new SphereGeometry(radius * 1.05, 48, 32),
        new ShaderMaterial({
          uniforms: { cool: { value: cool }, hot: { value: new Color(palette.orange) }, impact: { value: impact.clone() } },
          vertexShader: /* glsl */ `
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vLocal;
            void main() {
              vLocal = normalize(position);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal);
              vView = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 cool;
            uniform vec3 hot;
            uniform vec3 impact;
            varying vec3 vNormal;
            varying vec3 vView;
            varying vec3 vLocal;
            void main() {
              float rim = pow(1.0 - abs(dot(vNormal, vView)), 4.5);
              float heat = smoothstep(0.1, 0.85, dot(vLocal, impact));
              gl_FragColor = vec4(mix(cool * 0.4, hot, heat) * rim, 1.0);
            }`,
          side: BackSide,
          blending: AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      ),
    );

    // Warm bloom over the crater.
    const craterGlow = createGlow(palette.mustard, radius * 0.9);
    craterGlow.material.opacity = 0.6;
    craterGlow.material.fog = false;
    craterGlow.position.copy(impact).multiplyScalar(radius * 1.01);
    this.planet.add(craterGlow);

    // ---- Plume: soft puffs leaving the crater, arching over with the spin,
    // hot near the ground, cooling to ash. Sprites, not dots: reads as one shape.
    const along = new Vector3(0, 1, 0).cross(impact).normalize();
    const across = impact.clone().cross(along).normalize();
    this.plumePath = (s, lane, out) => {
      const height = radius * (0.08 + 1.1 * Math.sin(Math.min(1, s * 1.1) * Math.PI * 0.5));
      const drift = radius * 2.2 * s * s;
      return out
        .copy(impact)
        .multiplyScalar(radius + height)
        .addScaledVector(along, drift)
        .addScaledVector(across, radius * (0.05 + 0.35 * s) * lane);
    };
    const puff = puffTexture();
    for (let i = 0; i < 46; i++) {
      const sprite = new Sprite();
      sprite.material.map = puff;
      sprite.material.transparent = true;
      sprite.material.depthWrite = false;
      sprite.material.fog = false;
      this.planet.add(sprite);
      this.plume.push({ sprite, s: i / 46, speed: 0.012 + random() * 0.006, lane: (random() - 0.5) * 2, size: 0.6 + random() * 0.5 });
    }

    // ---- Ring: a thin, banded disc of debris, still open (fades out round
    // the far side), in the plane the plume is spilling into.
    this.ring = new Mesh(
      new RingGeometry(radius * 1.45, radius * 2.15, 128, 1),
      new MeshBasicMaterial({ map: ringTexture(), transparent: true, depthWrite: false, side: DoubleSide, fog: false, opacity: 0.65 }),
    );
    // RingGeometry lies in XY: turn it so its plane holds `along` and is tilted.
    const ringNormal = across.clone().applyAxisAngle(along, 0.35);
    this.ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), ringNormal);
    // Start the bright end of the arc where the plume trails off.
    const localStart = new Vector3(1, 0, 0).applyQuaternion(this.ring.quaternion);
    const spin = Math.atan2(localStart.clone().cross(along).dot(ringNormal), localStart.dot(along));
    this.ring.quaternion.premultiply(new Quaternion().setFromAxisAngle(ringNormal, spin));
    this.planet.add(this.ring);

    // Turn the crater towards the Moon, a bit off-centre, so the lit
    // crescent, the wound and the plume share the disc.
    const towardsMoon = EARTH_DIRECTION.clone().negate().add(new Vector3(-0.42, 0.26, 0.05)).normalize();
    this.baseQuaternion.setFromUnitVectors(impact, towardsMoon);
    this.planet.quaternion.copy(this.baseQuaternion);
    this.root.add(this.planet);

    // Soft warm haze around the whole planet.
    this.halo = createGlow(palette.orange, radius * 3.0);
    this.halo.material.opacity = 0.16;
    this.halo.material.fog = false;
    this.root.add(this.halo);

    this.updatePlume(0, radius);
  }

  update(elapsed: number, dt = 1 / 60): void {
    this.wobble.setFromAxisAngle(EARTH_DIRECTION, Math.sin(elapsed * 0.05) * 0.06);
    this.planet.quaternion.copy(this.baseQuaternion).premultiply(this.wobble);
    this.updatePlume(dt, this.radius);
    this.ring.rotateZ(dt * 0.01);
    this.halo.material.opacity = 0.15 + Math.sin(elapsed * 0.6) * 0.02;
  }

  private readonly tmp = new Vector3();
  private readonly hot = new Color(css.emberCore);
  private readonly warm = new Color(palette.orange);
  private readonly ash = new Color(palette.regolithMid);

  /** Puffs rise and drift out along the stream, grow, cool and fade. */
  private updatePlume(dt: number, radius: number): void {
    for (const p of this.plume) {
      p.s += p.speed * dt;
      if (p.s > 1) p.s -= 1;
      this.plumePath(p.s, p.lane, this.tmp);
      p.sprite.position.copy(this.tmp);
      p.sprite.scale.setScalar(radius * p.size * (0.25 + p.s * 0.75));
      const m = p.sprite.material;
      if (p.s < 0.3) {
        m.color.copy(this.hot).lerp(this.warm, p.s / 0.3);
        m.blending = AdditiveBlending;
      } else {
        m.color.copy(this.warm).lerp(this.ash, Math.min(1, (p.s - 0.3) / 0.35));
        m.blending = NormalBlending;
      }
      m.opacity = Math.min(1, p.s * 12) * (1 - Math.max(0, (p.s - 0.65) / 0.35)) * 0.8;
    }
  }
}

/** Soft round puff (white; tinted per sprite). */
function puffTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * Ring texture for RingGeometry's planar UVs: concentric bands, bright and
 * warm where the arc starts (angle 0), thinning and fading as it goes round.
 */
function ringTexture(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const c = size / 2;
    const inner = 1.45 / 2.15;
    const bands = [0.08, 0.22, 0.31, 0.5, 0.63, 0.78, 0.9];
    const warm = [212, 98, 42];
    const pale = [216, 204, 178];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - c) / c;
        // Canvas y runs down; texture v runs up.
        const dy = (c - (y + 0.5)) / c;
        const r = Math.hypot(dx, dy);
        if (r < inner || r > 1) continue;
        const across = (r - inner) / (1 - inner);
        let a = Math.atan2(dy, dx);
        if (a < 0) a += Math.PI * 2;
        const f = a / (Math.PI * 2);
        // Arc: strong over the first ~60%, gone by ~85%.
        const arc = Math.max(0, 1 - Math.max(0, f - 0.55) / 0.3);
        let band = 0.25;
        for (const b of bands) band = Math.max(band, 1 - Math.abs(across - b) * 22);
        const edge = Math.sin(across * Math.PI);
        const alpha = arc * edge * (0.35 + 0.65 * band);
        const k = Math.min(1, f * 4);
        const i = (y * size + x) * 4;
        img.data[i] = warm[0]! + (pale[0]! - warm[0]!) * k;
        img.data[i + 1] = warm[1]! + (pale[1]! - warm[1]!) * k;
        img.data[i + 2] = warm[2]! + (pale[2]! - warm[2]!) * k;
        img.data[i + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * Albedo + emission. Calm flat shapes: petrol oceans, olive and ochre land,
 * cream cloud bands; then the wound, measured on the sphere (true circles):
 * white-hot centre → mustard → orange → a charred ring and a smoke veil; and
 * a handful of molten rifts drawn along great circles.
 */
function paintEarth(impact: Vector3): { map: CanvasTexture; emissive: CanvasTexture } {
  const w = 1024;
  const h = 512;
  const random = createRandom(2061);
  const make = (): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    return { canvas, ctx };
  };

  const a = make();
  const e = make();
  e.ctx.fillStyle = '#000';
  e.ctx.fillRect(0, 0, w, h);

  // Oceans: petrol, a touch deeper towards the poles.
  const ocean = a.ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, css.petrolDark);
  ocean.addColorStop(0.3, css.petrol);
  ocean.addColorStop(0.7, css.petrol);
  ocean.addColorStop(1, css.petrolDark);
  a.ctx.fillStyle = ocean;
  a.ctx.fillRect(0, 0, w, h);

  // Smooth closed blob (for land and clouds), drawn with curves.
  const blob = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, alpha: number, wobble = 0.35): void => {
    const steps = 14;
    const pts: [number, number][] = [];
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const k = 1 - wobble / 2 + random() * wobble;
      pts.push([x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k]);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const p = pts[i]!;
      const q = pts[(i + 1) % steps]!;
      const mx = (p[0] + q[0]) / 2;
      const my = (p[1] + q[1]) / 2;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.quadraticCurveTo(p[0], p[1], mx, my);
    }
    const p0 = pts[0]!;
    const p1 = pts[1]!;
    ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    ctx.fill();
  };
  // Continents: clusters of lobes, olive with ochre deserts, kept off the poles.
  const continents = [
    [0.12, 0.33, 1.2], [0.2, 0.62, 0.9], [0.47, 0.3, 1.3], [0.52, 0.58, 1.1], [0.72, 0.36, 1.4], [0.83, 0.68, 0.7], [0.36, 0.78, 0.5],
  ] as const;
  for (const [cu, cv, s] of continents) {
    for (let k = 0; k < 6; k++) {
      const x = cu * w + (random() - 0.5) * 90 * s;
      const y = cv * h + (random() - 0.5) * 50 * s;
      blob(a.ctx, x, y, (40 + random() * 40) * s, (22 + random() * 22) * s, css.earthLand, 1);
      if (random() < 0.5) blob(a.ctx, x + (random() - 0.5) * 30, y + (random() - 0.5) * 16, (16 + random() * 18) * s, (9 + random() * 9) * s, css.earthDry, 1);
    }
  }
  // Ice caps.
  a.ctx.globalAlpha = 1;
  a.ctx.fillStyle = css.cream;
  a.ctx.fillRect(0, 0, w, h * 0.05);
  a.ctx.fillRect(0, h * 0.95, w, h * 0.05);
  // Cloud bands: long, soft, cream.
  for (let i = 0; i < 26; i++) {
    const y = h * (0.15 + random() * 0.7);
    const x = random() * w;
    blob(a.ctx, x, y, 60 + random() * 90, 6 + random() * 8, css.cream, 0.5, 0.5);
  }
  a.ctx.globalAlpha = 1;

  // ---- the wound, per pixel by true angle from the impact (smooth bands).
  const aImg = a.ctx.getImageData(0, 0, w, h);
  const eImg = e.ctx.getImageData(0, 0, w, h);
  const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const core = rgb(css.emberCore);
  const mustard = rgb(css.mustard);
  const orange = rgb(css.orange);
  const char = rgb(css.scorched);
  const smoke = rgb(css.ink);
  const mix = (p: readonly number[], q: readonly number[], k: number): [number, number, number] => [p[0]! + (q[0]! - p[0]!) * k, p[1]! + (q[1]! - p[1]!) * k, p[2]! + (q[2]! - p[2]!) * k];
  const step = (lo: number, hi: number, x: number): number => {
    const k = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
    return k * k * (3 - 2 * k);
  };
  const d = new Vector3();
  const CORE = 0.16;
  const MELT = 0.3;
  const CHAR = 0.44;
  const VEIL = 0.62;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      uvDirection((px + 0.5) / w, (py + 0.5) / h, d);
      // Gentle, low-frequency unevenness so the edge is not a compass circle.
      const wob = 1 + 0.08 * Math.sin(d.x * 5 + d.y * 3) + 0.05 * Math.sin(d.z * 7 - d.x * 2);
      const angle = Math.acos(Math.max(-1, Math.min(1, d.dot(impact)))) / wob;
      if (angle > VEIL) continue;
      const i = (py * w + px) * 4;
      const base = [aImg.data[i]!, aImg.data[i + 1]!, aImg.data[i + 2]!];
      let albedo: [number, number, number];
      let glow: [number, number, number] = [0, 0, 0];
      if (angle < CORE) {
        glow = mix(core, mustard, step(0, CORE, angle));
        albedo = glow;
      } else if (angle < MELT) {
        glow = mix(mustard, orange, step(CORE, MELT, angle));
        albedo = glow;
      } else if (angle < CHAR) {
        const k = step(MELT, CHAR, angle);
        glow = mix(orange, [0, 0, 0], k);
        albedo = mix(orange, char, k);
      } else {
        // Smoke veil thinning into the untouched planet.
        albedo = mix(mix(char, smoke, 0.3), base, step(CHAR, VEIL, angle));
      }
      aImg.data[i] = albedo[0];
      aImg.data[i + 1] = albedo[1];
      aImg.data[i + 2] = albedo[2];
      eImg.data[i] = glow[0];
      eImg.data[i + 1] = glow[1];
      eImg.data[i + 2] = glow[2];
    }
  }
  a.ctx.putImageData(aImg, 0, 0);
  e.ctx.putImageData(eImg, 0, 0);

  // ---- molten rifts: cracks running out of the crater along great circles,
  // with a few sharp kinks (cracks, not tentacles), tapering in 3 stretches.
  const rift = (heading: number, length: number, width: number): void => {
    const t1 = new Vector3(0, 1, 0).cross(impact).normalize();
    const t2 = impact.clone().cross(t1).normalize();
    const steps = 24;
    const points: { u: number; v: number }[] = [];
    let bearing = heading;
    for (let s = 0; s <= steps; s++) {
      if (s % 6 === 3) bearing += (random() - 0.5) * 0.35; // a kink now and then
      const dir = t1.clone().multiplyScalar(Math.cos(bearing)).addScaledVector(t2, Math.sin(bearing));
      const axis = impact.clone().cross(dir).normalize();
      points.push(directionUv(impact.clone().applyAxisAngle(axis, 0.27 + (length * s) / steps)));
    }
    const stretches = 3;
    for (let part = 0; part < stretches; part++) {
      const from = Math.floor((part * steps) / stretches);
      const to = Math.floor(((part + 1) * steps) / stretches);
      const taper = 1 - part / stretches;
      for (const [ctx, color, k, alpha] of [
        [a.ctx, css.scorched, 2.6, 1],
        [e.ctx, css.orange, 1.5, 0.95],
        [e.ctx, css.ember, 0.5, 1],
      ] as const) {
        ctx.globalAlpha = alpha * (0.4 + 0.6 * taper);
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(0.8, width * taper * k);
        ctx.beginPath();
        for (let n = from; n <= to; n++) {
          const p = points[n]!;
          const prev = points[n - 1];
          // Break the path where it crosses the texture seam.
          if (n === from || (prev && Math.abs(p.u - prev.u) > 0.5)) ctx.moveTo(p.u * w, p.v * h);
          else ctx.lineTo(p.u * w, p.v * h);
        }
        ctx.stroke();
      }
    }
  };
  const riftCount = 7;
  for (let i = 0; i < riftCount; i++) rift((i / riftCount) * Math.PI * 2 + random() * 0.5, 0.45 + random() * 0.55, 3.6 + random() * 1.4);
  a.ctx.globalAlpha = 1;
  e.ctx.globalAlpha = 1;

  const toTexture = (canvas: HTMLCanvasElement): CanvasTexture => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: toTexture(a.canvas), emissive: toTexture(e.canvas) };
}
