import { dampFactor, lerpAngle } from '../utils/math.ts';
import { type CapsuleCollider, closestPointOnCollider, type ColumnCollider, type Point3 } from '../world/collision.ts';
import type { PlayerConfig } from './PlayerConfig.ts';

/** What the world exposes to the controller for collision. Pure data/functions. */
export interface CollisionWorld {
  heightAt: (x: number, z: number) => number;
  obstacles: readonly CapsuleCollider[];
  /** Flat-topped columns (rock mesas). Optional. */
  columns?: readonly ColumnCollider[];
  boundsRadius: number;
  /** Walk at a surface speed on natural inclines, rather than gaining free vertical speed. */
  uphillStride?: boolean;
  /** Rise over run that boots still hold. Steeper faces are walls. Off when missing. */
  steepLimit?: number;
}

/** Distance (m) within which the top of a rock or structure still counts as under your feet. */
const TOP_CONTACT_SKIN = 0.02;

/** How far above the top edge of a column the feet may be pulled up onto it. */
const COLUMN_STEP_UP = 0.35;

/** Desired movement for one simulation step, already in world space. */
export interface MoveIntent {
  /** World-space horizontal direction, length ≤ 1. */
  moveX: number;
  moveZ: number;
  run: boolean;
  /** True on the step a jump press is delivered. */
  jumpPressed: boolean;
  jumpHeld: boolean;
  /** Held: slide on slopes (optional so older callers keep working). */
  slide?: boolean;
  /** One key-down. Releasing the key keeps coasting, pressing again brakes. */
  slidePressed?: boolean;
  blockSlide?: boolean;
  jetCruise?: boolean;
  jetBrake?: boolean;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Minimal state exposed to camera/animation. */
export interface PlayerState {
  readonly position: Readonly<Vec3>;
  readonly previousPosition: Readonly<Vec3>;
  readonly velocity: Readonly<Vec3>;
  readonly facing: number;
  readonly previousFacing: number;
  readonly grounded: boolean;
  /** Downward speed at the last landing (0 if none this step). */
  readonly landingSpeed: number;
  /** Sliding down a slope (optional for simple states in tests). */
  readonly sliding?: boolean;
}

/**
 * Kinematic character controller: explicit velocity integration with
 * analytic collision against a heightfield and sphere rocks.
 * No meshes, no DOM — pure simulation.
 */
export class PlayerController implements PlayerState {
  readonly position: Vec3;
  readonly previousPosition: Vec3;
  readonly velocity: Vec3 = { x: 0, y: 0, z: 0 };
  facing: number;
  previousFacing: number;
  grounded = true;
  landingSpeed = 0;
  /** True while sliding down a slope. */
  sliding = false;
  private slideBuffer = 0;
  /** Left the ground from a slide: keep the momentum in the air (long jump). */
  private carryMomentum = false;
  private standingOnObstacle = false;

  private readonly config: PlayerConfig;
  runScale = 1;
  jumpScale = 1;
  airControlScale = 1;
  edgeGraceBonus = 0;
  private readonly world: CollisionWorld;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  /** Seconds since the feet last touched something. */
  private airTime = 0;
  /** After a pulse-jump, releasing Space must not cut the rise short. */
  private ignoreJumpCut = false;
  /** Heights of the feet and head collision spheres above the feet. */
  private readonly sphereOffsets: readonly [number, number];
  private readonly closest: Point3 = { x: 0, y: 0, z: 0 };

  constructor(config: PlayerConfig, world: CollisionWorld) {
    this.config = config;
    this.world = world;
    this.sphereOffsets = [config.radius, config.height - config.radius];
    const { x, z, facing } = config.spawn;
    this.facing = facing;
    this.previousFacing = facing;
    const y = world.heightAt(x, z);
    this.position = { x, y, z };
    this.previousPosition = { x, y, z };
  }

  /** Places the body on the ground at (x, z), at rest (no interpolation smear). */
  /** Widens (or narrows) the walkable radius, e.g. when the Komarov Pass opens. */
  setBoundsRadius(radius: number): void {
    this.world.boundsRadius = radius;
  }

  leaveVehicle(x:number,z:number,y:number,vy:number){
    this.teleport(x,z);
    if(y>this.position.y+.02){
      this.position.y=this.previousPosition.y=y;
      this.velocity.y=vy;
      this.grounded=false;
      this.airTime=1;
      this.ignoreJumpCut=true;
    }
  }

  teleport(x: number, z: number, savedY?: number): void {
    this.sliding = false;
    this.slideBuffer = 0;
    this.carryMomentum = false;
    // A save on a mesa must resume on its surface, never inside the rock.
    const platform = savedY === undefined ? undefined : this.world.columns?.find(c =>
      savedY >= c.top - .05 && Math.hypot(x-c.x,z-c.z) < c.radius + this.config.radius*.5);
    const y = platform?.top ?? this.world.heightAt(x, z);
    for (const p of [this.position, this.previousPosition]) {
      p.x = x;
      p.y = y;
      p.z = z;
    }
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
  }

  /** A scene takes over: drop the speed and the landing, so the model doesn't keep walking or recoiling on the spot. */
  hold(): void {
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.landingSpeed = 0;
    this.sliding = false;
    this.previousFacing = this.facing;
  }

  /** True while a normal jump is still possible (on the ground or within coyote time). */
  get canGroundJump(): boolean {
    return this.grounded || this.airTime < this.config.coyoteTime + this.edgeGraceBonus;
  }

  /**
   * Pulsador pulse-jump: sets a new upward speed and adds a horizontal kick
   * (capped). Not subject to the variable-jump cut until the apex.
   */
  pulseJump(upSpeed: number, keepUpward: number, kickX: number, kickZ: number, maxHorizontal: number): void {
    const v = this.velocity;
    v.y = Math.max(v.y, 0) * keepUpward + upSpeed;
    v.x += kickX;
    v.z += kickZ;
    const h = Math.hypot(v.x, v.z);
    if (h > maxHorizontal) {
      v.x *= maxHorizontal / h;
      v.z *= maxHorizontal / h;
    }
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.ignoreJumpCut = true;
  }

  /** External push (e.g. Pulsador recoil). */
  addVelocity(x: number, y: number, z: number): void {
    this.velocity.x += x;
    this.velocity.y += y;
    this.velocity.z += z;
  }

  /** Apply a damage impulse along the normalized outward direction. */
  knockback(nx: number, nz: number, speed: number, lift: number): void {
    this.sliding = false;
    this.slideBuffer = this.jumpBufferTimer = 0;
    this.carryMomentum = false;
    // Replace inward momentum, keeping a little sideways drift. All movement
    // still passes through the normal fixed-step collision solver.
    const v = this.velocity;
    const drift = Math.max(-2, Math.min(2, (nz * v.x - nx * v.z) * 0.2));
    v.x = nz * drift;
    v.z = -nx * drift;
    if (this.grounded) this.ignoreJumpCut = true;
    this.shove(nx * speed, this.grounded ? lift : 0, nz * speed);
  }

  /**
   * A push that lifts you off the ground (the Pulsador's recoil on foot): you
   * fly a little with air control instead of ground braking eating it at once.
   * No coyote jump afterwards (it is not a fall off a ledge).
   */
  shove(x: number, y: number, z: number): void {
    this.addVelocity(x, Math.max(0, y), z);
    if (y > 0) {
      this.grounded = false;
      this.coyoteTimer = 0;
    }
  }

  fixedUpdate(dt: number, intent: MoveIntent): void {
    const c = this.config;
    const p = this.position;
    const v = this.velocity;

    this.previousPosition.x = p.x;
    this.previousPosition.y = p.y;
    this.previousPosition.z = p.z;
    this.previousFacing = this.facing;
    this.landingSpeed = 0;
    const wasGrounded = this.grounded;

    // Timers
    this.coyoteTimer = wasGrounded ? c.coyoteTime + this.edgeGraceBonus : Math.max(0, this.coyoteTimer - dt);
    this.jumpBufferTimer = intent.jumpPressed ? c.jumpBufferTime : Math.max(0, this.jumpBufferTimer - dt);

    // Horizontal velocity
    const hasInput = intent.moveX !== 0 || intent.moveZ !== 0;
    this.updateSlide(dt, intent, wasGrounded);
    let speed = intent.jetCruise ? 22*this.runScale : intent.run ? c.runSpeed*this.runScale : c.walkSpeed;
    let effort = 1;
    if (this.world.uphillStride && wasGrounded && hasInput && !this.sliding && !intent.jetCruise && !intent.jumpPressed) {
      // Look half a stride ahead. Only rising ground along the input vector matters.
      // On platforms the terrain below the feet must not slow the player down.
      const step = .65 / Math.max(.001,Math.hypot(intent.moveX,intent.moveZ));
      const rise = this.world.heightAt(p.x+step*intent.moveX,p.z+step*intent.moveZ) - p.y;
      if (rise > 0) {
        const grade = rise / .65;
        const projection = 1 / Math.hypot(1, grade);
        effort = .52 + .48*projection;
        speed *= projection * effort;
      }
    }
    const targetX = intent.moveX * speed;
    const targetZ = intent.moveZ * speed;
    if(intent.jetCruise)this.accelerateHorizontal(targetX,targetZ,44*dt);
    else if(intent.jetBrake&&!wasGrounded)this.accelerateHorizontal(targetX,targetZ,31*dt);
    else if (this.sliding) this.slideHorizontal(dt, intent);
    else if (!wasGrounded && this.carryMomentum) this.steerKeepingSpeed(dt, intent, targetX, targetZ);
    else {
      const accel = wasGrounded ? (hasInput ? c.groundAcceleration * effort : c.groundDeceleration) : c.airAcceleration * this.airControlScale;
      this.accelerateHorizontal(targetX, targetZ, accel * dt);
    }

    // Jump
    let jumped = false;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      v.y = c.jumpSpeed * this.jumpScale;
      jumped = true;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
    }

    // Gravity
    if (!wasGrounded || jumped) {
      let g = c.gravity;
      if (v.y < 0) {
        g *= c.fallGravityMultiplier;
        this.ignoreJumpCut = false;
      } else if (!intent.jumpHeld && !this.ignoreJumpCut) g *= c.jumpCutGravityMultiplier;
      v.y = Math.max(v.y - g * dt, -c.maxFallSpeed);
    }

    if (this.world.steepLimit !== undefined) this.stopAtCliff(this.world.steepLimit, dt);

    // Integrate
    p.x += v.x * dt;
    p.y += v.y * dt;
    p.z += v.z * dt;

    // Collisions
    const fallingSpeed = -v.y;
    let onRock = this.resolveObstacles();
    onRock = this.resolveColumns() || onRock;
    // Never snap down to the terrain while standing on a rock.
    const onTerrain = this.resolveTerrain(wasGrounded && !jumped && !onRock);
    // Terrain may push the body back into a rock: one extra pass settles it.
    if (onTerrain) onRock = this.resolveObstacles() || onRock;
    this.resolveBounds();
    const onGround = onRock || onTerrain;

    if (onGround && !wasGrounded) this.landingSpeed = Math.max(0, fallingSpeed);
    if (onGround) this.carryMomentum = false;
    else if (this.sliding) {
      this.carryMomentum = true;
      this.sliding = false;
    }
    this.standingOnObstacle = onRock;
    this.grounded = onGround;
    this.airTime = onGround ? 0 : this.airTime + dt;
    if (onGround) this.ignoreJumpCut = false;

    // Facing follows movement direction
    const horizontalSpeed = Math.hypot(v.x, v.z);
    if ((hasInput || this.sliding) && horizontalSpeed > 0.2) {
      this.facing = lerpAngle(this.facing, Math.atan2(v.x, v.z), dampFactor(c.turnSharpness, dt));
    }
  }

  /** Removes the part of the motion that would walk (or fly) into a face too steep to climb. */
  private stopAtCliff(limit: number, dt: number): void {
    const p = this.position, v = this.velocity, speed = Math.hypot(v.x, v.z);
    if (speed < 0.01) return;
    const probe = 0.45 + speed * dt, x = p.x + (v.x / speed) * probe, z = p.z + (v.z / speed) * probe;
    if (this.world.heightAt(x, z) - p.y <= limit * probe) return;
    const { gx, gz } = this.slopeAt(x, z), g = Math.hypot(gx, gz);
    const nx = g > 0.05 ? gx / g : v.x / speed, nz = g > 0.05 ? gz / g : v.z / speed;
    const into = v.x * nx + v.z * nz;
    if (into > 0) {
      v.x -= into * nx;
      v.z -= into * nz;
    }
    // A corner: whatever is left still points into rock.
    const rest = Math.hypot(v.x, v.z);
    if (rest > 0.01 && this.world.heightAt(p.x + (v.x / rest) * probe, p.z + (v.z / rest) * probe) - p.y > limit * probe) v.x = v.z = 0;
  }

  /** Terrain gradient (dh/dx, dh/dz) at a point. */
  private slopeAt(x: number, z: number): { gx: number; gz: number } {
    const e = 0.4;
    const h = this.world.heightAt;
    return { gx: (h(x + e, z) - h(x - e, z)) / (2 * e), gz: (h(x, z + e) - h(x, z - e)) / (2 * e) };
  }

  /** A single tap can also be queued just before landing or reaching a lip. */
  private updateSlide(dt: number, intent: MoveIntent, wasGrounded: boolean): void {
    const c = this.config;
    if (intent.blockSlide || (this.sliding && intent.slidePressed)) {
      this.sliding = false;
      this.slideBuffer = 0;
      return;
    }
    this.slideBuffer = intent.slidePressed ? 0.24 : Math.max(0, this.slideBuffer - dt);
    if (!wasGrounded || this.standingOnObstacle) {
      this.sliding = false;
      return;
    }
    if (!this.sliding && !intent.slide && !this.slideBuffer) return;
    const v = this.velocity;
    const speed = Math.hypot(v.x, v.z);
    const { gx, gz } = this.slopeAt(this.position.x, this.position.z);
    const steep = Math.hypot(gx, gz);
    if (this.sliding) {
      if (speed < c.slideMinSpeed || (steep < c.slideMinSlope && speed <= Math.min(c.runSpeed, c.walkSpeed + 3))) this.sliding = false;
      return;
    }
    if (steep < c.slideMinSlope || intent.jumpPressed) return;
    const downhill = -(v.x * gx + v.z * gz) / steep;
    if (downhill < -0.5) return;
    // Lean into gravity even when starting from rest. No repeat boost while moving.
    if (speed < c.slideMinSpeed + 0.4) {
      const launch = c.slideMinSpeed + 0.4;
      v.x = -gx / steep * launch;
      v.z = -gz / steep * launch;
    }
    this.sliding = true;
    this.slideBuffer = 0;
  }

  private slideHorizontal(dt: number, intent: MoveIntent): void {
    const c = this.config;
    const v = this.velocity;
    const { gx, gz } = this.slopeAt(this.position.x, this.position.z);
    const steep = Math.hypot(gx, gz);
    if (steep > 1e-4) {
      // Component of gravity along the slope: g·sinθ, towards downhill (-gradient).
      const sinTheta = steep / Math.sqrt(1 + steep * steep);
      const a = c.gravity * c.slideGravityScale * sinTheta;
      v.x += (-gx / steep) * a * dt;
      v.z += (-gz / steep) * a * dt;
    }
    // On level ground only steer across the glide. Holding W must not prolong it.
    const along = steep < c.slideMinSlope ? Math.max(0, (v.x * intent.moveX + v.z * intent.moveZ) / Math.max(0.01, v.x*v.x + v.z*v.z)) : 0;
    v.x += (intent.moveX - v.x * along) * c.slideSteer * dt;
    v.z += (intent.moveZ - v.z * along) * c.slideSteer * dt;
    const speed = Math.hypot(v.x, v.z);
    if (speed > 0) {
      const friction = steep >= c.slideMinSlope ? c.slideFriction : c.slideFlatFriction;
      const next = Math.min(c.slideMaxSpeed, Math.max(0, speed - friction * dt));
      v.x *= next / speed;
      v.z *= next / speed;
    }
  }

  /** Air after a slide: steer, but don't bleed the speed (long jump). */
  private steerKeepingSpeed(dt: number, intent: MoveIntent, targetX: number, targetZ: number): void {
    const v = this.velocity;
    const speed = Math.hypot(v.x, v.z);
    const targetSpeed = Math.hypot(targetX, targetZ);
    if (speed <= targetSpeed) {
      this.carryMomentum = false;
      this.accelerateHorizontal(targetX, targetZ, this.config.airAcceleration * this.airControlScale * dt);
      return;
    }
    if (targetSpeed === 0) return; // no input: keep flying straight
    const k = speed / Math.hypot(intent.moveX, intent.moveZ);
    this.accelerateHorizontal(intent.moveX * k, intent.moveZ * k, this.config.airAcceleration * this.airControlScale * dt);
  }

  /** Moves horizontal velocity towards target as a 2D vector (no axis bias). */
  private accelerateHorizontal(targetX: number, targetZ: number, maxDelta: number): void {
    const v = this.velocity;
    const dx = targetX - v.x;
    const dz = targetZ - v.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= maxDelta || dist === 0) {
      v.x = targetX;
      v.z = targetZ;
      return;
    }
    v.x += (dx / dist) * maxDelta;
    v.z += (dz / dist) * maxDelta;
  }

  /** Pushes the two body spheres out of static colliders. Returns true if standing on one. */
  private resolveObstacles(): boolean {
    const r = this.config.radius;
    const p = this.position;
    const v = this.velocity;
    const q = this.closest;
    let standing = false;

    for (const c of this.world.obstacles) {
      // Cheap horizontal reject
      if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r) continue;

      for (const offset of this.sphereOffsets) {
        const cy = p.y + offset;
        closestPointOnCollider(c, p.x, cy, p.z, q);
        const dx = p.x - q.x;
        const dy = cy - q.y;
        const dz = p.z - q.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const minDist = c.radius + r;
        // A thin skin counts as touching: resting exactly on a top (after
        // last step's push) must still be "standing", or grounded flickers
        // every other step and the Pulsador never recharges up there.
        const reach = minDist + TOP_CONTACT_SKIN;
        if (distSq >= reach * reach) continue;

        const dist = Math.sqrt(distSq) || 0.0001;
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        const push = Math.max(0, minDist - dist);

        if (ny > 0.55) {
          // Walkable top: resolve vertically to avoid sliding off.
          if (push === 0 && v.y > 0) continue; // just jumped off it
          p.y += push / ny;
          if (v.y < 0) v.y = 0;
          standing = true;
        } else {
          if (push === 0) continue; // only touching a wall: nothing to resolve
          p.x += nx * push;
          p.y += ny * push;
          p.z += nz * push;
          const into = v.x * nx + v.y * ny + v.z * nz;
          if (into < 0) {
            v.x -= nx * into;
            v.y -= ny * into;
            v.z -= nz * into;
          }
        }
      }
    }
    return standing;
  }

  /**
   * Flat-topped columns: land on the top (with a small step-up for
   * forgiveness), otherwise get pushed out of the wall.
   */
  private resolveColumns(): boolean {
    const columns = this.world.columns;
    if (!columns) return false;
    const p = this.position;
    const v = this.velocity;
    const r = this.config.radius;
    let standing = false;
    for (const col of columns) {
      const dx = p.x - col.x;
      const dz = p.z - col.z;
      const d = Math.hypot(dx, dz);
      const reach = col.radius + r * 0.5;
      if (d >= col.radius + r) continue;
      if (p.y >= col.top - COLUMN_STEP_UP && v.y <= 0.5 && d < reach) {
        if (p.y <= col.top + 0.02) {
          p.y = col.top;
          if (v.y < 0) v.y = 0;
          standing = true;
        }
      } else if (p.y < col.top - COLUMN_STEP_UP) {
        const nx = d > 0.0001 ? dx / d : 1;
        const nz = d > 0.0001 ? dz / d : 0;
        p.x = col.x + nx * (col.radius + r);
        p.z = col.z + nz * (col.radius + r);
        const into = v.x * nx + v.z * nz;
        if (into < 0) {
          v.x -= into * nx;
          v.z -= into * nz;
        }
      }
    }
    return standing;
  }

  /** Keeps feet on or above the terrain. Returns true if grounded on terrain. */
  private resolveTerrain(canSnap: boolean): boolean {
    const p = this.position;
    const v = this.velocity;
    const ground = this.world.heightAt(p.x, p.z);

    if (p.y <= ground) {
      p.y = ground;
      if (v.y < 0) v.y = 0;
      return true;
    }
    if (canSnap && v.y <= 0 && p.y - ground <= this.config.groundSnapDistance) {
      p.y = ground;
      v.y = 0;
      return true;
    }
    return false;
  }

  private resolveBounds(): void {
    const p = this.position;
    const v = this.velocity;
    const limit = this.world.boundsRadius;
    const dist = Math.hypot(p.x, p.z);
    if (dist <= limit) return;
    const nx = p.x / dist;
    const nz = p.z / dist;
    p.x = nx * limit;
    p.z = nz * limit;
    const outward = v.x * nx + v.z * nz;
    if (outward > 0) {
      v.x -= nx * outward;
      v.z -= nz * outward;
    }
    p.y = Math.max(p.y, this.world.heightAt(p.x, p.z));
  }
}
