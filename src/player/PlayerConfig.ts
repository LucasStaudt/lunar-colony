/**
 * Movement tuning. Real lunar gravity (1.62 m/s²) is the starting point;
 * every value here is a gameplay knob and may change after playtests.
 */
export const playerConfig = {
  /** Collision capsule (approximated by two spheres). */
  radius: 0.4,
  height: 1.8,

  walkSpeed: 5.5,
  runSpeed: 10,
  /** m/s² towards target speed when there is input on the ground. */
  groundAcceleration: 38,
  /** m/s² towards zero when there is no input on the ground (no ice-skating). */
  groundDeceleration: 34,
  /** Moderate air control: can correct direction, cannot reverse instantly. */
  airAcceleration: 8,

  gravity: 1.62,
  /** Descent is a bit faster than ascent so landings feel less mushy. */
  fallGravityMultiplier: 1.8,
  /** Releasing Space while rising cuts the jump short (variable height). */
  jumpCutGravityMultiplier: 3,
  jumpSpeed: 3.0,
  maxFallSpeed: 12,

  /** Grace windows that make jumping feel reliable. */
  coyoteTime: 0.12,
  jumpBufferTime: 0.15,
  /** Keeps the player glued to the ground when walking down slopes. */
  groundSnapDistance: 0.35,
  /** Facing rotation speed (rad/s-ish, exponential). */
  turnSharpness: 12,

  /**
   * Sliding (tap C on a slope): low friction, gravity pulls you
   * downhill, a jump keeps the speed (long jump).
   */
  slideMinSlope: 0.25, // tan(~14°) to start
  slideMinSpeed: 1.6, // always stops below this
  slideGravityScale: 4.5, // lunar g alone is too weak to feel
  slideFriction: 1.1, // m/s² of drag on a slope
  slideFlatFriction: 4.5, // m/s² once the ground levels out
  slideSteer: 4, // m/s² of sideways control
  slideMaxSpeed: 15.5,

  /** On the base pad in front of the door, facing the wreck. */
  spawn: { x: 2.5, z: 7.5, facing: -2.58 },
  /** Initial camera yaw offset so the base and the wreck are both in view. */
  spawnCameraOffset: -0.42,
} as const;

/** Same knobs as `playerConfig`, as plain numbers (NPCs and creatures tune their own). */
export type PlayerConfig = { readonly [K in keyof Omit<typeof playerConfig, 'spawn'>]: number } & { readonly spawn: { readonly x: number; readonly z: number; readonly facing: number } };

// Everyone runs at the same speed, `npm run dev` included: with a silent boost
// there, long walks felt half as long to us as to the people testing (23/12).
// `?rapido` in a dev build still doubles the sprint for checking far places.
const devBuild = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;
const sprintMultiplier = devBuild && new URLSearchParams(window.location.search).has('rapido') ? 2 : 1;
export const astronautConfig: PlayerConfig = {
  ...playerConfig,
  runSpeed: playerConfig.runSpeed * sprintMultiplier,
  slideMaxSpeed: playerConfig.slideMaxSpeed + playerConfig.runSpeed * (sprintMultiplier - 1),
};
