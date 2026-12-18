/**
 * Pulsador: compact pressure cannon recovered from ARCA-7 (GAME_DESIGN §4).
 * Pure state + rules; Game applies the effects to the player and props.
 */
export const pulsadorConfig = {
  /**
   * Pulse-jump charges; they only refill while standing on something.
   * One at first (jump + pulse = a double jump); Sally's upgrade adds the
   * second, so the triple jump is something you earn (playtest feedback).
   */
  maxCharges: 1,
  /** After Sally's workshop upgrade (M7). */
  upgradedMaxCharges: 2,
  rechargeSeconds: 0.5,
  /** Vertical speed after a pulse-jump (m/s). Roughly doubles a normal jump. */
  pulseJumpSpeed: 3.1,
  /** Fraction of the current upward speed kept when pulsing. */
  keepUpward: 0.4,
  /** Horizontal kick in the input direction and the cap it may reach. */
  pulseJumpHorizontal: 1.6,
  maxHorizontalAfterPulse: 9,

  pushCooldown: 0.55,
  pushRange: 5.5,
  /** cos(half-angle) of the push cone (~57°). */
  pushConeCos: 0.55,
  /** Tuned so a crate flies ~5–8 m: playful, but stays in the area. */
  pushStrength: 5.5,
  pushLift: 1.2,
  /** Backwards kick on the player when pushing mid-air. */
  airRecoil: 1.8,
  /**
   * On the ground the shot also shoves you back (low gravity, nothing to
   * brace against): a small hop backwards, so you skid a step or two.
   */
  groundRecoil: 3.6,
  groundRecoilLift: 1.6,
} as const;

export class Pulsador {
  maxCharges: number = pulsadorConfig.maxCharges;
  charges: number = pulsadorConfig.maxCharges;
  private rechargeTimer = 0;
  private pushTimer = 0;

  update(dt: number, grounded: boolean, resonant=false): void {
    this.pushTimer = Math.max(0, this.pushTimer - dt);
    if (!grounded || this.charges >= this.maxCharges) {
      this.rechargeTimer = 0;
      return;
    }
    this.rechargeTimer += dt;
    if (this.rechargeTimer + 1e-9 >= (resonant ? .35 : pulsadorConfig.rechargeSeconds)) {
      this.rechargeTimer = 0;
      this.charges += 1;
    }
  }

  /** Spends one charge for a pulse-jump. */
  tryPulseJump(): boolean {
    if (this.charges <= 0) return false;
    this.charges -= 1;
    return true;
  }

  /** Workshop upgrade: one more pressure chamber, filled right away. */
  upgrade(): void {
    this.maxCharges = pulsadorConfig.upgradedMaxCharges;
    this.charges = this.maxCharges;
  }

  tryPush(): boolean {
    if (this.pushTimer > 0) return false;
    this.pushTimer = pulsadorConfig.pushCooldown;
    return true;
  }
}
