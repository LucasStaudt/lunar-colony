import { type Camera, Vector3 } from 'three';
import type { GameState } from '../../core/GameState.ts';
import { flags } from '../../progression/objectives.ts';
import type { HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import { distanceLabel, placeWaypoint } from '../../ui/waypoint.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';

/** Closer than this, the objective marker hides ("you are there"). */
const ARRIVED = 3.5;
/** Pixels kept free at the screen edges for pinned markers. */
const EDGE_MARGIN = 56;
/** Seconds of play before the first tip, and between tips (so cards never pile up). */
const TIP_GAP = 3;

interface Tip {
  flag: string;
  name: StringKey;
  body: StringKey;
  hints: StringKey[];
}

const TIPS: Record<'waypoint' | 'air', Tip> = {
  waypoint: { flag: flags.tipWaypoint, name: 'tipWaypointName', body: 'tipWaypointBody', hints: ['tipWaypointHint1', 'tipWaypointHint2'] },
  air: { flag: flags.tipAir, name: 'tipAirName', body: 'tipAirBody', hints: ['tipAirHint1', 'tipAirHint2', 'tipAirHint3'] },
};

export interface GuidanceHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly camera: Camera;
  /** The player's feet. */
  playerPosition(): { x: number; z: number };
  /** Where the current objective happens (null = nowhere in particular). */
  objectiveTarget(x: number, z: number): { x: number; z: number } | null;
  /** Low on air and outside: where to go back to; otherwise null. */
  airReturn(x: number, z: number): { x: number; z: number; place: 'base' | 'chawla' } | null;
  /** The opening, naming or a blackout: no markers, no tips. */
  locked(): boolean;
  /** Top of whatever stands at (x, z) (a building, a tower), or -Infinity. */
  solidTopNear(x: number, z: number): number;
}

/**
 * Helps the player find their way (playtest feedback, 01/12/2026): an
 * on-screen marker over the objective (pinned to the edge when out of view),
 * a second one back to air when the tank runs low, and one-time "Dica" cards
 * explaining the marker and the suit air, shown only when no other card is up.
 */
export class Guidance {
  private readonly host: GuidanceHost;
  private readonly tmp = new Vector3();
  private readonly queue: Tip[] = [];
  private calm = 0;
  /** Marker heights per target (buildings rarely change; reset when it grows). */
  private readonly heights = new Map<string, number>();

  constructor(host: GuidanceHost) {
    this.host = host;
  }

  /** Per frame, after the camera moved. */
  update(realDelta: number, width: number, height: number): void {
    const { hud } = this.host;
    if (this.host.locked()) {
      hud.setWaypoint('objective', null);
      hud.setWaypoint('air', null);
      this.calm = 0;
      return;
    }
    const p = this.host.playerPosition();

    const target = this.host.objectiveTarget(p.x, p.z);
    const d = target ? Math.hypot(target.x - p.x, target.z - p.z) : 0;
    if (target && d > ARRIVED) hud.setWaypoint('objective', this.place(target.x, target.z, width, height), distanceLabel(d));
    else hud.setWaypoint('objective', null);

    const back = this.host.airReturn(p.x, p.z);
    if (back) {
      const label = t('waypointAir', { place: t(back.place === 'base' ? 'placeBase' : 'placeChawla'), dist: distanceLabel(Math.hypot(back.x - p.x, back.z - p.z)) });
      hud.setWaypoint('air', this.place(back.x, back.z, width, height), label);
    } else hud.setWaypoint('air', null);

    this.queueTips(target !== null);
    this.showNextTip(realDelta);
  }

  private place(x: number, z: number, width: number, height: number) {
    const v = this.tmp.set(x, this.markerHeight(x, z), z);
    v.applyMatrix4(this.host.camera.matrixWorldInverse);
    const behind = v.z > 0;
    v.applyMatrix4(this.host.camera.projectionMatrix);
    return placeWaypoint(v.x, v.y, behind, width, height, EDGE_MARGIN);
  }

  /** Above whatever stands there, not inside it (playtest: the marker sat in the station's wall). */
  private markerHeight(x: number, z: number): number {
    const cached = this.heights.get(`${x.toFixed(1)},${z.toFixed(1)}`);
    if (cached !== undefined) return cached;
    const ground = terrainHeight(x, z) + 1.6;
    const top = this.host.solidTopNear(x, z);
    const y = Math.max(ground, top + 1.1);
    if (this.heights.size > 64) this.heights.clear();
    this.heights.set(`${x.toFixed(1)},${z.toFixed(1)}`, y);
    return y;
  }

  private queueTips(hasObjectiveTarget: boolean): void {
    const state = this.host.state;
    const want = (tip: Tip): void => {
      if (!state.hasFlag(tip.flag) && !this.queue.includes(tip)) this.queue.push(tip);
    };
    if (hasObjectiveTarget) want(TIPS.waypoint);
    if (state.hasFlag(flags.reachedBase)) want(TIPS.air);
  }

  /** One tip at a time, after a few calm seconds with no other card or radio message. */
  private showNextTip(realDelta: number): void {
    const hud = this.host.hud;
    if (hud.cardBusy) {
      this.calm = 0;
      return;
    }
    this.calm += realDelta;
    const tip = this.queue[0];
    if (!tip || this.calm < TIP_GAP) return;
    this.queue.shift();
    if (!this.host.state.setFlag(tip.flag)) return;
    hud.showTip({ name: t(tip.name), description: t(tip.body), hints: tip.hints.map((h) => t(h)) });
    this.calm = 0;
  }
}
