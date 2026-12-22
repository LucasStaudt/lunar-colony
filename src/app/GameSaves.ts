import type { BuildPad } from '../colony/placement.ts';
import type { CompanionJobs } from '../creatures/CompanionJobs.ts';
import type { CreatureSystem } from '../creatures/CreatureSystem.ts';
import type { GameState } from '../core/GameState.ts';
import { applySave, createSave, type SaveData, type WorldSnapshot } from '../persistence/SaveSchema.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { currentObjective } from '../progression/objectives.ts';
import type { CameraRig } from '../rendering/CameraRig.ts';
import type { HUD } from '../ui/HUD.ts';
import { setPlayerName, t } from '../ui/strings.ts';
import type { LooseProps } from '../world/LooseProps.ts';
import { reachAt } from '../progression/reach.ts';
import type { Anticipation } from './Anticipation.ts';
import {OpeningSession} from './OpeningSession.ts';
import { chapterSave, isChapter } from './chapters.ts';
import type { Expedition } from './Expedition.ts';
import type { Farming } from './Farming.ts';
import type { Frontier } from './Frontier.ts';
import type { Luna3Search } from './Luna3Search.ts';
import type { Rescue } from './Rescue.ts';
import { AutoSave } from './systems/AutoSave.ts';
import type { CanteenSystem } from './systems/CanteenSystem.ts';
import type { Construction } from './systems/Construction.ts';
import type { CraterStory } from './systems/CraterStory.ts';
import type { DayNight } from './systems/DayNight.ts';
import type { MeteorShower } from './systems/MeteorShower.ts';
import type { ObjectiveTracker } from './systems/ObjectiveTracker.ts';
import type { PulsadorActions } from './systems/PulsadorActions.ts';
import type { ResourceCollector } from './systems/ResourceCollector.ts';
import type { RoverSystem } from './systems/RoverSystem.ts';
import type { SuitAirSystem } from './systems/SuitAirSystem.ts';

/** Every system with something to keep in the save. */
export interface SaveParts {
  readonly state: GameState;
  readonly hud: HUD;
  readonly player: PlayerController;
  readonly cameraRig: CameraRig;
  readonly props: LooseProps;
  readonly dayNight: DayNight;
  readonly suit: SuitAirSystem;
  readonly farming: Farming;
  readonly canteen: CanteenSystem;
  readonly resources: ResourceCollector;
  readonly construction: Construction;
  readonly crater: CraterStory;
  readonly tool: PulsadorActions;
  readonly frontier: Frontier;
  readonly rescue: Rescue;
  readonly anticipation: Anticipation;
  readonly creatures: CreatureSystem;
  readonly jobs: CompanionJobs;
  readonly meteors: MeteorShower;
  readonly rover: RoverSystem;
  readonly expedition: Expedition;
  readonly luna3: Luna3Search;
  readonly objectives: ObjectiveTracker;
}

/**
 * Save and load (M8; US-02: moved out of Game.ts): the autosave, loading a
 * save or a chapter shortcut, rebuilding the world from it, and taking the
 * snapshot that goes into localStorage.
 */
export class GameSaves {
  readonly auto: AutoSave;
  observation?:OpeningSession;
  private readonly p: SaveParts;

  constructor(parts: SaveParts) {
    this.p = parts;
    this.auto = new AutoSave({ hud: parts.hud, snapshot: () => this.snapshot(), progressSignature: () => this.progressSignature() });
  }

  /** Returns true if a save (or a chapter shortcut) was loaded. */
  load(): boolean {
    const { hud, state, player, objectives } = this.p;
    // Developer shortcut: ?capitulo=oficina|planicies|chawla|luna3|estufa|refeitorio (never saved).
    const chapter = new URLSearchParams(window.location.search).get('capitulo');
    if (chapter === 'observacao') {
      this.auto.disabled=true;
      this.observation=new OpeningSession();
      hud.setStartNotice(t('observationNotice'));
      return false;
    }
    if (chapter === 'abertura') {
      this.auto.disabled = true;
      hud.setStartNotice(t('chapterNotice'));
      return false;
    }
    if (isChapter(chapter)) {
      this.auto.disabled = true;
      // Keep the crew name from the real save, if there is one (read only).
      const real = this.auto.load();
      this.restore(chapterSave(chapter, real.status === 'loaded' ? (real.data.playerName ?? '') : ''));
      objectives.update(player.position.x, player.position.z);
      // "Novo jogo" here restarts the chapter; it must never wipe the real save.
      hud.setContinueMode(t(currentObjective(state).titleKey), () => window.location.reload());
      hud.setStartNotice(t('chapterNotice'));
      return true;
    }
    const result = this.auto.load();
    if (result.status === 'rejected') {
      hud.setStartNotice(t(result.reason === 'newer-version' ? 'saveNewer' : 'saveRejected'));
      return false;
    }
    if (result.status !== 'loaded') return false;
    this.restore(result.data);
    objectives.update(player.position.x, player.position.z);
    hud.setContinueMode(t(currentObjective(state).titleKey), () => this.auto.newGame());
    return true;
  }

  /** Rebuilds the world from a fresh GameState + save (no cards, no toasts). */
  private restore(data: SaveData): void {
    const p = this.p;
    const state = p.state;
    applySave(state, data);
    setPlayerName(state.playerName);
    p.dayNight.restore(data.clock);
    p.suit.restore(data.suit);
    p.farming.restore(data.farm);
    p.canteen.restore(data.canteen);
    p.resources.restore();
    p.hud.setInventory(state.inventory.getSlots());

    let workshop: { pad: BuildPad; rotation: 0 | 1 | 2 | 3 } | null = null;
    for (const b of p.construction.restore()) {
      if (b.id === 'building-workshop') workshop = { pad: b.pad, rotation: b.rotation };
      if (b.id === 'building-greenhouse') p.farming.attach(b.pad, b.rotation);
      if (b.id === 'building-canteen') p.canteen.attach(b.pad, b.rotation);
    }

    const w = data.world;
    p.crater.restore();
    p.tool.restore(w.pulsador.charges);
    for (const prop of w.props) if (prop && typeof prop.id === 'string') p.props.restore(prop.id, prop.x, prop.y, prop.z);

    p.frontier.restore();
    // Player body: back where they were (inside the world bounds), camera behind.
    const bounds = reachAt(state, w.player.x, w.player.z);
    const r = Math.hypot(w.player.x, w.player.z);
    const k = r > bounds - 1 ? (bounds - 1) / r : 1;
    p.player.teleport(w.player.x * k, w.player.z * k, w.player.y);
    p.player.facing = w.player.facing;
    p.cameraRig.placeBehind(w.player.facing);

    p.rescue.restore(w.survivor, workshop);
    p.anticipation.restore(p.player.position.x, p.player.position.z);
    p.creatures.restore(data.creatures);
    p.jobs.restore(data.jobs);
    p.meteors.restore(data.meteors);
    p.rover.restore(data.rover);
    p.expedition.restore(data.expedition);
    p.luna3.restore(data.expedition);
    p.objectives.forget();
  }

  snapshot(): SaveData {
    const p = this.p;
    return createSave(p.state, this.worldSnapshot(), new Date(), {
      clock: p.dayNight.snapshot(),
      creatures: p.creatures.snapshot(),
      expedition: { ...p.expedition.snapshot(), ...p.luna3.snapshot() },
      farm: p.farming.snapshot(),
      canteen: p.canteen.snapshot(),
      suit: p.suit.snapshot(),
      jobs: p.jobs.snapshot(),
      meteors: p.meteors.snapshot(),
      rover: p.rover.snapshot(),
    });
  }

  private worldSnapshot(): WorldSnapshot {
    const { player, rescue, tool, props } = this.p;
    const pos = player.position;
    const s = rescue.survivor;
    const pulsador = tool.pulsador;
    return {
      player: { x: pos.x, y: pos.y, z: pos.z, facing: player.facing },
      pulsador: { charges: pulsador.charges, maxCharges: pulsador.maxCharges },
      survivor: s.mode === 'trapped' ? null : { mode: s.mode, x: s.position.x, z: s.position.z },
      props: props.props.map((pr) => ({ id: pr.id, x: pr.position.x, y: pr.position.y, z: pr.position.z })),
    };
  }

  /** Changes when something worth keeping happened (not just walking around). */
  private progressSignature(): string {
    const s = this.p.state;
    const inv = s.inventory.getSlots().map((x) => (x ? `${x.itemId}:${x.quantity}` : '-')).join(',');
    return `${[...s.flagSnapshot()].length}|${inv}|${s.colony.all().length}|${s.nodeEntries().join(';')}|${s.journalSeen.size}|${this.p.tool.pulsador.maxCharges}|${this.p.dayNight.clock.nights}`;
  }
}
