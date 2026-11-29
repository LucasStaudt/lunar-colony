import { AdditiveBlending, DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, type Scene, Vector3 } from 'three';
import { palette } from '../rendering/palette.ts';

const DEFAULT_LIFE = 0.38;

export interface RingOptions {
  /** Seconds before it appears (for staggered waves). */
  readonly delay?: number;
  /** Metres per second along the facing direction (decelerates). */
  readonly travel?: number;
  /** Tint; cream by default. */
  readonly color?: number;
  /** Peak opacity (0..1). */
  readonly opacity?: number;
}

interface Ring {
  readonly mesh: Mesh;
  readonly material: MeshBasicMaterial;
  readonly dir: Vector3;
  age: number;
  size: number;
  life: number;
  delay: number;
  travel: number;
  peak: number;
}

/**
 * Expanding pressure rings for the Pulsador (pulse-jump under the feet, push
 * waves in front of the arm, scanner sweep). Fixed pool; visual only.
 */
export class ShockRings {
  private readonly rings: Ring[] = [];
  private next = 0;

  constructor(scene: Scene, count = 14) {
    const geometry = new RingGeometry(0.8, 1, 40);
    for (let i = 0; i < count; i++) {
      const material = new MeshBasicMaterial({ color: palette.cream, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
      const mesh = new Mesh(geometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.rings.push({ mesh, material, dir: new Vector3(), age: DEFAULT_LIFE, size: 1, life: DEFAULT_LIFE, delay: 0, travel: 0, peak: 0.75 });
    }
  }

  /** Spawns a ring at a point, facing along (nx, ny, nz), growing to `size` m over `life` s. */
  spawn(x: number, y: number, z: number, nx: number, ny: number, nz: number, size: number, life = DEFAULT_LIFE, options: RingOptions = {}): void {
    const ring = this.rings[this.next]!;
    this.next = (this.next + 1) % this.rings.length;
    ring.age = 0;
    ring.size = size;
    ring.life = life;
    ring.delay = options.delay ?? 0;
    ring.travel = options.travel ?? 0;
    ring.peak = options.opacity ?? 0.75;
    ring.material.color.setHex(options.color ?? palette.cream);
    ring.material.opacity = 0;
    ring.mesh.visible = ring.delay <= 0;
    ring.mesh.scale.setScalar(0.15);
    ring.mesh.position.set(x, y, z);
    ring.dir.set(nx, ny, nz).normalize();
    ring.mesh.lookAt(x + ring.dir.x, y + ring.dir.y, z + ring.dir.z);
  }

  update(dt: number): void {
    for (const ring of this.rings) {
      if (ring.age >= ring.life) continue;
      if (ring.delay > 0) {
        ring.delay -= dt;
        if (ring.delay > 0) continue;
        ring.mesh.visible = true;
      }
      ring.age += dt;
      const t = Math.min(ring.age / ring.life, 1);
      const grow = 1 - (1 - t) ** 3; // fast out, eases
      ring.mesh.scale.setScalar(0.15 + grow * ring.size);
      if (ring.travel !== 0) ring.mesh.position.addScaledVector(ring.dir, ring.travel * (1 - t) * dt);
      ring.material.opacity = ring.peak * (1 - t) ** 1.3;
      if (t >= 1) ring.mesh.visible = false;
    }
  }
}
