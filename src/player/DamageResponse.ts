export const impactTiming = {
  flash: 0.1,
  protection: 0.8,
  freeze: 0.04,
  push: 0.2,
} as const;

/** One simulation clock per controlled avatar. Only accepted damage starts a reaction. */
export class DamageResponse {
  private elapsed: number = impactTiming.protection;
  private pushX = 0;
  private pushZ = 0;
  stepX = 0;
  stepZ = 0;

  get invulnerable() { return this.elapsed < impactTiming.protection; }
  get flash() { return Math.max(0, 1 - this.elapsed / impactTiming.flash); }
  get opacity() {
    if (!this.invulnerable || this.elapsed <= impactTiming.flash) return 1;
    const t = (this.elapsed - impactTiming.flash) / (impactTiming.protection - impactTiming.flash);
    return 1 - 0.52 * Math.sin(3 * Math.PI * t) ** 2;
  }

  reset() {
    this.elapsed = impactTiming.protection;
    this.pushX = this.pushZ = this.stepX = this.stepZ = 0;
  }

  receive(dx: number, dz: number, intensity: number, applyDamage: () => boolean) {
    const length = Math.hypot(dx, dz);
    if (this.invulnerable || !Number.isFinite(length) || !Number.isFinite(intensity)
        || intensity <= 0 || !applyDamage()) return;
    const x = length > 0.001 ? dx / length : 0;
    const z = length > 0.001 ? dz / length : 1;
    const force = Math.min(1.5, intensity);
    this.elapsed = this.stepX = this.stepZ = 0;
    this.pushX = x * force;
    this.pushZ = z * force;
    return { x, z, shake: Math.min(0.58, 0.44 * Math.sqrt(force)) };
  }

  advance(dt: number) {
    this.stepX = this.stepZ = 0;
    if (!this.invulnerable || dt <= 0) return;
    const before = this.elapsed;
    this.elapsed += dt;
    if (this.elapsed + 1e-9 >= impactTiming.protection) this.elapsed = impactTiming.protection;
    // Planar trials use displacement instead of the controller's velocity.
    // Integrate the deceleration exactly, even on a long frame.
    if (before < impactTiming.push) {
      const remaining = (t: number) => Math.max(0, 1 - t / impactTiming.push) ** 2;
      const distance = remaining(before) - remaining(this.elapsed);
      this.stepX = this.pushX * distance;
      this.stepZ = this.pushZ * distance;
    }
  }
}
