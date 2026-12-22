import type { Interactable } from '../interaction/InteractionSystem.ts';
import { watcher } from '../progression/archive.ts';
import { scope } from '../progression/scope.ts';
import { stops, type WaysideKind } from '../progression/wayside.ts';
import { t } from '../ui/strings.ts';
import { DeafThroat, throatColliders } from '../world/DeafThroat.ts';
import { regionAt, regionFlag, regions, throatDistance, throatWeight, wayside } from '../world/regions.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { waysideColliders, WaysideView } from '../world/WaysideView.ts';
import type { GameServices } from './services.ts';

/**
 * Phase 2: the environments as places you can tell apart and move between.
 * The Deaf Throat and four small things people left behind on
 * the emptiest walks. Nothing here is an objective.
 */
export class Regions {
  private readonly host: GameServices;
  private readonly throat = new DeafThroat();
  private readonly stopsView = new WaysideView();
  private readonly points: Interactable[];
  private here: string | undefined;
  private muffled = 0;
  private time = 0;
  private beat = 9;
  private position = { x: 0, z: 0 };

  constructor(host: GameServices) {
    this.host = host;
    host.scene.add(this.throat.root);
    if (scope.wayside) host.scene.add(this.stopsView.root);
    host.addSolid([...throatColliders(), ...(scope.wayside ? waysideColliders() : [])]);
    this.points = (scope.wayside ? stops : []).map((s) => ({ id: s.id, x: s.x, z: s.z, y: terrainHeight(s.x, s.z) + 0.6, range: 2.6, promptKey: s.promptKey }));
  }

  /** 0..1: how much the Deaf Throat swallows sound where the player stands. */
  get deaf(): number {
    return this.muffled;
  }

  interactables(): Interactable[] {
    return this.points;
  }

  isAvailable(id: string): boolean | undefined {
    const stop = stops.find((s) => s.id === id);
    if (!stop) return undefined;
    // The seismograph can be used again; the rest stay as you left them.
    return stop.kind === 'needle' || !this.host.state.hasFlag(id);
  }

  use(id: string): boolean {
    const stop = stops.find((s) => s.id === id);
    if (!stop) return false;
    if (!this.isAvailable(id)) return true;
    this[stop.kind](id);
    return true;
  }

  private note(id: string, line: string): void {
    this.host.state.setFlag(id);
    this.host.hud.showFieldLine(line);
  }

  private lookout(id: string): void {
    this.host.sound('tool-lock');
    this.note(id, t('lookoutLine'));
  }

  private hearth(id: string): void {
    this.host.sound('creature-chirp', { at: wayside.hearth });
    this.note(id, t('hearthLine'));
  }

  private capsule(id: string): void {
    if (this.host.giveItems('item-iron', 2) < 2) {
      this.host.hud.showFieldLine(t('toastInventoryFull'));
      return;
    }
    this.host.sound('discovery');
    this.note(id, t('capsuleLine'));
  }

  private needle(id: string): void {
    const calm = this.host.state.hasFlag(watcher.id);
    this.beat = 0;
    if (!calm) this.host.sound('seismicBeat');
    else this.host.sound('rootBreath');
    this.note(id, t(calm ? 'needleCalm' : 'needleLine'));
  }

  /** What the seismograph draws right now (-1..1). */
  private tremor(): number {
    if (this.host.state.hasFlag(watcher.id)) return 0.24 * Math.sin(this.time * 2.1) + 0.1 * Math.sin(this.time * 3.7);
    const b = this.beat;
    const spike = (at: number, k: number): number => k * Math.exp(-(((b - at) / 0.07) ** 2));
    return spike(0.22, 0.95) - spike(0.36, 0.6) + spike(0.62, 0.6) - spike(0.76, 0.35);
  }

  update(dt: number, x: number, z: number, daylight: number): void {
    const { state } = this.host;
    this.time += dt;
    this.beat += dt;
    this.position = { x, z };
    const calm = state.hasFlag(watcher.id);
    // Deep inside Gagarin the rim hides all of this.
    const outside = Math.hypot(x, z) > 50;
    this.throat.root.visible = this.stopsView.root.visible = outside;
    if (outside) this.throat.update(throatDistance(x, z), this.time, calm);
    if (scope.wayside) this.stopsView.update(x, z, this.time, dt, daylight, this.tremor(), (kind: WaysideKind) => state.hasFlag(wayside[kind].id));

    const deaf = calm ? 0 : throatWeight(x, z);
    this.muffled += (deaf - this.muffled) * Math.min(1, dt * 1.6);
    if (dt === 0) return;
    this.arrive();
  }

  /** Crossing into an environment. Shepard and Yaping already announce themselves (crater name and sound). */
  private arrive(): void {
    const { state, hud } = this.host;
    const id = regionAt(this.position.x, this.position.z);
    if (id === this.here) return;
    this.here = id;
    if (!id) return;
    const first = state.setFlag(regionFlag(id));
    if (id !== 'throat') return;
    if (first) hud.showToast(t(regions.find((r) => r.id === id)!.nameKey));
    if (!state.hasFlag(watcher.id)) this.host.sound('deafArrival');
  }

}
