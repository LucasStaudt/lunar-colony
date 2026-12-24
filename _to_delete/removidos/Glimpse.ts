import { SaltadorModel } from '../creatures/SaltadorModel.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { flags } from '../progression/objectives.ts';
import { t } from '../ui/strings.ts';
import { dampFactor, lerpAngle, smoothstep } from '../utils/math.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import type { GameServices } from './services.ts';

interface Spot {
  readonly flag: string;
  /** Where it pretends to be a rock, then every landing, ending where it digs in. */
  readonly path: readonly (readonly [number, number])[];
  /** Story window in which it can be seen. */
  ready(has: (flag: string) => boolean): boolean;
}

export interface GlimpseHost extends GameServices {
  readonly player: PlayerController;
  /** Where the camera looks (unit vector on the ground). */
  look(): { x: number; z: number };
}

const NOTICE = 21;
const FLEE = 12.5;
const HOP = 0.86;

/** Three looks, each a little closer to an answer: alone, with Cadó, and at the pass. */
export const glimpses: readonly Spot[] = [
  { flag: 'glimpse-0', path: [[22, -9.5], [25.6, -7.4], [28.2, -10.6], [32, -11.6]], ready: (has) => has(flags.heardLog) && !has(flags.rescued) },
  { flag: 'glimpse-1', path: [[25.5, 9.5], [27.5, 13], [31, 14.6], [33.6, 17.8]], ready: (has) => has(flags.rescued) && !has(flags.survivorHome) },
  { flag: 'glimpse-2', path: [[-5, -47], [-3.6, -50.6], [-6.4, -53.4], [-3.4, -56]], ready: (has) => has(flags.pulsadorUpgraded) && !has(flags.passOpened) },
];

/**
 * Something alive before the plains (23/12). A rock opens its eyes, looks at
 * the player and is gone under the dust. No name, card, marker or reward: the
 * Saltadores are only introduced after Komarov, and this is why nobody is
 * quite surprised that "this time the rocks jumped".
 */
export class Glimpse {
  private readonly host: GlimpseHost;
  private model?: SaltadorModel;
  private spot?: Spot;
  private leg = -1;
  private phase = 0;
  private awake = 0;
  private startled = false;
  private sinking = 0;
  /** Seconds Cadó still waits for a gap in the radio to say it. */
  private remark = 0;

  constructor(host: GlimpseHost) {
    this.host = host;
  }

  /** The Pulsador or a tank went off nearby. */
  startle(): void {
    if (this.spot && this.leg < 0 && this.awake > 0.2) this.startled = true;
  }

  private hide(): void {
    if (this.model) this.model.root.visible = false;
    this.spot = undefined;
  }

  private appear(spot: Spot): SaltadorModel {
    this.spot = spot;
    this.leg = -1;
    this.phase = this.awake = this.sinking = 0;
    this.startled = false;
    const m = (this.model ??= new SaltadorModel());
    if (!m.root.parent) this.host.scene.add(m.root);
    m.root.visible = true;
    m.root.rotation.set(0.2, 1.1, 0.08);
    return m;
  }

  update(dt: number, elapsed: number): void {
    const { state, player, dust, hud } = this.host;
    if (this.remark > 0) {
      this.remark -= dt;
      if (!hud.cardBusy) {
        this.remark = 0;
        hud.showFieldLine(t('glimpseCado'), true);
      }
    }
    if (state.hasFlag(flags.saltadorSeen)) {
      if (this.spot) this.hide();
      return;
    }
    const p = player.position;
    const has = (f: string): boolean => state.hasFlag(f);
    if (!this.spot) {
      const next = glimpses.find((s) => !has(s.flag) && s.ready(has) && Math.hypot(p.x - s.path[0]![0], p.z - s.path[0]![1]) < 60);
      if (!next) return;
      this.appear(next);
    }
    const spot = this.spot!, m = this.model!, body = m.root;
    if (this.leg < 0 && !spot.ready(has)) {
      this.hide();
      return;
    }
    const [sx, sz] = spot.path[0]!;
    if (this.leg < 0) {
      const d = Math.hypot(p.x - sx, p.z - sz);
      // Half buried and dark, until somebody comes near.
      this.awake += ((d < NOTICE ? 1 : 0) - this.awake) * dampFactor(3.2, dt);
      body.position.set(sx, terrainHeight(sx, sz) - 0.24 * (1 - this.awake), sz);
      if (d < NOTICE) body.rotation.y = lerpAngle(body.rotation.y, Math.atan2(p.x - sx, p.z - sz), dampFactor(4, dt));
      body.rotation.x = 0.2 * (1 - this.awake) - 0.1 * this.awake;
      m.pose(0, elapsed, dt);
      m.setAsleep(this.awake < 0.35);
      // It only runs while somebody is looking: a glimpse behind your back is no glimpse.
      const look = this.host.look();
      const seen = (look.x * (sx - p.x) + look.z * (sz - p.z)) / Math.max(0.01, d) > 0.72;
      if (seen && (d < FLEE || this.startled) && this.awake > 0.2) {
        m.setAsleep(false);
        this.leg = 0;
        state.setFlag(spot.flag);
        this.host.sound('creature-chirp', { at: body.position });
      }
      return;
    }
    if (this.leg >= spot.path.length - 1) {
      this.sinking += dt;
      const k = smoothstep(0.1, 0.75, this.sinking);
      const [x, z] = spot.path.at(-1)!;
      body.position.set(x, terrainHeight(x, z) - 1.15 * k, z);
      body.rotation.y += dt * 9 * k;
      if (k < 1 && Math.random() < dt * 24) dust.burst(x, terrainHeight(x, z), z, 5, 1.5, 0.35);
      if (this.sinking > 0.9) {
        this.hide();
        if (spot.flag === 'glimpse-1') this.remark = 25;
      }
      return;
    }
    const [ax, az] = spot.path[this.leg]!, [bx, bz] = spot.path[this.leg + 1]!;
    this.phase = Math.min(1, this.phase + dt / HOP);
    const u = Math.max(0, Math.min(1, (this.phase - 0.2) / 0.6)), lift = 4 * u * (1 - u);
    const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
    const floor = terrainHeight(ax, az) * (1 - u) + terrainHeight(bx, bz) * u;
    body.position.set(x, Math.max(terrainHeight(x, z), floor + lift * 1.35), z);
    body.rotation.y = lerpAngle(body.rotation.y, Math.atan2(bx - ax, bz - az), dampFactor(12, dt));
    body.rotation.x = 0.36 * lift * (2 * u - 1);
    m.pose(this.phase, elapsed, dt);
    if (this.phase < 1) return;
    dust.burst(x, body.position.y, z, 7, 1, 0.25);
    this.host.sound('land', { at: body.position, intensity: 0.25 });
    this.phase = 0;
    this.leg++;
    if (this.leg >= spot.path.length - 1) this.host.sound('grit', { at: body.position });
  }
}
