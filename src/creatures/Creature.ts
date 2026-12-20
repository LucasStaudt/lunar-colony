import type { CompanionRole } from './roles.ts';
import { type CollisionWorld, type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { type PlayerConfig, playerConfig } from '../player/PlayerConfig.ts';
import { type MovingSphereCollider, moveSphereCollider, movingSphereCollider } from '../world/collision.ts';
import { PedriscoModel } from './PedriscoModel.ts';
import { type CreatureModel, SaltadorModel } from './SaltadorModel.ts';
import { combatConfig, type CreatureStats, recover, species } from './species.ts';
import { afterLunge, aggressionConfig, type Anger, isAngry, newAnger, provoke, tickAnger, wantsLunge } from './aggression.ts';

/**
 * One creature in the world (M10). Moves only by hopping, with the same
 * kinematic controller as the player — so it collides with rocks, the base,
 * the player and the ground like everything else (the art preview did not,
 * which is why it walked through people).
 *
 * Modes:
 *  wild:     wander; curious ones come to look at you; flee when hurt
 *  stunned:  dizzy for a while (capture or defeat window), then recovers
 *  follow:   captured, hops after the player
 *  resident: lives at the base, pottering around its home spot
 *  gone:     defeated or left; Game removes it
 */
export type CreatureMode = 'wild' | 'stunned' | 'follow' | 'resident' | 'gone';

/** Seconds to dig up out of the regolith. */
export const EMERGE_SECONDS = 1.3;
const CROUCH = 0.14;
const LAND = 0.18;

export class Creature {
  readonly stats: CreatureStats;
  readonly model: CreatureModel;
  readonly controller: PlayerController;
  readonly collider: MovingSphereCollider;
  mode: CreatureMode = 'wild';
  /** Companion name once captured. */
  name = '';
  home = { x: 0, z: 0 };
  /** Job once brought home (creatures/roles.ts). */
  role: CompanionRole = 'digger';
  /** US-47 wake-up guest: seconds before it goes back underground (0 = stays). */
  visitTimer = 0;
  /** Seconds left of the stun. */
  stunTimer = 0;
  /** Saltadores fight back when provoked or at night (creatures/aggression.ts). */
  readonly anger: Anger = newAnger();
  /** In the air on a lunge at the player (CreatureSystem checks the hit). */
  lunging = false;
  /** Length of the current crouch (a lunge crouches longer: the tell). */
  private crouchTotal = CROUCH;
  /** Seconds left of running away. */
  private fleeTimer = 0;
  private calmTime = 0;
  private greeting = 0;
  private away = false;

  get acceptsOffer(): boolean {
    return this.mode === 'wild' && this.calmTime >= 1.2 && this.fleeTimer <= 0 && this.phase === 'rest';
  }

  welcome(): void {
    this.fleeTimer = 0;
    this.calmTime = 0;
    this.greeting = 1.1;
  }
  private phase: 'rest' | 'crouch' | 'air' | 'land' = 'rest';
  /** Hops started so far (sounds watch it; no gameplay meaning). */
  hops = 0;
  private phaseTimer = 0.5;
  private airTime = 0;
  private readonly expectedAir: number;
  private hopDirX = 0;
  private hopDirZ = 0;
  private hopRun = false;
  private leftGround = false;
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };
  private readonly random: () => number;
  /** 0–1 squash pop after a hit. */
  private hitPop = 0;
  /** Seconds left of digging up out of the ground (0 = above ground). */
  emerge = 0;
  private emergeTotal = EMERGE_SECONDS;

  /** Starts underground and digs its way up (after `delay` seconds). */
  startEmerging(delay = 0): void {
    this.emergeTotal = EMERGE_SECONDS + delay;
    this.emerge = this.emergeTotal;
    this.syncCollider();
  }

  constructor(stats: CreatureStats, x: number, z: number, world: CollisionWorld, random: () => number) {
    const def = species[stats.speciesId];
    this.stats = stats;
    this.random = random;
    this.home = { x, z };
    const config: PlayerConfig = {
      ...playerConfig,
      radius: stats.speciesId === 'pedrisco' ? 0.42 : 0.36,
      height: stats.speciesId === 'pedrisco' ? 0.9 : 0.8,
      walkSpeed: def.hopSpeed,
      runSpeed: def.hopSpeed * 1.7,
      jumpSpeed: def.hopLift,
      airAcceleration: 2,
      groundDeceleration: 40,
      spawn: { x, z, facing: random() * Math.PI * 2 },
    };
    this.controller = new PlayerController(config, world);
    // Rough airtime of a hop under lunar gravity (up at g, down at 1.8 g).
    const g = playerConfig.gravity;
    const up = def.hopLift / g;
    this.expectedAir = up + Math.sqrt((def.hopLift * def.hopLift) / (g * g * playerConfig.fallGravityMultiplier));
    this.model = stats.speciesId === 'pedrisco' ? new PedriscoModel(stats.rare) : new SaltadorModel(stats.rare);
    this.collider = movingSphereCollider(`creature-${Math.floor(random() * 1e9)}`, 0.42);
    this.syncCollider();
  }

  get position(): Readonly<{ x: number; y: number; z: number }> {
    return this.controller.position;
  }

  /** Knocked by the Pulsador. */
  knock(ax: number, az: number, strength: number): void {
    this.controller.addVelocity(ax * strength, 1.6, az * strength);
    this.hitPop = 1;
    if (this.lunging) afterLunge(this.anger, false);
    this.lunging = false;
    this.lungeEnded = false;
    this.phase = 'air';
    this.leftGround = false;
    this.airTime = 0;
    this.hopDirX = 0;
    this.hopDirZ = 0;
  }

  stun(): void {
    this.mode = 'stunned';
    this.stunTimer = combatConfig.stunSeconds;
  }

  /** Pulsed but still on its feet: a Saltador gets angry instead of running. */
  provoke(): boolean {
    const temperament = species[this.stats.speciesId].temperament;
    provoke(this.anger, temperament);
    if (!isAngry(this.anger)) return false;
    this.fleeTimer = 0;
    return true;
  }

  /** The lunge came down this step; CreatureSystem calls landedHit or lungeMissed. */
  lungeEnded = false;
  get windingUp(){return this.lunging&&this.phase==='crouch';}
  get canHit(){return (this.lunging && this.phase==='air') || this.lungeEnded;}

  /** Missed: it lands where you were and has to wind up again. */
  lungeMissed(): void {
    this.lungeEnded = false;
    afterLunge(this.anger, false);
  }

  /** The lunge connected: back off for a moment. */
  landedHit(): void {
    this.lunging = false;
    this.lungeEnded = false;
    afterLunge(this.anger, true);
    this.fleeTimer = 1.4;
  }

  /** 0 calm, ~0.5 angry, 1 about to lunge (eyes). */
  get rage(): number {
    if (this.mode !== 'wild' || !isAngry(this.anger)) return 0;
    return this.lunging || (this.phase === 'crouch' && this.crouchTotal > CROUCH) ? 1 : 0.5;
  }

  scare(seconds = 4): void {
    this.calmTime = 0;
    this.fleeTimer = Math.max(this.fleeTimer, seconds);
  }

  fixedUpdate(dt: number, playerX: number, playerZ: number, playerRunning: boolean, night = false): void {
    if (this.mode === 'gone') return;
    if (this.emerge > 0) {
      this.emerge = Math.max(0, this.emerge - dt);
      this.syncCollider();
      if (this.emerge === 0) {
        // Out! A first little hop to shake the dust off.
        this.phase = 'rest';
        this.phaseTimer = 0.15;
      }
      return;
    }
    const p = this.controller.position;
    const toPlayerX = playerX - p.x;
    const toPlayerZ = playerZ - p.z;
    const toPlayer = Math.hypot(toPlayerX, toPlayerZ);

    if (this.mode === 'stunned') {
      this.stunTimer -= dt;
      if (this.stunTimer <= 0) {
        recover(this.stats);
        this.mode = 'wild';
        this.scare(5);
      }
      this.step(dt, 0, 0, false, false);
      return;
    }

    // Stop just outside a timid creature's flight zone to earn its trust.
    const patient = this.mode === 'wild' && this.stats.speciesId === 'pedrisco' && this.phase === 'rest'
      && !playerRunning && toPlayer >= 2.5 && toPlayer <= 4.5 && this.fleeTimer <= 0;
    this.calmTime = patient ? Math.min(1.3, this.calmTime + dt) : 0;
    if (this.mode === 'wild') tickAnger(this.anger, dt, species[this.stats.speciesId].temperament, night, toPlayer);
    const angry = this.mode === 'wild' && isAngry(this.anger);
    if (patient) this.phaseTimer = 0.35;
    if (this.mode === 'resident') {
      if (toPlayer > 14) this.away = true;
      if (this.away && toPlayer < 6) {
        this.away = false;
        this.welcome();
      }
    }
    this.greeting = Math.max(0, this.greeting - dt);

    // Brain only decides at the start of a hop.
    if (this.phase === 'rest') {
      this.phaseTimer -= dt;
      if (this.mode === 'wild' && !angry && playerRunning && toPlayer < 3.5) this.scare(2.5);
      // Timid ones (US-47 Pedrisco): running at them from farther off, or
      // walking right up to them, sends them rolling away. Walk up slowly.
      if (this.mode === 'wild' && species[this.stats.speciesId].temperament === 'timid' && ((playerRunning && toPlayer < species[this.stats.speciesId].sight) || toPlayer < 2.5)) this.scare(3);
      if (angry && this.fleeTimer <= 0 && wantsLunge(this.anger, toPlayer)) this.windUp(toPlayerX / toPlayer, toPlayerZ / toPlayer);
      else if (this.phaseTimer <= 0) this.chooseHop(toPlayerX, toPlayerZ, toPlayer);
    }
    this.fleeTimer = Math.max(0, this.fleeTimer - dt);

    let jump = false;
    let moveX = 0;
    let moveZ = 0;
    switch (this.phase) {
      case 'crouch':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.phase = 'air';
          this.airTime = 0;
          this.leftGround = false;
          jump = true;
          this.hops++;
          moveX = this.hopDirX;
          moveZ = this.hopDirZ;

        }
        break;
      case 'air':
        this.airTime += dt;
        moveX = this.hopDirX;
        moveZ = this.hopDirZ;
        if (!this.controller.grounded) this.leftGround = true;
        // A lunge flies straight and fast (air control alone would make it a short hop).
        if (this.lunging && this.leftGround) {
          const v = this.controller.velocity;
          v.x = this.hopDirX * aggressionConfig.lungeSpeed;
          v.z = this.hopDirZ * aggressionConfig.lungeSpeed;
        }
        if ((this.leftGround && this.controller.grounded) || this.airTime > this.expectedAir * 2.5 || (this.lunging && this.airTime > 1.1)) {
          this.phase = 'land';
          this.phaseTimer = LAND;
          if (this.lunging) {
            // Landed (maybe on you: CreatureSystem decides hit or miss this step).
            this.lunging = false;
            this.lungeEnded = true;
          }
          moveX = 0;
          moveZ = 0;
        }
        break;
      case 'land':
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.phase = 'rest';
          this.phaseTimer = this.restTime(toPlayer);
        }
        break;
      default:
        break;
    }
    this.step(dt, moveX, moveZ, jump, this.hopRun);

    // Resting near the player: look at them.
    if ((this.phase === 'rest' || (this.phase === 'crouch' && this.crouchTotal > CROUCH)) && toPlayer < 10 && this.fleeTimer <= 0) this.controller.facing = Math.atan2(toPlayerX, toPlayerZ);
  }

  /** The tell: a long crouch facing you, eyes red, then the lunge. */
  private windUp(dirX: number, dirZ: number): void {
    this.hopDirX = dirX;
    this.hopDirZ = dirZ;
    this.hopRun = true;
    this.lunging = true;
    this.controller.facing = Math.atan2(dirX, dirZ);
    this.phase = 'crouch';
    this.crouchTotal = aggressionConfig.windup;
    this.phaseTimer = this.crouchTotal;
  }

  private restTime(toPlayer: number): number {
    if (this.fleeTimer > 0) return 0.05;
    if (this.mode === 'wild' && isAngry(this.anger)) return 0.25;
    if (this.mode === 'follow') return toPlayer > 5 ? 0.05 : 0.6;
    if (this.mode === 'resident') return 1.5 + this.random() * 3.5;
    return 0.5 + this.random() * 1.8;
  }

  private chooseHop(tx: number, tz: number, toPlayer: number): void {
    const def = species[this.stats.speciesId];
    const p = this.controller.position;
    let dirX = 0;
    let dirZ = 0;
    this.hopRun = false;
    const homeward = this.mode === 'wild' && Math.hypot(p.x - this.home.x, p.z - this.home.z) > 12;
    if (homeward) {
      const a = Math.atan2(this.home.x - p.x, this.home.z - p.z);
      dirX = Math.sin(a);
      dirZ = Math.cos(a);
    } else if (this.fleeTimer > 0 && toPlayer > 0.01) {
      // Away from the player, a little zig-zag.
      const a = Math.atan2(-tx, -tz) + (this.random() - 0.5) * 0.9;
      dirX = Math.sin(a);
      dirZ = Math.cos(a);
      this.hopRun = true;
    } else if (this.mode === 'follow') {
      if (toPlayer < 3.5) return this.restAgain();
      dirX = tx / toPlayer;
      dirZ = tz / toPlayer;
      this.hopRun = toPlayer > 9;
    } else if (this.mode === 'wild' && def.temperament === 'curious' && toPlayer < def.sight) {
      // Curious: come within ~4 m, then hop around you.
      if (toPlayer > 4.5) {
        dirX = tx / toPlayer;
        dirZ = tz / toPlayer;
      } else {
        const a = Math.atan2(tx, tz) + Math.PI / 2 * (this.random() < 0.5 ? 1 : -1);
        dirX = Math.sin(a) * 0.6;
        dirZ = Math.cos(a) * 0.6;
      }
    } else {
      // Wander around home (wild) or the base (resident).
      const range = this.mode === 'resident' ? 6 : 10;
      const hx = this.home.x - p.x;
      const hz = this.home.z - p.z;
      const far = Math.hypot(hx, hz) > range;
      const a = far ? Math.atan2(hx, hz) + (this.random() - 0.5) * 0.6 : this.random() * Math.PI * 2;
      const len = this.mode === 'resident' ? 0.5 : 0.8;
      dirX = Math.sin(a) * len;
      dirZ = Math.cos(a) * len;
    }
    this.hopDirX = dirX;
    this.hopDirZ = dirZ;
    this.controller.facing = Math.atan2(dirX, dirZ);
    this.phase = 'crouch';
    this.crouchTotal = CROUCH;
    this.phaseTimer = CROUCH;
  }

  private restAgain(): void {
    this.phaseTimer = 0.4;
  }

  private step(dt: number, moveX: number, moveZ: number, jump: boolean, run: boolean): void {
    const i = this.intent;
    i.moveX = moveX;
    i.moveZ = moveZ;
    i.run = run;
    i.jumpPressed = jump;
    i.jumpHeld = this.phase === 'air';
    const keep = this.controller.facing;
    this.controller.fixedUpdate(dt, i);
    // The controller turns towards movement; keep our own facing otherwise.
    if (moveX === 0 && moveZ === 0) this.controller.facing = keep;
    this.syncCollider();
  }

  private syncCollider(): void {
    const p = this.controller.position;
    if (this.mode === 'gone' || this.emerge > 0) moveSphereCollider(this.collider, p.x, -1000, p.z);
    else moveSphereCollider(this.collider, p.x, p.y + 0.4, p.z);
  }

  /** True while still under the surface (for dust and spawn effects). */
  get digging(): boolean {
    return this.emerge > 0 && this.emerge <= EMERGE_SECONDS;
  }

  /** Visual pose for this frame. */
  render(alpha: number, dt: number, elapsed: number): void {
    const c = this.controller;
    const k = alpha;
    const x = c.previousPosition.x + (c.position.x - c.previousPosition.x) * k;
    const y = c.previousPosition.y + (c.position.y - c.previousPosition.y) * k;
    const z = c.previousPosition.z + (c.position.z - c.previousPosition.z) * k;
    this.model.root.position.set(x, y, z);
    this.model.root.rotation.y = c.facing;
    const hello = Math.sin(this.greeting * Math.PI / 1.1);
    this.model.root.rotation.z = hello * Math.sin(this.greeting * 13) * 0.18;
    this.model.root.position.y += hello * Math.abs(Math.sin(this.greeting * 7)) * 0.105;
    if (this.acceptsOffer) this.model.root.rotation.z = Math.sin(elapsed * 3) * 0.09;
    if (this.emerge > 0) {
      // Still in the ground for the delay, then rising with a wriggle.
      const k = Math.min(1, this.emerge / EMERGE_SECONDS);
      this.model.root.position.y = y - 1.0 * k * k;
      this.model.root.rotation.z = Math.sin(elapsed * 22) * 0.12 * k;
    }
    this.model.root.visible = this.mode !== 'gone';
    let hop = 0;
    if (this.phase === 'crouch') hop = (1 - this.phaseTimer / this.crouchTotal) * 0.2;
    // The tell: a long crouch shivers in place.
    if (this.phase === 'crouch' && this.crouchTotal > CROUCH) this.model.root.rotation.z = Math.sin(elapsed * 40) * 0.07;
    else if (this.phase === 'air') hop = 0.2 + 0.6 * Math.min(1, this.airTime / this.expectedAir);
    else if (this.phase === 'land') hop = 0.8 + (1 - this.phaseTimer / LAND) * 0.2;
    this.model.setFleeing?.(this.fleeTimer > 0 && this.mode === 'wild');
    this.model.roll?.(Math.hypot(c.position.x - c.previousPosition.x, c.position.z - c.previousPosition.z) * (dt * 60));
    this.model.pose(hop, elapsed, dt);
    this.model.setStunned(this.mode === 'stunned', elapsed);
    this.model.setRage?.(this.rage, elapsed);
    this.hitPop = Math.max(0, this.hitPop - dt * 4);
    const pop = 1 + Math.sin(this.hitPop * Math.PI) * 0.18;
    this.model.root.scale.set(pop, 1 / pop, pop);
  }

  remove(): void {
    this.mode = 'gone';
    this.syncCollider();
  }
}
