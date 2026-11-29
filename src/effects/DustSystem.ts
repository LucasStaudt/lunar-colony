import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import { palette } from '../rendering/palette.ts';
import { createRandom } from '../utils/math.ts';

const GRAVITY = 1.62;
const SETTLE_TIME = 0.35;

/**
 * Pooled regolith dust. Lunar dust has no air to hang in: every grain flies
 * on a ballistic arc and drops, then fades where it lands (ART_BIBLE §6).
 * Visual only — never touches gameplay state.
 */
export class DustSystem {
  readonly points: Points;
  private readonly capacity: number;
  private readonly position: Float32Array;
  private readonly alpha: Float32Array;
  private readonly size: Float32Array;
  private readonly velocity: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly landedAt: Float32Array;
  /** Per-grain tone (0.7 dark grit … 1.15 pale fines): dust is never one flat grey. */
  private readonly shade: Float32Array;
  private readonly heightAt: (x: number, z: number) => number;
  private readonly random = createRandom(2024);
  private cursor = 0;

  constructor(capacity: number, heightAt: (x: number, z: number) => number) {
    this.capacity = capacity;
    this.heightAt = heightAt;
    this.position = new Float32Array(capacity * 3);
    this.alpha = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.velocity = new Float32Array(capacity * 3);
    this.age = new Float32Array(capacity).fill(1e9);
    this.life = new Float32Array(capacity).fill(1);
    this.landedAt = new Float32Array(capacity).fill(-1);
    this.shade = new Float32Array(capacity).fill(1);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.position, 3));
    geometry.setAttribute('aAlpha', new BufferAttribute(this.alpha, 1));
    geometry.setAttribute('aSize', new BufferAttribute(this.size, 1));
    geometry.setAttribute('aShade', new BufferAttribute(this.shade, 1));

    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // Mid-grey with a dark rim: reads on light regolith and against the night sky.
      uniforms: { color: { value: new Color(palette.regolithMid) }, scale: { value: 300 } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aSize;
        attribute float aShade;
        uniform float scale;
        varying float vAlpha;
        varying float vShade;
        void main() {
          vAlpha = aAlpha;
          vShade = aShade;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * scale / max(-mv.z, 0.1);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        varying float vAlpha;
        varying float vShade;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = dot(d, d);
          if (r > 0.25 || vAlpha <= 0.0) discard;
          // Chunky printed grain: hard-edged disc, slightly darker rim, lit from above.
          vec3 base = color * vShade * (1.0 + (0.5 - gl_PointCoord.y) * 0.25);
          vec3 c = mix(base, base * 0.55, smoothstep(0.08, 0.22, r));
          gl_FragColor = vec4(c, vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.points = new Points(geometry, material);
    this.points.name = 'dust';
    this.points.frustumCulled = false;
  }

  /**
   * Throws `count` grains from a point. `speed` is the launch speed (m/s);
   * `upward` 0..1 biases the cone towards vertical.
   */
  burst(x: number, y: number, z: number, count: number, speed: number, upward = 0.5): void {
    const r = this.random;
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const angle = r() * Math.PI * 2;
      const s = speed * (0.3 + r() * 0.7);
      // Tall, slow arcs: with 1/6 g a grain kicked at 1.7 m/s rises ~0.9 m and hangs ~2 s.
      const vy = speed * (0.9 + upward * 0.9) * (0.6 + r() * 0.6);
      this.position[i * 3] = x + Math.cos(angle) * 0.15;
      this.position[i * 3 + 1] = y + 0.05;
      this.position[i * 3 + 2] = z + Math.sin(angle) * 0.15;
      this.velocity[i * 3] = Math.cos(angle) * s;
      this.velocity[i * 3 + 1] = vy;
      this.velocity[i * 3 + 2] = Math.sin(angle) * s;
      this.age[i] = 0;
      this.life[i] = 1.5 + r() * 1.5;
      this.size[i] = 0.22 + r() * 0.3;
      this.shade[i] = 0.8 + r() * 0.35;
      this.landedAt[i] = -1;
    }
  }

  /** Spawns one grain (shared by every emitter). */
  private emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, shade: number): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.position[i * 3] = x;
    this.position[i * 3 + 1] = y;
    this.position[i * 3 + 2] = z;
    this.velocity[i * 3] = vx;
    this.velocity[i * 3 + 1] = vy;
    this.velocity[i * 3 + 2] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.shade[i] = shade;
    this.landedAt[i] = -1;
  }

  /**
   * A footstep: the boot toe flicks regolith *backwards* (against the
   * movement) in a low fan — a few chunky grains plus pale fines that arc
   * higher. `speed` is the walker's horizontal speed.
   */
  kick(x: number, y: number, z: number, moveX: number, moveZ: number, speed: number): void {
    const r = this.random;
    const len = Math.hypot(moveX, moveZ) || 1;
    const bx = -moveX / len;
    const bz = -moveZ / len;
    const k = Math.min(1.6, speed / 4.5); // 1 ≈ walking, ~1.6 running
    const chunks = Math.round(2 + k * 3);
    for (let n = 0; n < chunks; n++) {
      const spread = (r() - 0.5) * 1.1; // fan angle
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const fx = bx * cos - bz * sin;
      const fz = bx * sin + bz * cos;
      const s = (0.5 + r() * 0.7) * k;
      this.emit(x, y + 0.04, z, fx * s, (0.6 + r() * 0.6) * k, fz * s, 1.1 + r() * 0.8, 0.14 + r() * 0.16, 0.75 + r() * 0.2);
    }
    // Fines: paler, smaller, a little higher and wider.
    const fines = Math.round(2 + k * 4);
    for (let n = 0; n < fines; n++) {
      const a = r() * Math.PI * 2;
      const s = 0.25 + r() * 0.35;
      this.emit(x + (r() - 0.5) * 0.2, y + 0.03, z + (r() - 0.5) * 0.2, bx * 0.5 * k + Math.cos(a) * s, (0.8 + r() * 0.7) * k, bz * 0.5 * k + Math.sin(a) * s, 1.6 + r() * 1.2, 0.1 + r() * 0.1, 1.0 + r() * 0.15);
    }
  }

  /**
   * Landing splash: an even crown of grains thrown outwards at a low angle,
   * plus a few slow fines in the middle. `impact` = downward speed (m/s).
   */
  crown(x: number, y: number, z: number, impact: number): void {
    const r = this.random;
    const count = Math.min(36, Math.round(10 + impact * 6));
    const speed = 0.8 + impact * 0.45;
    const offset = r() * Math.PI * 2;
    for (let n = 0; n < count; n++) {
      const a = offset + (n / count) * Math.PI * 2 + (r() - 0.5) * 0.25;
      const s = speed * (0.75 + r() * 0.4);
      this.emit(x + Math.cos(a) * 0.25, y + 0.04, z + Math.sin(a) * 0.25, Math.cos(a) * s, s * (0.35 + r() * 0.3), Math.sin(a) * s, 1.2 + r() * 0.8, 0.15 + r() * 0.17, 0.75 + r() * 0.35);
    }
    for (let n = 0; n < Math.round(4 + impact * 2); n++) {
      const a = r() * Math.PI * 2;
      const s = 0.2 + r() * 0.4;
      this.emit(x, y + 0.04, z, Math.cos(a) * s, 0.9 + r() * impact * 0.35, Math.sin(a) * s, 1.8 + r(), 0.1 + r() * 0.1, 1.05 + r() * 0.1);
    }
  }

  /**
   * A directed jet of grains (the Pulsador blast): along (dx, dy, dz) within
   * a cone of `spread` (radians-ish), fast and short-lived.
   */
  jet(x: number, y: number, z: number, count: number, speed: number, dx: number, dy: number, dz: number, spread: number): void {
    const r = this.random;
    const len = Math.hypot(dx, dy, dz) || 1;
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const s = speed * (0.55 + r() * 0.45);
      this.position[i * 3] = x;
      this.position[i * 3 + 1] = y;
      this.position[i * 3 + 2] = z;
      this.velocity[i * 3] = (dx / len + (r() - 0.5) * spread) * s;
      this.velocity[i * 3 + 1] = (dy / len + (r() - 0.3) * spread) * s;
      this.velocity[i * 3 + 2] = (dz / len + (r() - 0.5) * spread) * s;
      this.age[i] = 0;
      this.life[i] = 0.5 + r() * 0.5;
      this.size[i] = 0.12 + r() * 0.18;
      this.shade[i] = 0.85 + r() * 0.3;
      this.landedAt[i] = -1;
    }
  }

  update(dt: number): void {
    const p = this.position;
    const v = this.velocity;
    for (let i = 0; i < this.capacity; i++) {
      const age = (this.age[i] ?? 1e9) + dt;
      this.age[i] = age;
      if (age > (this.life[i] ?? 0) + SETTLE_TIME) {
        this.alpha[i] = 0;
        continue;
      }
      const landed = this.landedAt[i] ?? -1;
      if (landed < 0) {
        v[i * 3 + 1] = (v[i * 3 + 1] ?? 0) - GRAVITY * dt;
        p[i * 3] = (p[i * 3] ?? 0) + (v[i * 3] ?? 0) * dt;
        p[i * 3 + 1] = (p[i * 3 + 1] ?? 0) + (v[i * 3 + 1] ?? 0) * dt;
        p[i * 3 + 2] = (p[i * 3 + 2] ?? 0) + (v[i * 3 + 2] ?? 0) * dt;
        const ground = this.heightAt(p[i * 3] ?? 0, p[i * 3 + 2] ?? 0) + 0.02;
        if ((p[i * 3 + 1] ?? 0) <= ground) {
          p[i * 3 + 1] = ground;
          this.landedAt[i] = age;
        }
        this.alpha[i] = 0.9;
      } else {
        // Settled grains fade quickly: they become part of the ground.
        this.alpha[i] = Math.max(0, 0.9 * (1 - (age - landed) / SETTLE_TIME));
      }
    }
    const g = this.points.geometry;
    (g.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (g.getAttribute('aAlpha') as BufferAttribute).needsUpdate = true;
    (g.getAttribute('aSize') as BufferAttribute).needsUpdate = true;
    (g.getAttribute('aShade') as BufferAttribute).needsUpdate = true;
  }

  /** Keeps point sizes consistent across resolutions. */
  setViewportHeight(pixels: number): void {
    (this.points.material as ShaderMaterial).uniforms['scale']!.value = pixels * 0.5;
  }
}
