import { palette } from '../rendering/palette.ts';

/**
 * Central tunable parameters. Units: 1 Three.js unit ≈ 1 meter, Y is up.
 * Player tuning lives in player/PlayerConfig.ts; camera rig in rendering/CameraRig.ts.
 */
export const gameConfig = {
  loop: {
    /** Fixed simulation step in seconds (60 Hz). */
    fixedStep: 1 / 60,
    /** Max real time consumed per frame; avoids the "spiral of death" after a suspended tab. */
    maxFrameDelta: 0.25,
  },
  render: {
    maxPixelRatio: 2,
    antialias: true,
    clearColor: palette.sky,
    exposure: 1.0,
  },
  camera: {
    fov: 60,
    near: 0.1,
    far: 900,
  },
  sky: {
    starCount: 1800,
    radius: 700,
  },
  feel: {
    /** Player setting 0..1 for camera shake (accessibility). */
    shakeStrength: 0.8,
    /** Extra field of view (degrees) at full run speed. */
    runFovKick: 4,
  },
  lighting: {
    /** Low, raking sun: long shadows read as "Moon" instantly. */
    sunColor: 0xfff6ea,
    sunIntensity: 2.7,
    sunDirection: { x: -0.55, y: 0.42, z: -0.72 },
    /** Cool petrol fill so shadows read blue, like printed illustration (ART_BIBLE §2). */
    ambientSky: 0x7f9fa6,
    ambientGround: 0x4a4038,
    ambientIntensity: 1.1,
    shadowMapSize: 2048,
    /** Half-size of the shadow box that follows the player. */
    shadowExtent: 35,
    /** Highest the sun climbs at noon (radians above the horizon). Kept low for long shadows. */
    sunNoonElevation: 0.56,
    /** Night: the only light is the burning Earth (orange) plus a dim cool fill. */
    nightLightColor: 0xe0874a,
    nightLightIntensity: 0.75,
    nightAmbientSky: 0x3d4c6b,
    nightAmbientGround: 0x231e1c,
    nightAmbientIntensity: 0.55,
    /** Sky behind the stars at night (darker than palette.sky). */
    nightSky: 0x05070d,
  },
} as const;

export type GameConfig = typeof gameConfig;
