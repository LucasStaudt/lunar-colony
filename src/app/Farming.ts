import {contracts,recordJob} from '../progression/afterglow.ts';
import type { PlayOptions } from '../audio/AudioEngine.ts';
import type { SoundCue } from '../audio/sounds.ts';
import { type Camera, ConeGeometry, Group, Mesh, MeshBasicMaterial, type Scene, SphereGeometry, Vector3 } from 'three';
import { type BuildPad, buildingYaw, padTopY } from '../colony/placement.ts';
import { type Bed, farmConfig, harvest, newFarm, plant, progress, restoreFarm, tickFarm, timeLeftText } from '../colony/farm.ts';
import { GREENHOUSE_PODS, GREENHOUSE_SOIL_Y } from '../colony/prefabs.ts';
import type { GameState } from '../core/GameState.ts';
import type { DustSystem } from '../effects/DustSystem.ts';
import type { Interactable } from '../interaction/InteractionSystem.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { flags } from '../progression/objectives.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import type { DiscoveryModel, HUD } from '../ui/HUD.ts';
import type { StringKey } from '../ui/strings.ts';
import { t } from '../ui/strings.ts';

const SEED: ItemId = 'item-seed-potato';
const GEL: ItemId = 'item-alien-gel';
const POTATO: ItemId = 'item-potato';

export interface FarmingHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly scene: Scene;
  readonly dust: DustSystem;
  giveItems(itemId: ItemId, quantity: number): number;
  spendItems(itemId: ItemId, quantity: number): boolean;
  celebrate(model: DiscoveryModel): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
  /** For the timers over the pods. */
  readonly camera: Camera;
  readonly labelParent: HTMLElement;
}

/** Pod timers show within this distance of the camera. */
const TAG_RANGE = 22;

interface PodView {
  readonly point: { id: string; x: number; y: number; z: number; range: number; promptKey: StringKey };
  readonly plant: Group;
  readonly leaves: Mesh[];
  readonly flower: Mesh;
  readonly tag: HTMLDivElement;
}

/**
 * M12b: the four growing pods of Anne's greenhouse. Plant (E, a seed, plus
 * alien gel if you carry some), wait, harvest (E). The plants grow visibly
 * — sprout, leafy, flowering when ready — and the beds are saved.
 */
export class Farming {
  private readonly host: FarmingHost;
  private beds: Bed[] = newFarm();
  private readonly pods: PodView[] = [];
  private placed = false;
  private readonly tmp = new Vector3();

  constructor(host: FarmingHost) {
    this.host = host;
    const leafMaterial = toon(palette.leaf);
    const flowerMaterial = new MeshBasicMaterial({ color: palette.cream });
    for (let i = 0; i < farmConfig.beds; i++) {
      const plantGroup = new Group();
      plantGroup.visible = false;
      const leaves: Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const leaf = new Mesh(new ConeGeometry(0.06, 0.26, 5), leafMaterial);
        const a = (k / 5) * Math.PI * 2;
        leaf.position.set(Math.sin(a) * 0.06, 0.12, Math.cos(a) * 0.06);
        leaf.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
        plantGroup.add(leaf);
        leaves.push(leaf);
      }
      const flower = new Mesh(new SphereGeometry(0.045, 8, 6), flowerMaterial);
      flower.position.y = 0.3;
      plantGroup.add(flower);
      host.scene.add(plantGroup);
      const tag = document.createElement('div');
      tag.className = 'farm-tag';
      tag.style.display = 'none';
      host.labelParent.append(tag);
      this.pods.push({ point: { id: `farm-pod-${i}`, x: 0, y: -100, z: 0, range: 1.7, promptKey: 'promptPlant' }, plant: plantGroup, leaves, flower, tag });
    }
  }

  interactables(): Interactable[] {
    return this.pods.map((p) => p.point);
  }

  /** The greenhouse went up on `pad` (or was loaded): place the pods' points and plants. */
  attach(pad: BuildPad, rotation: 0 | 1 | 2 | 3): void {
    const yaw = buildingYaw(pad, rotation);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const y0 = padTopY(pad);
    GREENHOUSE_PODS.forEach((pod, i) => {
      const view = this.pods[i];
      if (!view) return;
      const x = pad.x + pod.x * c + pod.z * s;
      const z = pad.z - pod.x * s + pod.z * c;
      view.plant.position.set(x, y0 + GREENHOUSE_SOIL_Y, z);
      view.point.x = x;
      view.point.y = y0;
      view.point.z = z;
    });
    this.placed = true;
  }

  private podIndex(id: string): number {
    return this.pods.findIndex((p) => p.point.id === id);
  }

  isAvailable(id: string): boolean | undefined {
    const i = this.podIndex(id);
    if (i < 0) return undefined;
    const bed = this.beds[i];
    return i!==this.host.state.stores.bed && this.placed && bed !== undefined && bed.state !== 'growing';
  }

  use(id: string): boolean {
    const i = this.podIndex(id);
    if (i < 0) return false;
    const bed = this.beds[i];
    const view = this.pods[i];
    if (!bed || !view) return true;
    const { state, hud } = this.host;
    if (bed.state === 'ready') {
      const amount = harvest(bed) + (state.hasFlag(flags.answered) ? 1 : 0);
      this.host.giveItems(POTATO, amount);
      this.host.sound('harvest');
      if(recordJob(state,contracts[1]))hud.showToast(t('farmDone'));
      this.host.giveItems(SEED, farmConfig.seedsPerBed);
      this.host.dust.burst(view.point.x, view.point.y + 0.4, view.point.z, 10, 0.6, 0.3);
      if (state.setFlag(flags.firstHarvest)) {
        this.host.celebrate({ stamp: t('firstHarvestStamp'), name: t('firstHarvestName'), description: t('firstHarvestDescription'), hints: [t('toastHarvested', { amount }),t('bedUnlocked')] });
      } else hud.showToast(t('toastHarvested', { amount }));
      return true;
    }
    if (!this.host.spendItems(SEED, farmConfig.seedsPerBed)) {
      hud.showToast(t('toastNoSeeds'), 'warning');
      return true;
    }
    const gel = this.host.spendItems(GEL, 1);
    plant(bed, gel);
    if(state.hasFlag('archive-tree'))bed.remaining=bed.total=farmConfig.growSeconds*.8;
    this.host.sound('plant');
    if (state.setFlag(flags.firstPlanted)) {
      hud.showTransmission(t('signalStamp'), t('plantSignal'));
    }
    hud.showToast(t(!state.hasFlag(flags.firstHarvest)?(gel?'seedBeforeGel':'seedBefore'):gel?'toastPlantedGel':'toastPlanted', { time: bed.total >= 60 ? `${Math.round(bed.total / 60)} min` : `${Math.round(bed.total)} s` }));
    return true;
  }

  fixedUpdate(dt:number,daylight=true):void {
    const s=this.host.state;
    if(daylight)work(s,dt,this.beds);
    const own=s.stores.bed;
    const batch=own<0?this.beds:this.beds.filter((_,i)=>i!==own);
    if (tickFarm(batch, dt) > 0) {
      this.host.hud.showToast(t('toastRipe'));
      this.host.sound('pickup');
    }
  }

  /** Plants grow visibly; prompts follow the bed state; timers over the pods and on the HUD. */
  update(elapsed: number, viewWidth: number, viewHeight: number): void {
    const gelInHand = this.host.state.inventory.count(GEL) > 0;
    this.updateTimers(viewWidth, viewHeight);
    this.beds.forEach((bed, i) => {
      const view = this.pods[i];
      if (!view) return;
      view.point.promptKey = bed.state === 'ready' ? 'promptHarvest' : gelInHand ? 'promptPlantGel' : 'promptPlant';
      view.plant.visible = this.placed && bed.state !== 'empty';
      if (!view.plant.visible) return;
      const k = progress(bed);
      // Sprout → leafy bush; a gentle sway (the grow fans).
      const size = 0.25 + 0.75 * k;
      view.plant.scale.set(size, 0.3 + 0.9 * k, size);
      view.plant.rotation.z = Math.sin(elapsed * 1.4 + i) * 0.05;
      view.flower.visible = bed.state === 'ready';
    });
  }

  /** "m:ss" over each growing pod (when near) and one line on the cargo card (always). */
  private updateTimers(viewWidth: number, viewHeight: number): void {
    const { hud, camera } = this.host;
    const labels = this.beds.map((bed,i) => i===this.host.state.stores.bed?t('AnneName'): (bed.state === 'growing' ? timeLeftText(bed) : bed.state === 'ready' ? t('farmReady') : t('farmEmpty')));
    const anyPlanted = this.placed && this.beds.some((b) => b.state !== 'empty');
    hud.setFarm(anyPlanted ? t('farmLine', { list: labels.join(' · ') }) : null, this.beds.some((b,i) => i!==this.host.state.stores.bed&&b.state === 'ready'));
    this.beds.forEach((bed, i) => {
      const view = this.pods[i];
      if (!view) return;
      const tag = view.tag;
      const p = view.point;
      const show = this.placed && bed.state !== 'empty' && camera.position.distanceTo(this.tmp.set(p.x, p.y, p.z)) < TAG_RANGE;
      if (show) this.tmp.set(p.x, p.y + 1.05, p.z).project(camera);
      if (!show || this.tmp.z > 1) {
        if (tag.style.display !== 'none') tag.style.display = 'none';
        return;
      }
      tag.style.display = '';
      tag.style.transform = `translate(${((this.tmp.x + 1) / 2) * viewWidth}px, ${((1 - this.tmp.y) / 2) * viewHeight}px) translate(-50%, -100%)`;
      const text = labels[i] ?? '';
      if (tag.textContent !== text) tag.textContent = text;
      tag.classList.toggle('is-ready', bed.state === 'ready');
    });
  }

  snapshot(): Bed[] {
    return this.beds.map((b) => ({ ...b }));
  }

  restore(raw: unknown): void {
    this.beds = restoreFarm(raw);
  }

  /** Objective marker: the greenhouse pods. */
  get point(): { x: number; z: number } | null {
    const first = this.pods[0];
    return this.placed && first ? { x: first.point.x, z: first.point.z } : null;
  }
}

import {work} from '../colony/shifts.ts';
