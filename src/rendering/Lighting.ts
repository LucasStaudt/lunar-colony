import { Color, DirectionalLight, HemisphereLight, type Scene, Vector3 } from 'three';
import type { GameConfig } from '../app/gameConfig.ts';
import type { DaySample } from '../world/dayCycle.ts';

/**
 * One shadow-casting light plus a hemisphere fill. By day the light is the
 * sun, moving across the sky; at night it is the glow of the burning Earth
 * (orange, weak, from where the Earth hangs). The shadow box follows a focus
 * point (the player) so shadows stay sharp in a small area.
 */
export class Lighting {
  /** Current sun direction (unit, towards the sun). Updated by `setDay`. */
  readonly sunDirection: Vector3;
  /** Direction the key light actually comes from (sun by day, Earth by night). */
  private readonly keyDirection = new Vector3();
  private readonly sun: DirectionalLight;
  private readonly fill: HemisphereLight;
  private readonly shadowDistance = 80;
  private shadowAge = Infinity;
  private readonly lastDirection = new Vector3();
  private readonly noon: { azimuth: number; elevation: number };
  private readonly earthDirection: Vector3;
  private readonly config: GameConfig['lighting'];
  private readonly c = {
    daySun: new Color(),
    nightLight: new Color(),
    daySky: new Color(),
    nightSky: new Color(),
    dayGround: new Color(),
    nightGround: new Color(),
  };

  constructor(scene: Scene, config: GameConfig, earthDirection: Vector3) {
    const l = config.lighting;
    this.config = l;
    this.earthDirection = earthDirection.clone().normalize();
    this.sunDirection = new Vector3(l.sunDirection.x, l.sunDirection.y, l.sunDirection.z).normalize();
    this.keyDirection.copy(this.sunDirection);
    // The configured direction is where the sun stands at noon.
    this.noon = { azimuth: Math.atan2(this.sunDirection.x, this.sunDirection.z), elevation: l.sunNoonElevation };
    this.c.daySun.set(l.sunColor);
    this.c.nightLight.set(l.nightLightColor);
    this.c.daySky.set(l.ambientSky);
    this.c.nightSky.set(l.nightAmbientSky);
    this.c.dayGround.set(l.ambientGround);
    this.c.nightGround.set(l.nightAmbientGround);

    this.fill = new HemisphereLight(l.ambientSky, l.ambientGround, l.ambientIntensity);
    scene.add(this.fill);

    this.sun = new DirectionalLight(l.sunColor, l.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(l.shadowMapSize, l.shadowMapSize);
    const cam = this.sun.shadow.camera;
    cam.left = -l.shadowExtent;
    cam.right = l.shadowExtent;
    cam.top = l.shadowExtent;
    cam.bottom = -l.shadowExtent;
    cam.near = 1;
    cam.far = this.shadowDistance * 2;
    // Toon bands make acne very visible: push the bias further than usual.
    this.sun.shadow.bias = -0.0008;
    // Playtest (01/12): stair-step shadow edges on walls lit at a grazing
    // angle, and streaks on the habitat dome. More normal bias stops the
    // self-shadowing streaks; a wider PCF radius blurs the stair-steps.
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.radius = 2;
    scene.add(this.sun, this.sun.target);
  }

  /** Options → graphics: sun shadows on or off, and their resolution. */
  setShadowQuality(enabled: boolean, mapSize: number): void {
    if (enabled !== this.sun.castShadow || this.sun.shadow.mapSize.x !== mapSize) this.shadowAge = Infinity;
    this.sun.castShadow = enabled;
    if (this.sun.shadow.mapSize.x !== mapSize) {
      this.sun.shadow.mapSize.set(mapSize, mapSize);
      // The old map is the wrong size: let three make a new one.
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  /**
   * Sun position and light mix for a moment of the day. The sun rises on one
   * side, peaks low (long shadows), sets on the other; below the horizon it
   * keeps going, so the sky disc can follow it down.
   */
  setDay(sample: DaySample): void {
    const l = this.config;
    const f = sample.sunProgress;
    const azimuth = this.noon.azimuth + (f - 0.5) * Math.PI * 0.95;
    const elevation = Math.sin(Math.PI * Math.min(1.3, Math.max(-0.3, f))) * this.noon.elevation;
    const ce = Math.cos(elevation);
    this.sunDirection.set(Math.sin(azimuth) * ce, Math.sin(elevation), Math.cos(azimuth) * ce).normalize();

    const k = sample.daylight;
    // Shadows swing from the sun to the Earth only while the light is faint.
    const sunWeight = k * l.sunIntensity;
    const earthWeight = (1 - k) * l.nightLightIntensity;
    this.keyDirection
      .copy(this.sunDirection)
      .multiplyScalar(Math.max(0.001, sunWeight))
      .addScaledVector(this.earthDirection, earthWeight);
    if (this.keyDirection.y < 0.08) this.keyDirection.y = 0.08;
    this.keyDirection.normalize();
    this.sun.intensity = sunWeight + earthWeight;
    this.sun.color.copy(this.c.nightLight).lerp(this.c.daySun, k);
    this.fill.intensity = l.nightAmbientIntensity + (l.ambientIntensity - l.nightAmbientIntensity) * k;
    this.fill.color.copy(this.c.nightSky).lerp(this.c.daySky, k);
    this.fill.groundColor.copy(this.c.nightGround).lerp(this.c.dayGround, k);
  }

  // Called after setDay, which restores the normal key light every frame.
  impactFlash(strength: number): void {
    this.keyDirection.lerp(this.earthDirection, strength).normalize();
    this.sun.color.lerp(new Color(0xffda98), strength);
    this.sun.intensity += strength * 6;
    this.fill.intensity += strength * 1.2;
  }

  /** Re-centres the shadow box on the given point. */
  follow(x: number, y: number, z: number, dt = 0, atBase = false): void {
    const d = this.keyDirection;
    const s = this.shadowDistance;
    // Keep the map aligned with its original light transform while reusing it.
    // Walking, time skips and flashes immediately restore full-rate updates.
    const focus = this.sun.target.position;
    const shadow = this.sun.shadow;
    this.shadowAge += dt;
    shadow.autoUpdate = !atBase || dt <= 0;
    if (!shadow.autoUpdate && shadow.map && this.shadowAge < 1/30 - .001
        && Math.hypot(x-focus.x,y-focus.y,z-focus.z) < .005
        && d.distanceToSquared(this.lastDirection) < .000001) return;
    this.shadowAge = 0;
    shadow.needsUpdate = true;
    this.lastDirection.copy(d);
    focus.set(x, y, z);
    this.sun.position.set(x + d.x * s, y + d.y * s, z + d.z * s);
  }
}
