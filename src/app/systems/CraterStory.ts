import type { PlayOptions } from '../../audio/AudioEngine.ts';
import type { SoundCue } from '../../audio/sounds.ts';
import type { GameState } from '../../core/GameState.ts';
import type { DustSystem } from '../../effects/DustSystem.ts';
import type { Interactable, InteractionHandler } from '../../interaction/InteractionSystem.ts';
import type { PlayerModel } from '../../player/PlayerModel.ts';
import { flags } from '../../progression/objectives.ts';
import type { DiscoveryModel, HUD } from '../../ui/HUD.ts';
import { type StringKey, t } from '../../ui/strings.ts';
import type { Arca7Site } from '../../world/Arca7Site.ts';
import { cargoLayout } from '../../world/arca7Layout.ts';
import { type CapsuleCollider, capsuleCollider } from '../../world/collision.ts';
import type { StarterBase } from '../../world/StarterBase.ts';
import { antennaPoint, baseLayout, solarPanelColliders } from '../../world/structureLayout.ts';
import { terrainHeight } from '../../world/terrainHeight.ts';
import { worldData } from '../../world/worldData.ts';

/** Story points of interest near ARCA-7 (interactable ids). */
const poi = {
  antenna: 'poi-call-anne',
  cargoDoor: 'poi-arca7-cargo-door',
  pulsador: 'poi-arca7-pulsador',
  recorder: 'poi-arca7-recorder',
} as const;

export interface CraterStoryHost {
  readonly state: GameState;
  readonly hud: HUD;
  readonly site: Arca7Site;
  readonly base: StarterBase;
  readonly playerModel: PlayerModel;
  readonly dust: DustSystem;
  addSolid(capsules: readonly CapsuleCollider[]): void;
  replaceColliders(prefix: string, replacement: readonly CapsuleCollider[]): void;
  addTrauma(amount: number): void;
  sound(cue: SoundCue, options?: PlayOptions): void;
  celebrate(model: DiscoveryModel): void;
  /** The Pulsador was taken from its stand (full charges, controls on the HUD). */
  onPulsadorTaken(): void;
}

/**
 * The starting crater's story points: ARCA-7's sealed cargo bay, the
 * Pulsador on its stand, the recorder and the escape-pod beacon it reveals,
 * and the solar panel that stands up once Cado repairs it.
 */
export class CraterStory implements InteractionHandler {
  private calling = false;
  private bayMessagePending = false;
  private beaconSolid = false;
  private panelUpright = false;

  private readonly host: CraterStoryHost;

  constructor(host: CraterStoryHost) {
    this.host = host;
  }

  interactables(): Interactable[] {
    const cargo = cargoLayout();
    const doorY = terrainHeight(cargo.doorX, cargo.doorZ);
    const r = this.host.site.recorder;
    const ant = antennaPoint();
    return [
      { id: poi.antenna, x: ant.x, y: terrainHeight(ant.x, ant.z), z: ant.z, range: 3.2, promptKey: 'promptCallAnne' },
      { id: poi.cargoDoor, x: cargo.doorX, y: doorY, z: cargo.doorZ, range: 2.8, promptKey: 'promptOpenBay' },
      { id: poi.pulsador, x: cargo.doorX, y: doorY, z: cargo.doorZ, range: 2.8, promptKey: 'promptTakePulsador' },
      { id: poi.recorder, x: r.x, y: r.y, z: r.z, range: 2.2, promptKey: 'promptPlayLog' },
    ];
  }

  isAvailable(id: string): boolean | undefined {
    const state = this.host.state;
    switch (id) {
      case poi.antenna:
        return !this.calling && !state.hasFlag(flags.reachedBase) && !state.hasFlag(flags.reachedWreck);
      case poi.cargoDoor:
        return !state.hasFlag(flags.cargoOpened);
      case poi.pulsador:
        return state.hasFlag(flags.cargoOpened) && this.host.site.doorProgress >= 1 && !state.hasFlag(flags.hasPulsador);
      case poi.recorder:
        return !state.hasFlag(flags.heardLog);
    }
    return undefined;
  }

  promptFor(id: string): StringKey | undefined {
    if (id === poi.cargoDoor) return this.host.state.hasFlag(flags.signalReceived) ? 'promptOpenBay' : 'promptSealedBay';
    return undefined;
  }

  use(id: string): boolean {
    const { state, hud, site } = this.host;
    if (id === poi.antenna) {
      this.callAnne();
      return true;
    }
    if (id === poi.cargoDoor) {
      if (!state.hasFlag(flags.signalReceived)) {
        // Before the signal: knock, nothing. Plants the question.
        hud.showToast(t('toastBaySealed'), 'warning');
        this.host.sound('push-hit');
        this.host.addTrauma(0.08);
        return true;
      }
      if (!state.setFlag(flags.cargoOpened)) return true;
      site.openDoor();
      this.bayMessagePending = true;
      this.host.sound('door');
      const c = cargoLayout();
      this.host.dust.burst(c.doorX, terrainHeight(c.doorX, c.doorZ), c.doorZ, 30, 1.8, 0.4);
      this.host.addTrauma(0.28);
      return true;
    }
    if (id === poi.pulsador) {
      if (!state.setFlag(flags.hasPulsador)) return true;
      site.takePulsador();
      this.host.playerModel.setPulsadorVisible(true);
      this.host.onPulsadorTaken();
      hud.addControl('controlsPulsador');
      this.host.celebrate({
        stamp: t('discoveredStamp'),
        name: t('pulsadorName'),
        description: t('pulsadorDescription'),
        hints: [t('pulsadorHintJump')],
      });
      return true;
    }
    if (id === poi.recorder) {
      if (!state.setFlag(flags.heardLog)) return true;
      site.setLogHeard();
      this.addBeaconCollider();
      hud.showTransmission(t('logHeader'), t('logBody'), undefined, 'instant');
      this.host.addTrauma(0.1);
      return true;
    }
    return false;
  }

  /** Her own wake-up knock goes out, nobody answers, and the looping radio of Collins points at ARCA-7. */
  private callAnne(): void {
    const { state, hud, sound } = this.host;
    this.calling = true;
    sound('luna-call');
    hud.showToast(t('callAnne'));
    window.setTimeout(() => {
      this.calling = false;
      if (!state.setFlag(flags.reachedBase)) return;
      sound('lost-link');
      hud.showTransmission(t('baseRadioHeader'), t('baseRadioBody'), undefined, 'instant', () => !state.hasFlag(flags.reachedWreck));
    }, 3200);
  }

  /** From a save: doors open, the stand empty, the beacon raised (no cards, no toasts). */
  restore(): void {
    const { state, site, playerModel, hud } = this.host;
    if (state.hasFlag(flags.cargoOpened)) site.openDoor(true);
    if (state.hasFlag(flags.hasPulsador)) {
      site.takePulsador();
      playerModel.setPulsadorVisible(true);
      hud.addControl('controlsPulsador');
    }
    if (state.hasFlag(flags.heardLog)) {
      site.setLogHeard();
      this.addBeaconCollider();
    }
  }

  /** Per frame: the bay's message once the door is fully open; the panel once powered. */
  update(): void {
    if (this.bayMessagePending && this.host.site.doorProgress >= 1) {
      this.bayMessagePending = false;
      this.host.hud.showTransmission(t('bayHeader'), t('bayBody'), undefined, 'instant', () => !this.host.state.hasFlag(flags.heardLog));
    }
    if (this.host.base.isPowered && !this.panelUpright) this.standUpPanel();
  }

  /** The red beacon mast by the escape pod is solid once it has been raised. */
  private addBeaconCollider(): void {
    if (this.beaconSolid) return;
    this.beaconSolid = true;
    const b = worldData.arca7.podBeacon;
    const y = terrainHeight(b.x, b.z);
    this.host.addSolid([capsuleCollider('pod-beacon-mast', { x: b.x, y: y + 0.2, z: b.z }, { x: b.x, y: y + 4.2, z: b.z }, 0.3)]);
  }

  /** The repaired panel stands up: swap its colliders for the upright ones. */
  private standUpPanel(): void {
    this.panelUpright = true;
    const broken = baseLayout.solarPanels.find((p) => p.broken);
    if (!broken) return;
    this.host.replaceColliders(`base-${broken.id}-`, solarPanelColliders(broken.id, false));
  }
}
