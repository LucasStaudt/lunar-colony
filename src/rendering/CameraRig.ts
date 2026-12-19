import type { PerspectiveCamera } from 'three';
import { clamp, dampFactor } from '../utils/math.ts';
import { type CapsuleCollider, overlapsAny } from '../world/collision.ts';

export const cameraRigConfig = {
  /** Radians per pixel of mouse movement. */
  sensitivity: 0.0025,
  /** Elevation angle limits (radians). Positive = camera above target. */
  minPitch: -0.25,
  maxPitch: 1.2,
  initialPitch: 0.32,
  initialYaw: 0,
  distance: 7,
  minDistance: 3.5,
  maxDistance: 14,
  zoomStep: 1,
  /** Point the camera orbits around, above the feet. */
  targetHeight: 1.5,
  /** Horizontal follow is tight; vertical is softer so jumps don't jerk the view. */
  horizontalSharpness: 14,
  verticalSharpness: 4,
  distanceSharpness: 8,
  /** Minimum clearance above terrain. */
  groundClearance: 0.5,
  /** Camera keeps this distance from structures and rocks. */
  collisionRadius: 0.35,
  /** Step (m) used when checking for obstacles between player and camera. */
  occlusionStep: 0.25,
  /** Closest the camera may be pulled in by obstacles. */
  minOccludedDistance: 1.2,
  /** Pull-in is instant; recovering the distance afterwards is smooth. */
  occlusionRecoverSharpness: 4,
  /** Trauma-based shake (game-feel skill): trauma lost per second, max offset (m), max roll (rad). */
  shakeDecay: 1.4,
  shakeMaxOffset: 0.22,
  shakeMaxRoll: 0.025,
} as const;

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** Third-person orbit camera that follows a target point. Visual only. */
export class CameraRig {
  yaw: number = cameraRigConfig.initialYaw;
  pitch: number = cameraRigConfig.initialPitch;
  /** Options menu: mouse look multiplier and vertical inversion. */
  sensitivityScale = 1;
  invertY = false;
  private readonly camera: PerspectiveCamera;
  private readonly heightAt: (x: number, z: number) => number;
  private desiredDistance: number = cameraRigConfig.distance;
  private distance: number = cameraRigConfig.distance;
  /** Distance actually used after obstacle checks. */
  private effectiveDistance: number = cameraRigConfig.distance;
  private readonly focus: Point3 = { x: 0, y: 0, z: 0 };
  private readonly desired: Point3 = { x: 0, y: 0, z: 0 };
  private readonly colliders: readonly CapsuleCollider[];
  private initialized = false;
  private trauma = 0;
  private shakeTime = 0;
  private shakeStrength = 1;
  private readonly baseFov: number;
  private fovKick = 0;
  private fovKickTarget = 0;
  /** Instant FOV impulse (degrees) that springs back fast: impacts, blasts. */
  private fovPunch = 0;

  constructor(camera: PerspectiveCamera, heightAt: (x: number, z: number) => number, colliders: readonly CapsuleCollider[]) {
    this.camera = camera;
    this.heightAt = heightAt;
    this.colliders = colliders;
    this.baseFov = camera.fov;
  }

  private orbitLimit=Infinity;
  // A separate focus keeps the player's exploration camera intact on return.
  arenaCamera(){
    const rig=new CameraRig(this.camera,()=>0,[]);
    rig.sensitivityScale=this.sensitivityScale;
    rig.invertY=this.invertY;
    rig.setShakeStrength(this.shakeStrength);
    rig.desiredDistance=rig.distance=rig.effectiveDistance=this.desiredDistance;
    rig.pitch=.19;
    rig.orbitLimit=10.7;
    return rig;
  }

  /** Adds camera trauma (0..1). Shake = trauma², so small events barely move it. */
  addTrauma(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  /** Player accessibility setting, 0 = no shake. */
  setShakeStrength(strength: number): void {
    this.shakeStrength = clamp(strength, 0, 1);
  }

  /** Extra field of view in degrees (e.g. while running). Eased, never snapped. */
  setFovKick(degrees: number): void {
    this.fovKickTarget = degrees;
  }

  /** Quick FOV punch (e.g. the Pulsador firing); decays in ~0.25 s. */
  punchFov(degrees: number): void {
    this.fovPunch += degrees;
  }

  /** Places the camera directly behind a character facing `facing` (radians). */
  shiftOrigin(dx:number,dy:number,dz:number){
    this.focus.x+=dx;this.focus.y+=dy;this.focus.z+=dz;
    this.camera.position.x+=dx;this.camera.position.y+=dy;this.camera.position.z+=dz;
  }

  placeBehind(facing: number, offset = 0): void {
    this.yaw = facing + Math.PI + offset;
  }

  /** Horizontal forward direction (where W moves the player). */
  get forwardX(): number {
    return -Math.sin(this.yaw);
  }
  get forwardZ(): number {
    return -Math.cos(this.yaw);
  }

  update(dt: number, lookX: number, lookY: number, zoomSteps: number, target: Point3): void {
    const c = cameraRigConfig;
    const k = c.sensitivity * this.sensitivityScale;
    this.yaw -= lookX * k;
    this.pitch = clamp(this.pitch + (this.invertY ? -lookY : lookY) * k, c.minPitch, c.maxPitch);
    this.desiredDistance = clamp(this.desiredDistance + zoomSteps * c.zoomStep, c.minDistance, c.maxDistance);

    const tx = target.x;
    const ty = target.y + c.targetHeight;
    const tz = target.z;
    if (!this.initialized) {
      this.focus.x = tx;
      this.focus.y = ty;
      this.focus.z = tz;
      this.initialized = true;
    } else {
      const h = dampFactor(c.horizontalSharpness, dt);
      const v = dampFactor(c.verticalSharpness, dt);
      this.focus.x += (tx - this.focus.x) * h;
      this.focus.y += (ty - this.focus.y) * v;
      this.focus.z += (tz - this.focus.z) * h;
    }
    this.distance += (this.desiredDistance - this.distance) * dampFactor(c.distanceSharpness, dt);

    // Direction from focus to camera.
    const cosPitch = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosPitch;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosPitch;

    // Shorten the boom if a structure/rock sits between player and camera.
    const clear = this.unobstructedDistance(dirX, dirY, dirZ, this.distance);
    if (clear < this.effectiveDistance) this.effectiveDistance = clear;
    else this.effectiveDistance += (clear - this.effectiveDistance) * dampFactor(c.occlusionRecoverSharpness, dt);

    const d = this.desired;
    d.x = this.focus.x + dirX * this.effectiveDistance;
    d.y = this.focus.y + dirY * this.effectiveDistance;
    d.z = this.focus.z + dirZ * this.effectiveDistance;

    const minY = this.heightAt(d.x, d.z) + c.groundClearance;
    if (d.y < minY) d.y = minY;

    this.camera.position.set(d.x, d.y, d.z);
    this.camera.lookAt(this.focus.x, this.focus.y, this.focus.z);
    this.applyShake(dt);
    this.applyFov(dt);
  }

  /** Visual-only offset on top of the framed position; decays on its own. */
  private applyShake(dt: number): void {
    if (this.trauma <= 0) return;
    const c = cameraRigConfig;
    this.trauma = Math.max(0, this.trauma - c.shakeDecay * dt);
    this.shakeTime += dt * 30;
    const shake = this.trauma * this.trauma * this.shakeStrength;
    const t = this.shakeTime;
    // Summed sines at unrelated rates: smooth, never a per-frame random buzz.
    this.camera.position.x += c.shakeMaxOffset * shake * (0.6 * Math.sin(t * 1.7) + 0.4 * Math.sin(t * 3.1));
    this.camera.position.y += c.shakeMaxOffset * shake * (0.6 * Math.sin(t * 2.3) + 0.4 * Math.sin(t * 4.3));
    this.camera.rotateZ(c.shakeMaxRoll * shake * Math.sin(t * 1.1));
  }

  private applyFov(dt: number): void {
    const before = this.fovKick + this.fovPunch;
    this.fovKick += (this.fovKickTarget - this.fovKick) * dampFactor(4, dt);
    this.fovPunch += (0 - this.fovPunch) * dampFactor(14, dt);
    if (Math.abs(this.fovPunch) < 0.01) this.fovPunch = 0;
    if (Math.abs(this.fovKick + this.fovPunch - before) < 0.001) return;
    this.camera.fov = this.baseFov + this.fovKick + this.fovPunch;
    this.camera.updateProjectionMatrix();
  }

  /** Marches from the focus outwards; returns the last free distance. */
  private unobstructedDistance(dirX: number, dirY: number, dirZ: number, maxDistance: number): number {
    const c = cameraRigConfig;
    const f = this.focus;
    for (let t = c.minOccludedDistance; t <= maxDistance; t += c.occlusionStep) {
      if ((this.orbitLimit!==Infinity && Math.hypot(f.x+dirX*t,f.z+dirZ*t)>this.orbitLimit) || overlapsAny(f.x + dirX * t, f.y + dirY * t, f.z + dirZ * t, c.collisionRadius, this.colliders)) {
        return Math.max(c.minOccludedDistance, t - c.occlusionStep);
      }
    }
    return maxDistance;
  }
}
