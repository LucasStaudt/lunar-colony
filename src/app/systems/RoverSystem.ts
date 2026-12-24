import type { Scene } from 'three';
import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import { Footprints } from '../../effects/Footprints.ts';
import type { InteractionHandler } from '../../interaction/InteractionSystem.ts';
import type { ItemId } from '../../inventory/itemDefinitions.ts';
import type { PlayerController } from '../../player/PlayerController.ts';
import type { PlayerModel } from '../../player/PlayerModel.ts';
import { feats } from '../../progression/achievements.ts';
import { flags, ROVER_SCRAP } from '../../progression/objectives.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import { treadTexture } from '../../rendering/paintedTextures.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import { type CapsuleCollider, type ColumnCollider, moveLongCollider, movingSphereCollider, overlapsAny } from '../../world/collision.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import { worldData } from '../../world/worldData.ts';
import { newRover, roverConfig, type RoverState, type RoverWorld, roverTilt, stepRover } from '../../vehicle/roverPhysics.ts';
import { RoverModel } from '../../vehicle/RoverModel.ts';

/** What fixing the rover costs: a new wheel hub (Earth iron) and plating. */
export const ROVER_REPAIR: readonly { itemId: ItemId; quantity: number }[] = [
  { itemId: 'item-iron', quantity: 3 },
  { itemId: 'item-scrap', quantity: ROVER_SCRAP },
];
/** What the repair takes right now. */
export function roverCost(state: GameState): typeof ROVER_REPAIR {
  return state.hasFlag(flags.roverKit) ? ROVER_REPAIR.filter((c) => c.itemId !== 'item-iron') : ROVER_REPAIR;
}
const ROVER_ID = 'rover';
/** The discovery card shows when you first get this close. */
const SPOT_DISTANCE = 22;
/** A pair of tyre prints every this many metres driven (they never fade: no wind on the Moon). */
const TRACK_STEP = 0.5;
/** Half the distance between the left and right wheels (matches the model). */
const TRACK_HALF_WIDTH = 1.05;

type Mode = 'stuck' | 'parked' | 'driving';

interface RoverPoint {
  readonly id: string;
  x: number;
  y: number;
  z: number;
  readonly range: number;
  promptKey: StringKey;
}

export interface RoverHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  readonly player: PlayerController;
  readonly playerModel: PlayerModel;
  readonly cameraRig: CameraRig;
  readonly staticColliders: readonly CapsuleCollider[];
  /** Everything the player bumps into (statics, props, people, creatures). */
  readonly playerColliders: readonly CapsuleCollider[];
  readonly columns: readonly ColumnCollider[];
  /** Crates and creatures: shoved aside instead of stopping the rover. */
  isSoft(c: CapsuleCollider): boolean;
  /** Shoves the soft things the body touches; returns how many it hit. */
  ram(x: number, y: number, z: number, vx: number, vz: number, radius: number): number;
  boundsRadius(): number;
  addMoving(c: CapsuleCollider): void;
  spendItems(itemId: ItemId, quantity: number): boolean;
  celebrate(model: DiscoveryModel): void;
  addTrauma(amount: number): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
}

/**
 * The Base Collins rover (physics in vehicle/roverPhysics.ts): found stuck
 * at the end of the tracks that leave the base, repaired with Earth iron,
 * then driven (W/S, A/D; E gets in and out). Pressurised: the suit does not
 * lose air inside.
 */
/** Parked body: 2.6 m wide, 3.9 m long. Must stay under the 2.6 m at which the driver steps out. */
const PARKED_RADIUS = 1.28;
const PARKED_HALF = 0.68;

export class RoverSystem implements InteractionHandler {
  private readonly host: RoverHost;
  private readonly model = new RoverModel();
  private readonly world: RoverWorld;
  private rover: RoverState;
  private mode: Mode = 'stuck';
  /** Solid to the player while parked (moved out of the way while driving). */
  private readonly collider = movingSphereCollider('rover-body', PARKED_RADIUS);
  private readonly point: RoverPoint;
  private dustTimer = 0;
  private readonly tracks = new Footprints(900, treadTexture(), terrainHeight, 0.7, { width: 0.36, length: 0.6 });
  private trackDistance = 0;
  /** Seconds of the jump under way. */
  private airborne = 0;
  /** This step's hard obstacles (rebuilt from the live list: people and creatures come and go). */
  private readonly hard: CapsuleCollider[] = [];
  private ramSoundAt = -1;
  private clock = 0;

  constructor(host: RoverHost) {
    this.host = host;
    this.world = {
      heightAt: terrainHeight,
      obstacles: this.hard,
      columns: host.columns,
      get boundsRadius() {
        return host.boundsRadius();
      },
    };
    const spot = worldData.rover;
    this.rover = newRover(spot.x, spot.z, stuckYaw(), this.world);
    this.point = { id: ROVER_ID, x: spot.x, y: this.rover.y, z: spot.z, range: 3.4, promptKey: 'promptRoverRepair' };
    host.scene.add(this.model.root, this.tracks.mesh);
    host.addMoving(this.collider);
    this.applyMode();
  }

  /** The parked body, so creatures walk round it too. */
  get body(): CapsuleCollider {
    return this.collider;
  }

  get soundFrame(){return {terrain:'moon' as const,speed:this.rover.speed,airborne:!this.rover.grounded};}
  get driving(): boolean {
    return this.mode === 'driving';
  }

  /** Where the camera looks while driving. */
  get focus(): { x: number; y: number; z: number } {
    return { x: this.rover.x, y: this.rover.y + 0.6, z: this.rover.z };
  }

  interactables(): RoverPoint[] {
    return [this.point];
  }

  isAvailable(id: string): boolean | undefined {
    return id === ROVER_ID ? this.mode !== 'driving' : undefined;
  }

  use(id: string): boolean {
    if (id !== ROVER_ID) return false;
    if (this.mode === 'stuck') this.repair();
    else if (this.mode === 'parked') this.enter();
    return true;
  }

  /** E while driving. */
  exit(): void {
    if (this.mode !== 'driving') return;
    const r = this.rover;
    // Step out on the left; if that is blocked, out the back.
    const sides = [
      [-Math.cos(r.yaw), Math.sin(r.yaw)],
      [Math.cos(r.yaw), -Math.sin(r.yaw)],
      [-Math.sin(r.yaw), -Math.cos(r.yaw)],
    ] as const;
    let out: readonly [number, number] = sides[0];
    for (const [dx, dz] of sides) {
      const x = r.x + dx * 2.6;
      const z = r.z + dz * 2.6;
      if (!overlapsAny(x, terrainHeight(x, z) + 0.9, z, 0.5, this.host.staticColliders)) {
        out = [dx, dz];
        break;
      }
    }
    if(r.grounded)r.speed=0;
    this.mode='parked';
    this.host.sound('rover-off');
    this.host.player.leaveVehicle(r.x+out[0]*2.6,r.z+out[1]*2.6,r.y,r.vy);
    this.update();
    this.host.playerModel.root.visible = true;
    this.host.cameraRig.placeBehind(this.host.player.facing);
    this.applyMode();
  }

  /** Fixed step: driving (W/S throttle, A/D steer), or noticing it the first time. */
  private freeLook=0;
  followCamera(dt:number,moved:boolean){
    this.freeLook=moved?1.6:Math.max(0,this.freeLook-dt);
    if(this.freeLook||this.rover.speed<2)return;
    const cam=this.host.cameraRig;
    const a=this.rover.yaw+Math.PI-cam.yaw;
    cam.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-3.2*dt));
  }
  fixedUpdate(dt:number,throttle:number,steer:number,jump=false,run=false):void {
    const p = this.host.player.position;
    if (this.mode === 'stuck' && Math.hypot(p.x - this.rover.x, p.z - this.rover.z) < SPOT_DISTANCE && this.host.state.setFlag(flags.roverFound)) {
      this.host.celebrate({ stamp: t('discoveredStamp'), name: t('roverName'), description: t('roverDescription'), hints: [t(this.host.state.hasFlag(flags.roverKit) ? 'roverHintKit' : 'roverHintRepair')] });
    }
    const r=this.rover;
    if(this.mode==='stuck'||(this.mode==='parked'&&r.y<=terrainHeight(r.x,r.z)+.0001&&r.speed===0))return;
    this.clock += dt;
    this.hard.length = 0;
    for (const c of this.host.playerColliders) if (c !== this.collider && !this.host.isSoft(c)) this.hard.push(c);
    const before = { x: r.x, z: r.z };
    const driving=this.mode==='driving';
    const hop=driving&&jump&&r.grounded&&this.host.state.hasFlag('rover-hop');
    const boost=driving&&run&&throttle>0&&this.host.state.hasFlag('rover-drive');
    if(hop){
      this.host.sound('pulse-jump');
      this.host.dust.crown(r.x,r.y,r.z,2);
    }
    stepRover(r,dt,driving?{throttle,steer,hop,boost,tune:this.host.state.hasFlag('vesper-bones')?1.25:1}:{throttle:0,steer:0},this.world);
    if(!driving){
      if(r.y<=terrainHeight(r.x,r.z)+.0001)r.speed=0;
      moveLongCollider(this.collider,r.x,r.y+1,r.z,r.yaw,PARKED_HALF);
    }
    // Crates fly, creatures get bowled aside; a little speed is lost to each.
    const vx = Math.sin(r.yaw) * r.speed;
    const vz = Math.cos(r.yaw) * r.speed;
    const rammed = this.host.ram(r.x, r.y + roverConfig.radius * 0.7, r.z, vx, vz, roverConfig.radius);
    if (rammed > 0) {
      r.speed *= 0.97; // per step while ploughing: a little drag, never a wall
      if (this.clock - this.ramSoundAt > 0.4 && Math.abs(r.speed) > 1) {
        this.ramSoundAt = this.clock;
        this.host.sound('push-hit', { intensity: 0.6 });
        this.host.addTrauma(0.12);
      }
    }
    const moved = Math.hypot(r.x - before.x, r.z - before.z);
    this.airborne = driving && !r.grounded ? this.airborne + dt : 0;
    if (this.airborne > 1.2) this.host.state.setFlag(feats.flight);
    this.model.spinWheels(moved * Math.sign(r.speed));
    // Tyre tracks: one print under each side's wheels, while they touch the ground.
    if (r.grounded) {
      this.trackDistance += moved;
      while (this.trackDistance >= TRACK_STEP) {
        this.trackDistance -= TRACK_STEP;
        const sx = Math.cos(r.yaw) * TRACK_HALF_WIDTH;
        const sz = -Math.sin(r.yaw) * TRACK_HALF_WIDTH;
        this.tracks.stamp(r.x + sx, r.z + sz, r.yaw);
        this.tracks.stamp(r.x - sx, r.z - sz, r.yaw);
      }
    }
    // The driver rides along: everything that follows the player follows the rover.
    if(driving){
      this.host.player.teleport(r.x,r.z);
      this.host.player.facing=r.yaw;
    }
    if (r.landed > 1.5) {
      this.host.dust.crown(r.x, r.y, r.z, r.landed);
      if(driving)this.host.addTrauma(Math.min(0.5,r.landed*.08));
      this.host.sound('land', { intensity: Math.min(1, r.landed / 6) });
    }
    if (driving && r.bumped && Math.abs(r.speed) > 0.5) {
      this.host.addTrauma(0.25);
      this.host.sound('push-hit');
    }
    // A wake of dust behind the wheels.
    this.dustTimer -= dt;
    if (r.grounded && Math.abs(r.speed) > 3 && this.dustTimer <= 0) {
      this.dustTimer = 0.06;
      const bx = r.x - Math.sin(r.yaw) * 1.6;
      const bz = r.z - Math.cos(r.yaw) * 1.6;
      this.host.dust.burst(bx, terrainHeight(bx, bz), bz, 3, 0.8 + Math.abs(r.speed) * 0.08, 0.4);
    }
  }

  /** Per frame: the model follows the physics; the E point follows the rover. */
  update(): void {
    const r = this.rover;
    const tilt = this.mode === 'stuck' ? { pitch: 0, roll: 0 } : roverTilt(r, terrainHeight);
    this.model.setModules(this.host.state.hasFlag('rover-hop'),this.host.state.hasFlag('rover-drive'),r.speed>roverConfig.maxForward*(this.host.state.hasFlag('vesper-bones')?1.25:1)+.1);
    this.model.setPose(r.x, r.y, r.z, r.yaw, tilt.pitch, tilt.roll);
    this.point.x = r.x;
    this.point.y = r.y;
    this.point.z = r.z;
    // Out of the way while driving (the player rides inside it).
    moveLongCollider(this.collider, r.x, this.mode === 'driving' ? -1000 : r.y + 1, r.z, r.yaw, PARKED_HALF);
  }

  crossHorizon(x:number,z:number){
    const r=this.rover;
    r.y+=terrainHeight(x,z)-terrainHeight(r.x,r.z);
    r.x=x;r.z=z;
    this.host.player.teleport(x,z);
    this.update();
  }

  snapshot(): { mode: 'stuck' | 'parked'; x: number; z: number; yaw: number } {
    const r = this.rover;
    return { mode: this.mode === 'stuck' ? 'stuck' : 'parked', x: Math.round(r.x * 10) / 10, z: Math.round(r.z * 10) / 10, yaw: Math.round(r.yaw * 100) / 100 };
  }

  restore(raw: unknown): void {
    const spot = worldData.rover;
    const r = (typeof raw === 'object' && raw !== null ? raw : {}) as { mode?: unknown; x?: unknown; z?: unknown; yaw?: unknown };
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    const repaired = r.mode === 'parked' || this.host.state.hasFlag(flags.roverRepaired);
    this.mode = repaired ? 'parked' : 'stuck';
    const x = repaired && num(r.x) ? r.x : spot.x;
    const z = repaired && num(r.z) ? r.z : spot.z;
    this.rover = newRover(x, z, repaired && num(r.yaw) ? r.yaw : stuckYaw(), this.world);
    this.applyMode();
    this.update();
  }

  private repair(): void {
    const { state, hud } = this.host;
    const cost = roverCost(state);
    const missing = cost.some((c) => state.inventory.count(c.itemId) < c.quantity);
    if (missing) {
      hud.showToast(t('toastRoverNeeds'), 'warning');
      return;
    }
    for (const c of cost) this.host.spendItems(c.itemId, c.quantity);
    state.setFlag(flags.roverRepaired);
    this.mode = 'parked';
    this.applyMode();
    this.host.dust.burst(this.rover.x, this.rover.y, this.rover.z, 30, 1.6, 0.5);
    this.host.sound('built');
    this.host.celebrate({ stamp: t('repairedStamp'), name: t('roverName'), description: t('roverRepairedDescription'), hints: [t('roverHintDrive')] });
  }

  private enter(): void {
    this.mode = 'driving';
    const jump=this.host.state.hasFlag('rover-hop'),drive=this.host.state.hasFlag('rover-drive');
    if(jump||drive)this.host.hud.showToast(t(jump&&drive?'bothMods':jump?'hopMod':'driveMod'));
    this.host.playerModel.root.visible = false;
    this.host.hud.setInteractPrompt(null);
    this.host.sound('rover-on');
    this.applyMode();
  }

  setGrowth(stage:number){this.model.pilot.seedSuit.setStage(stage);}
  setRescues(count: number): void {
    this.model.pilot.setRescues(count);
  }

  private applyMode(): void {
    this.model.setStuck(this.mode === 'stuck');
    this.model.setDriver(this.mode === 'driving');
    this.point.promptKey = this.mode === 'stuck' ? 'promptRoverRepair' : 'promptRoverDrive';
  }
}

/** Heading of the tracks where they end (the rover rolled along them). */
function stuckYaw(): number {
  const b = worldData.base;
  const end = worldData.rover;
  const dx = end.x - (b.x + 7);
  const dz = end.z - (b.z - 2) + 5 * Math.PI * 2;
  return Math.atan2(dx, dz);
}
