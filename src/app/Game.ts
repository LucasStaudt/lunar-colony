import { Color, type Group, Quaternion, Scene, Vector3 } from 'three';
import { build, type BuildCheck, checkBuild } from '../colony/buildCommands.ts';
import { type BuildingDefinition, buildingDefinitions } from '../colony/buildingDefinitions.ts';
import { BuildSiteView } from '../colony/BuildSiteView.ts';
import { findPad, padTopY, worldColliders } from '../colony/placement.ts';
import { GameLoop } from '../core/GameLoop.ts';
import { DustSystem } from '../effects/DustSystem.ts';
import { Footprints } from '../effects/Footprints.ts';
import { ShockRings } from '../effects/ShockRings.ts';
import { GameState } from '../core/GameState.ts';
import { InputManager } from '../input/InputManager.ts';
import { type Interactable, findFocus, type Viewer } from '../interaction/InteractionSystem.ts';
import { type ItemId, itemDefinitions } from '../inventory/itemDefinitions.ts';
import { currentObjective, flags, type ObjectiveView, pendingBuilding } from '../progression/objectives.ts';
import { relativeBearing } from '../progression/signals.ts';
import { resourceDefinitions } from '../resources/resourceDefinitions.ts';
import { podColliders, podLayout } from '../world/podLayout.ts';
import { playerConfig } from '../player/PlayerConfig.ts';
import { type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { CameraRig } from '../rendering/CameraRig.ts';
import { Lighting } from '../rendering/Lighting.ts';
import { bootPrintTexture, disposePaintedTextures, treadTexture } from '../rendering/paintedTextures.ts';
import { Renderer } from '../rendering/Renderer.ts';
import { createSky, updateSky } from '../rendering/Sky.ts';
import { disposeToon } from '../rendering/toon.ts';
import { collectResource } from '../resources/collectResource.ts';
import { createResourceNodes, type ResourceNode } from '../resources/resourceNodes.ts';
import { ResourceNodeView } from '../resources/ResourceNodeView.ts';
import { type BuildCardModel, type DiscoveryModel, HUD } from '../ui/HUD.ts';
import { setPlayerName, type StringKey, t } from '../ui/strings.ts';
import { NameCard } from '../ui/NameCard.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { Pulsador, pulsadorConfig } from '../tools/Pulsador.ts';
import { Arca7Site } from '../world/Arca7Site.ts';
import { cargoColliders, cargoLayout, loosePropDefs, mesaCameraCollider, mesaLayout } from '../world/arca7Layout.ts';
import { type CapsuleCollider, type ColumnCollider, capsuleCollider } from '../world/collision.ts';
import { LooseProps } from '../world/LooseProps.ts';
import { LoosePropsView } from '../world/LoosePropsView.ts';
import { disposeGlowTexture } from '../utils/glowTexture.ts';
import { createRocks, rockColliders } from '../world/rockObstacles.ts';
import { createRocksMesh } from '../world/Rocks.ts';
import { StarterBase } from '../world/StarterBase.ts';
import { Storytelling } from '../world/Storytelling.ts';
import { baseColliders, baseLayout, habitatDoor, resolveWreckSections, solarPanelColliders, wreckColliders } from '../world/structureLayout.ts';
import { FindsView } from '../world/FindsView.ts';
import { Wreck } from '../world/Wreck.ts';
import { createTerrainMesh } from '../world/Terrain.ts';
import { basePadY, terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import { palette } from '../rendering/palette.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { browserStorage, SaveManager } from '../persistence/SaveManager.ts';
import { applySave, createSave, type SaveData, type WorldSnapshot } from '../persistence/SaveSchema.ts';
import { BrokenEarth, EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { CrashSiteView } from '../world/CrashSiteView.ts';
import { Anticipation } from './Anticipation.ts';
import { chapterSave, isChapter } from './chapters.ts';
import { Expedition } from './Expedition.ts';
import { Frontier } from './Frontier.ts';
import { Luna3Search } from './Luna3Search.ts';
import { Intro } from './Intro.ts';
import { CAPTURE_ID, CreatureSystem } from '../creatures/CreatureSystem.ts';
import { advanceClock, canSleep, type ClockEvent, type DayClock, dayCycleConfig, minutesLeft, newClock, restoreClock, sampleDay, sleepToDawn } from '../world/dayCycle.ts';
import { Rescue } from './Rescue.ts';
import { gameConfig } from './gameConfig.ts';

/** Story points of interest near ARCA-7 (interactable ids). */
const poi = {
  cargoDoor: 'poi-arca7-cargo-door',
  pulsador: 'poi-arca7-pulsador',
  recorder: 'poi-arca7-recorder',
  habitatBed: 'poi-base-habitat-bed',
} as const;

/** Composition root: wires systems together. Holds no gameplay rules itself. */
export class Game {
  private readonly scene = new Scene();
  private readonly renderer: Renderer;
  private readonly input: InputManager;
  private readonly hud: HUD;
  private readonly lighting: Lighting;
  private readonly sky: Group;
  private readonly player: PlayerController;
  private readonly playerModel = new PlayerModel();
  private readonly cameraRig: CameraRig;
  private readonly loop: GameLoop;
  private readonly base: StarterBase;
  private readonly wreck: Wreck;
  private elapsed = 0;

  private readonly state = new GameState();
  private readonly nodes = new Map<string, ResourceNode>();
  private readonly interactables: Interactable[];
  private readonly nodeView: ResourceNodeView;
  private readonly viewer: Viewer = { x: 0, y: 0, z: 0, viewX: 0, viewZ: -1 };

  // Feel / juice (visual only)
  private readonly dust: DustSystem;
  private readonly footprints: Footprints;
  private strideDistance = 0;

  // Construction (M4)
  private readonly buildSites = new BuildSiteView();
  /** Never moves: rocks, base, wreck, cargo bay, built towers. */
  private readonly staticColliders: CapsuleCollider[];
  /** What the player bumps into: static + loose props. */
  private readonly colliders: CapsuleCollider[];
  /** What the camera boom avoids: player colliders + the mesa. */
  private readonly cameraColliders: CapsuleCollider[];
  private buildMode: { padId: string; rotation: 0 | 1 | 2 | 3; cardKey: string } | null = null;
  /** What the open build card is about (the colony's next building). */
  private buildDef: BuildingDefinition = buildingDefinitions['building-relay-tower'];
  private leftFoot = true;

  // ARCA-7 cargo bay, Pulsador, mesa (M5)
  private readonly site: Arca7Site;
  private readonly columns: ColumnCollider[];
  private readonly props: LooseProps;
  private readonly propsView: LoosePropsView;
  private readonly pulsador = new Pulsador();
  private readonly rings: ShockRings;
  private shownCharges = -1;
  private bayMessagePending = false;
  private slowMoTimer = 0;
  private hitStopTimer = 0;
  private readonly muzzleFlash = createGlow(palette.cream, 1.2);
  // Scanner, journal, report, optional finds (M6)
  private readonly anticipation: Anticipation;
  // First survivor (M7)
  private readonly rescue: Rescue;
  private objective: ObjectiveView | null = null;
  // Opening (new games only) + the sky set piece
  private readonly earth: BrokenEarth;
  private readonly crashSite: CrashSiteView;
  private intro: Intro | null = null;
  private panelColliderUpright = false;
  private readonly frontier: Frontier;
  private readonly creatures: CreatureSystem;
  private readonly expedition: Expedition;
  private readonly luna3: Luna3Search;
  /** Creatures from the save, placed once the player is back in the world. */
  private pendingCreatures: unknown = null;
  private pendingExpedition: unknown = null;
  private readonly container: HTMLElement;
  // Day and night (M10)
  private clock: DayClock = newClock();
  private sleepTimer = 0;
  private readonly daySkyColor = new Color(gameConfig.render.clearColor);
  private readonly nightSkyColor = new Color(gameConfig.lighting.nightSky);
  private readonly skyColor = new Color();
  private slideDustTimer = 0;

  // Reused per frame to avoid allocations.
  private readonly look = { x: 0, y: 0 };
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container, this.scene, gameConfig);
    this.input = new InputManager(this.renderer.canvas);
    this.hud = new HUD(container, () => this.input.requestPointerLock());
    this.input.onPointerLock((locked) => this.hud.setPointerLocked(locked));

    this.lighting = new Lighting(this.scene, gameConfig, EARTH_DIRECTION);
    this.sky = createSky(gameConfig.sky.starCount, gameConfig.sky.radius, this.lighting.sunDirection);
    this.scene.add(this.sky);
    this.earth = new BrokenEarth(gameConfig.sky.radius * 0.85);
    this.sky.add(this.earth.root);
    this.crashSite = new CrashSiteView();
    this.scene.add(this.crashSite.root);

    const rocks = createRocks();
    const wreckSections = resolveWreckSections();
    const cargo = cargoLayout();
    const mesa = mesaLayout();
    this.columns = [mesa];
    this.staticColliders = [...rockColliders(rocks), ...baseColliders(), ...wreckColliders(wreckSections), ...cargoColliders(cargo), ...FindsView.colliders(), ...podColliders(podLayout()), ...CrashSiteView.colliders()];
    this.props = new LooseProps([...loosePropDefs(), podLayout().slab], terrainHeight, this.staticColliders, this.columns, worldData.boundsRadius);
    const colliders: CapsuleCollider[] = [...this.staticColliders, ...this.props.colliders()];
    this.colliders = colliders;
    this.cameraColliders = [...colliders, mesaCameraCollider(mesa)];

    this.base = new StarterBase();
    this.wreck = new Wreck(wreckSections);
    this.site = new Arca7Site(cargo, mesa, t('bayScratch'));
    this.propsView = new LoosePropsView(this.props.props);
    this.rings = new ShockRings(this.scene);
    this.muzzleFlash.material.opacity = 0;
    this.scene.add(this.muzzleFlash);
    this.anticipation = new Anticipation({
      state: this.state,
      hud: this.hud,
      input: this.input,
      rings: this.rings,
      celebrate: (model) => this.celebrate(model),
      giveItems: (itemId, quantity) => this.giveItems(itemId, quantity),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
      objectiveTarget: () => this.objectiveTargetPoint(),
      survivorPosition: () => (this.state.hasFlag(flags.rescued) ? this.rescue.survivor.position : null),
    });
    this.scene.add(this.anticipation.finds.root);
    this.scene.add(createTerrainMesh(), createRocksMesh(rocks), this.base.root, this.wreck.root, this.site.root, this.propsView.root);

    const resourceNodes = createResourceNodes();
    for (const node of resourceNodes) this.nodes.set(node.id, node);
    this.interactables = resourceNodes.map((node) => {
      const def = resourceDefinitions[node.kind];
      return { id: node.id, x: node.x, y: node.y, z: node.z, range: def.interactRange, promptKey: def.promptKey };
    });
    const doorY = terrainHeight(cargo.doorX, cargo.doorZ);
    this.interactables.push(
      { id: poi.cargoDoor, x: cargo.doorX, y: doorY, z: cargo.doorZ, range: 2.8, promptKey: 'promptOpenBay' },
      { id: poi.pulsador, x: cargo.doorX, y: doorY, z: cargo.doorZ, range: 2.8, promptKey: 'promptTakePulsador' },
      { id: poi.recorder, x: this.site.recorder.x, y: this.site.recorder.y, z: this.site.recorder.z, range: 2.2, promptKey: 'promptPlayLog' },
    );
    this.interactables.push(...this.anticipation.interactables());
    const door = habitatDoor();
    this.interactables.push({ id: poi.habitatBed, x: door.x, y: basePadY(), z: door.z, range: 2.4, promptKey: 'promptSleep' });
    for (const pad of worldData.buildPads) {
      this.interactables.push({ id: pad.id, x: pad.x, y: padTopY(pad), z: pad.z, range: 3.4, promptKey: 'promptBuild' });
    }
    this.scene.add(this.buildSites.root);
    this.nodeView = new ResourceNodeView(resourceNodes);
    this.scene.add(this.nodeView.root);
    this.hud.setInventory(this.state.inventory.getSlots());

    const bootPrint = bootPrintTexture();
    this.dust = new DustSystem(700, terrainHeight);
    this.rescue = new Rescue({
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      base: this.base,
      dust: this.dust,
      rings: this.rings,
      pulsador: this.pulsador,
      staticColliders: this.staticColliders,
      columns: this.columns,
      celebrate: (model) => this.celebrate(model),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
    });
    const slab = this.props.props.find((p) => p.id === podLayout().slab.id);
    if (slab) this.rescue.attachSlab(slab);
    this.colliders.push(this.rescue.collider);
    this.interactables.push(...this.rescue.interactables());
    this.footprints = new Footprints(300, bootPrint, terrainHeight);
    this.scene.add(this.dust.points, this.footprints.mesh, new Storytelling(bootPrint, treadTexture()).root);

    this.player = new PlayerController(playerConfig, {
      heightAt: terrainHeight,
      obstacles: colliders,
      columns: this.columns,
      boundsRadius: worldData.boundsRadius,
    });
    this.scene.add(this.playerModel.root);
    this.cameraRig = new CameraRig(this.renderer.camera, terrainHeight, this.cameraColliders);
    this.cameraRig.placeBehind(playerConfig.spawn.facing, playerConfig.spawnCameraOffset);
    this.cameraRig.setShakeStrength(gameConfig.feel.shakeStrength);

    this.frontier = new Frontier({
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      dust: this.dust,
      rings: this.rings,
      addColliders: (list) => {
        this.staticColliders.push(...list);
        this.colliders.push(...list);
        this.cameraColliders.push(...list);
      },
      setBounds: (radius) => this.setWorldBounds(radius),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
      celebrate: (model) => this.celebrate(model),
    });

    this.container = container;
    this.creatures = new CreatureSystem({
      scene: this.scene,
      state: this.state,
      hud: this.hud,
      dust: this.dust,
      rings: this.rings,
      camera: this.renderer.camera,
      labelParent: container,
      player: this.player,
      staticColliders: this.staticColliders,
      columns: this.columns,
      playerColliders: this.colliders,
      giveItems: (itemId, quantity) => this.giveItems(itemId, quantity),
      spendItems: (itemId, quantity) => {
        if (this.state.inventory.count(itemId) < quantity) return false;
        this.state.inventory.remove(itemId, quantity);
        this.hud.setInventory(this.state.inventory.getSlots());
        return true;
      },
      celebrate: (model) => this.celebrate(model),
      passOpen: () => this.frontier.open,
      firstSightingReady: () => this.state.hasFlag(flags.campFound),
      isNight: () => sampleDay(this.clock.time).phase === 'night',
    });
    this.interactables.push(...this.creatures.interactables());

    this.expedition = new Expedition({
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      dust: this.dust,
      rings: this.rings,
      staticColliders: this.staticColliders,
      columns: this.columns,
      addSolid: (capsules, columns) => {
        this.staticColliders.push(...capsules);
        this.colliders.push(...capsules);
        this.cameraColliders.push(...capsules);
        this.columns.push(...columns);
        this.creatures.addObstacles(capsules);
      },
      addMoving: (c) => this.colliders.push(c),
      giveItems: (itemId, quantity) => this.giveItems(itemId, quantity),
      spendItems: (itemId, quantity) => {
        if (this.state.inventory.count(itemId) < quantity) return false;
        this.state.inventory.remove(itemId, quantity);
        this.hud.setInventory(this.state.inventory.getSlots());
        return true;
      },
      celebrate: (model) => this.celebrate(model),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
    });
    this.interactables.push(...this.expedition.interactables());

    this.luna3 = new Luna3Search({
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      dust: this.dust,
      rings: this.rings,
      staticColliders: this.staticColliders,
      columns: this.columns,
      addSolid: (capsules, columns) => {
        this.staticColliders.push(...capsules);
        this.colliders.push(...capsules);
        this.cameraColliders.push(...capsules);
        this.columns.push(...columns);
        this.creatures.addObstacles(capsules);
      },
      addMoving: (c) => this.colliders.push(c),
      giveItems: (itemId, quantity) => this.giveItems(itemId, quantity),
      spendItems: (itemId, quantity) => {
        if (this.state.inventory.count(itemId) < quantity) return false;
        this.state.inventory.remove(itemId, quantity);
        this.hud.setInventory(this.state.inventory.getSlots());
        return true;
      },
      celebrate: (model) => this.celebrate(model),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
    });
    this.interactables.push(...this.luna3.interactables());

    this.loop = new GameLoop({ fixedUpdate: this.fixedUpdate, render: this.render }, gameConfig.loop);
    const loaded = this.loadSave();
    if (!loaded) this.startIntro(container);
    this.lastProgressSignature = this.progressSignature();
    // Leaving the tab / closing the window: write the latest state.
    window.addEventListener('pagehide', this.saveNow);
    document.addEventListener('visibilitychange', this.onVisibility);

    if (import.meta.env.DEV) {
      // Debug handle for manual tuning in the browser console.
      (window as unknown as { __lunar?: unknown }).__lunar = { player: this.player, camera: this.cameraRig, colliders, state: this.state, nodes: resourceNodes, dust: this.dust, props: this.props, pulsador: this.pulsador, site: this.site, mesa, cargo, game: this, anticipation: this.anticipation, rescue: this.rescue };
    }
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    window.removeEventListener('pagehide', this.saveNow);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.loop.stop();
    this.input.dispose();
    this.hud.dispose();
    this.nodeView.dispose();
    this.buildSites.dispose();
    disposeObject3D(this.scene);
    disposeGlowTexture();
    disposePaintedTextures();
    disposeToon();
    this.renderer.dispose();
  }

  // ------------------------------------------------------------ save / load (M8)

  private readonly saves = new SaveManager(browserStorage());
  private saveTimer = 0;
  private lastProgressSignature = '';
  private savingDisabled = false;
  private saveFailedShown = false;

  /** Returns true if a save was loaded. */
  private loadSave(): boolean {
    // Developer shortcut: ?capitulo=oficina|planicies|chawla (never saved).
    const chapter = new URLSearchParams(window.location.search).get('capitulo');
    if (isChapter(chapter)) {
      this.savingDisabled = true;
      // Keep the crew name from the real save, if there is one (read only).
      const real = this.saves.load();
      this.restore(chapterSave(chapter, real.status === 'loaded' ? (real.data.playerName ?? '') : ''));
      this.updateProgress();
      this.lastProgressSignature = this.progressSignature();
      // "Novo jogo" here restarts the chapter; it must never wipe the real save.
      this.hud.setContinueMode(t(currentObjective(this.state).titleKey), () => window.location.reload());
      this.hud.setStartNotice(t('chapterNotice'));
      return true;
    }
    const result = this.saves.load();
    if (result.status === 'rejected') {
      this.hud.setStartNotice(t(result.reason === 'newer-version' ? 'saveNewer' : 'saveRejected'));
      return false;
    }
    if (result.status !== 'loaded') return false;
    this.restore(result.data);
    this.updateProgress();
    this.lastProgressSignature = this.progressSignature();
    this.hud.setContinueMode(t(currentObjective(this.state).titleKey), () => this.newGame());
    return true;
  }

  /**
   * New game: wake up by the LUNA-3 wreck. The opening plays unless the URL
   * has ?skipintro (handy while developing).
   */
  private startIntro(container: HTMLElement): void {
    const c = worldData.crashSite;
    this.player.teleport(c.wakeX, c.wakeZ);
    this.player.facing = Math.atan2(EARTH_DIRECTION.x, EARTH_DIRECTION.z);
    if (new URLSearchParams(window.location.search).has('skipintro')) {
      this.endIntro(false, false);
      return;
    }
    this.hud.setIntro(true);
    // Crew registry first: the opening already calls the player by name.
    this.naming = new NameCard(container, this.state.playerName, (name) => {
      this.naming = null;
      this.state.playerName = name;
      setPlayerName(name);
      this.playIntro(container);
    });
  }

  private naming: NameCard | null = null;

  private playIntro(container: HTMLElement): void {
    const c = worldData.crashSite;
    const p = this.player.position;
    this.intro = new Intro(container, this.renderer.camera, this.renderer.canvas, { x: p.x, y: p.y, z: p.z }, { x: c.x, y: terrainHeight(c.x, c.z), z: c.z });
  }

  /**
   * Control handed over: face the base; the camera glides from the last shot
   * of the opening to its usual place while the HUD fades in (no hard cut).
   */
  private endIntro(completed = false, blend = true): void {
    const p = this.player.position;
    const b = worldData.base;
    this.player.facing = Math.atan2(b.x - p.x, b.z - p.z);
    this.cameraRig.placeBehind(this.player.facing);
    this.playerModel.clearWakePose();
    this.hud.setIntro(false);
    const cam = this.renderer.camera;
    this.introExit = blend ? { from: cam.position.clone(), fromQ: cam.quaternion.clone(), t: 0, duration: completed ? 2.4 : 1.2 } : null;
    this.intro = null;
  }

  private introExit: { from: Vector3; fromQ: Quaternion; t: number; duration: number } | null = null;

  private blendCameraFromIntro(realDelta: number): void {
    const x = this.introExit;
    if (!x) return;
    x.t += realDelta;
    const k = Math.min(1, x.t / x.duration);
    const e = k * k * (3 - 2 * k);
    const cam = this.renderer.camera;
    cam.position.lerpVectors(x.from, cam.position.clone(), e);
    // Arc around the astronaut instead of passing through the helmet.
    const head = this.playerModel.root.position;
    const dx = cam.position.x - head.x;
    const dy = cam.position.y - (head.y + 1.5);
    const dz = cam.position.z - head.z;
    const d = Math.hypot(dx, dy, dz);
    const minD = 2.4;
    if (d < minD && d > 0.001) cam.position.set(head.x + (dx / d) * minD, head.y + 1.5 + (dy / d) * minD, head.z + (dz / d) * minD);
    cam.quaternion.copy(x.fromQ).slerp(cam.quaternion.clone(), e);
    if (k >= 1) this.introExit = null;
  }

  /** Rebuilds the world from a fresh GameState + save (no cards, no toasts). */
  private restore(data: SaveData): void {
    const state = this.state;
    applySave(state, data);
    setPlayerName(state.playerName);
    this.clock = restoreClock(data.clock);
    this.pendingCreatures = data.creatures;
    this.pendingExpedition = data.expedition;
    const w = data.world;

    for (const node of this.nodes.values()) if (state.isDepleted(node)) this.nodeView.hide(node.id);
    this.hud.setInventory(state.inventory.getSlots());

    let workshop: { pad: NonNullable<ReturnType<typeof findPad>>; rotation: 0 | 1 | 2 | 3 } | null = null;
    for (const placed of state.colony.all()) {
      const pad = findPad(placed.padId);
      if (!pad) continue;
      this.buildSites.place(placed, false);
      const def = buildingDefinitions[placed.definitionId];
      const cols = worldColliders(def, pad, placed.rotation, placed.id);
      this.staticColliders.push(...cols);
      this.colliders.push(...cols);
      this.cameraColliders.push(...cols);
      this.creatures?.addObstacles(cols);
      if (placed.definitionId === 'building-workshop') workshop = { pad, rotation: placed.rotation };
    }

    if (state.hasFlag(flags.cargoOpened)) this.site.openDoor(true);
    if (state.hasFlag(flags.hasPulsador)) {
      this.site.takePulsador();
      this.playerModel.setPulsadorVisible(true);
      this.hud.addControl('controlsPulsador');
    }
    if (state.hasFlag(flags.heardLog)) {
      this.site.setLogHeard();
      this.addPodBeaconCollider();
    }
    this.pulsador.maxCharges = Math.min(3, Math.max(2, Math.round(w.pulsador.maxCharges)));
    this.pulsador.charges = Math.min(this.pulsador.maxCharges, Math.max(0, Math.round(w.pulsador.charges)));

    for (const p of w.props) if (p && typeof p.id === 'string') this.props.restore(p.id, p.x, p.y, p.z);

    this.frontier.restore();
    // Player body: back where they were (inside the world bounds), camera behind.
    const bounds = this.frontier.open ? worldData.outerBoundsRadius : worldData.boundsRadius;
    const r = Math.hypot(w.player.x, w.player.z);
    const k = r > bounds - 1 ? (bounds - 1) / r : 1;
    this.player.teleport(w.player.x * k, w.player.z * k);
    this.player.facing = w.player.facing;
    this.cameraRig.placeBehind(w.player.facing);

    this.rescue.restore(w.survivor, workshop);
    this.anticipation.restore(this.player.position.x, this.player.position.z);
    this.creatures.restore(this.pendingCreatures);
    this.expedition.restore(this.pendingExpedition);
    this.luna3.restore(this.pendingExpedition);
  }

  private worldSnapshot(): WorldSnapshot {
    const p = this.player.position;
    const s = this.rescue.survivor;
    return {
      player: { x: p.x, y: p.y, z: p.z, facing: this.player.facing },
      pulsador: { charges: this.pulsador.charges, maxCharges: this.pulsador.maxCharges },
      survivor: s.mode === 'trapped' ? null : { mode: s.mode, x: s.position.x, z: s.position.z },
      props: this.props.props.map((pr) => ({ id: pr.id, x: pr.position.x, y: pr.position.y, z: pr.position.z })),
    };
  }

  /** Changes when something worth keeping happened (not just walking around). */
  private progressSignature(): string {
    const s = this.state;
    const inv = s.inventory.getSlots().map((x) => (x ? `${x.itemId}:${x.quantity}` : '-')).join(',');
    return `${[...s.flagSnapshot()].length}|${inv}|${s.colony.all().length}|${s.nodeEntries().join(';')}|${s.journalSeen.size}|${this.pulsador.maxCharges}|${this.clock.nights}`;
  }

  private readonly saveNow = (): void => {
    if (this.savingDisabled) return;
    const ok = this.saves.save(createSave(this.state, this.worldSnapshot(), new Date(), { time: this.clock.time, nights: this.clock.nights }, this.creatures.snapshot(), { ...this.expedition.snapshot(), ...this.luna3.snapshot() }));
    if (!ok && !this.saveFailedShown) {
      this.saveFailedShown = true;
      this.hud.showToast(t('saveFailed'), 'warning');
    }
  };

  private readonly onVisibility = (): void => {
    if (document.visibilityState === 'hidden') this.saveNow();
  };

  /**
   * Autosave: right after progress (with a small "Saved" tag), and quietly
   * every 20 s so the position is kept too.
   */
  private updateAutosave(realDelta: number): void {
    this.saveTimer += realDelta;
    if (this.saveTimer < 1) return;
    const signature = this.progressSignature();
    const progressed = signature !== this.lastProgressSignature;
    if (!progressed && this.saveTimer < 20) return;
    this.saveTimer = 0;
    this.lastProgressSignature = signature;
    this.saveNow();
    if (progressed && !this.saveFailedShown) this.hud.flashSaved();
  }

  /** "Novo jogo": erase the save and start over from a clean page. */
  private newGame(): void {
    this.savingDisabled = true;
    this.saves.clear();
    window.location.reload();
  }

  private readonly fixedUpdate = (step: number): void => {
    const input = this.input;
    const forward = (input.isDown('forward') ? 1 : 0) - (input.isDown('back') ? 1 : 0);
    const strafe = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);

    // Camera-relative movement on the horizontal plane.
    const fx = this.cameraRig.forwardX;
    const fz = this.cameraRig.forwardZ;
    let mx = fx * forward - fz * strafe;
    let mz = fz * forward + fx * strafe;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    // Reading the journal or watching the opening: stand still.
    const locked = this.intro !== null || this.naming !== null || this.sleepTimer > 0;
    if (!locked) this.tickClock(step);
    if (locked) {
      for (const action of ['jump', 'tool', 'interact', 'scan', 'journal', 'inventory'] as const) input.consumePress(action);
    }
    if (this.anticipation.journalOpen || locked) {
      mx = 0;
      mz = 0;
    }
    const intent = this.intent;
    intent.moveX = mx;
    intent.moveZ = mz;
    intent.run = input.isDown('run');
    intent.slide = input.isDown('slide');
    intent.jumpPressed = input.consumePress('jump') && !this.anticipation.journalOpen && !locked;
    intent.jumpHeld = input.isDown('jump');
    // Space in the air (past coyote time) with the Pulsador = pulse-jump.
    if (intent.jumpPressed && this.hasPulsador && this.canPulseJumpNow() && this.pulsador.tryPulseJump()) {
      intent.jumpPressed = false;
      this.pulseJump(mx, mz);
    }
    const toolPressed = input.consumePress('tool');
    if (toolPressed && this.hasPulsador && !this.buildMode && this.pulsador.tryPush()) this.push();

    const wasGrounded = this.player.grounded;
    const before = this.player.position;
    const bx = before.x;
    const bz = before.z;
    const bvx = this.player.velocity.x;
    const bvz = this.player.velocity.z;
    this.player.fixedUpdate(step, intent);
    this.props.nudgeFrom(this.player.position.x, this.player.position.z, bvx, bvz, playerConfig.radius);
    this.props.fixedUpdate(step);
    this.rescue.fixedUpdate(step, this.player.position.x, this.player.position.z);
    this.creatures.fixedUpdate(step, intent.run, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.expedition.fixedUpdate(step, this.player.position.x, this.player.position.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.luna3.fixedUpdate(step, this.player.position.x, this.player.position.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.pulsador.update(step, this.player.grounded);
    this.emitMovementFeedback(wasGrounded, Math.hypot(this.player.position.x - bx, this.player.position.z - bz), intent.run);
  };

  // ------------------------------------------------------------ Pulsador

  private get hasPulsador(): boolean {
    return this.state.hasFlag(flags.hasPulsador);
  }

  /**
   * A press just before landing should stay a buffered ground jump, not burn
   * a charge: only pulse when rising or clearly off the ground.
   */
  private canPulseJumpNow(): boolean {
    const p = this.player.position;
    if (this.player.canGroundJump) return false;
    return this.player.velocity.y > 0 || p.y - terrainHeight(p.x, p.z) > 0.7;
  }

  private pulseJump(moveX: number, moveZ: number): void {
    const c = pulsadorConfig;
    this.player.pulseJump(c.pulseJumpSpeed, c.keepUpward, moveX * c.pulseJumpHorizontal, moveZ * c.pulseJumpHorizontal, c.maxHorizontalAfterPulse);
    const p = this.player.position;
    // One pressure ring under the boots.
    this.rings.spawn(p.x, p.y + 0.05, p.z, 0, 1, 0, 2.0, 0.4, { travel: -2, opacity: 0.8 });
    this.dust.burst(p.x, p.y, p.z, 14, 1.6, 0.1);
    this.dust.jet(p.x, p.y, p.z, 12, 4, 0, -1, 0, 1.2);
    this.cameraRig.punchFov(3);
    this.cameraRig.addTrauma(0.16);
    this.playerModel.playPulse();
  }

  /** Pressure cone along the camera's horizontal aim. */
  private push(): void {
    const c = pulsadorConfig;
    const ax = this.cameraRig.forwardX;
    const az = this.cameraRig.forwardZ;
    const p = this.player.position;
    this.player.facing = Math.atan2(ax, az);
    const origin = { x: p.x, y: p.y + 1.1, z: p.z };
    const hits = this.props.push(origin, ax, az, c.pushRange, c.pushConeCos, c.pushStrength, c.pushLift);
    if (!this.player.grounded) this.player.addVelocity(-ax * c.airRecoil, 0.25, -az * c.airRecoil);

    // Muzzle: right forearm, a bit ahead of the chest.
    const mx = origin.x - az * 0.35 + ax * 0.7;
    const mz = origin.z + ax * 0.35 + az * 0.7;
    const my = origin.y + 0.05;
    // A telescoping pressure wave: big fast ring first, then smaller, slower
    // ones chasing it (each layer a beat later), alternating cream/mustard.
    const layers = [
      { size: 2.4, delay: 0, travel: 11, life: 0.42, color: palette.cream, opacity: 0.85 },
      { size: 1.8, delay: 0.045, travel: 8.5, life: 0.4, color: palette.mustard, opacity: 0.8 },
      { size: 1.25, delay: 0.09, travel: 6, life: 0.36, color: palette.cream, opacity: 0.75 },
      { size: 0.8, delay: 0.135, travel: 3.8, life: 0.32, color: palette.mustard, opacity: 0.7 },
    ];
    for (const l of layers) this.rings.spawn(mx, my, mz, ax, 0, az, l.size, l.life, { delay: l.delay, travel: l.travel, color: l.color, opacity: l.opacity });
    this.muzzleFlash.position.set(mx, my, mz);
    this.muzzleFlash.material.opacity = 1;
    this.muzzleFlash.scale.setScalar(1.6);
    // Grains blasted forward + a skid of dust on the ground in front.
    this.dust.jet(mx, my, mz, 22, 7, ax, 0.08, az, 0.55);
    const gx = p.x + ax * 1.6;
    const gz = p.z + az * 1.6;
    this.dust.burst(gx, terrainHeight(gx, gz), gz, 14, 1.6, 0.35);
    for (const hit of hits) {
      this.dust.burst(hit.prop.position.x, hit.prop.position.y - hit.prop.radius, hit.prop.position.z, 10, 1.4, 0.5);
      this.rings.spawn(hit.prop.position.x, hit.prop.position.y, hit.prop.position.z, ax, 0, az, hit.prop.radius * 2.6, 0.3, { color: palette.mustard });
      this.rescue.onPushHit(hit.prop, ax, az);
    }
    const hitSlide = this.frontier.onPush(origin, ax, az, c.pushRange, c.pushConeCos, this.state.hasFlag(flags.pulsadorUpgraded), this.elapsed);
    const hitCreatures = this.creatures.onPush(origin, ax, az, c.pushRange, c.pushConeCos);
    // Impact frames: a tiny freeze when something is hit sells the weight.
    if (hits.length > 0 || hitSlide || hitCreatures > 0) this.hitStopTimer = 0.075;
    this.cameraRig.punchFov(hits.length > 0 ? 6 : 4);
    this.cameraRig.addTrauma(0.14 + Math.min(0.22, hits.length * 0.08));
    this.playerModel.playPush();
  }

  /**
   * Turns simulation events into visual feedback (game-feel tiers):
   * footsteps = small, take-off = small, landing = medium (only hard landings shake).
   */
  private emitMovementFeedback(wasGrounded: boolean, moved: number, running: boolean): void {
    const p = this.player.position;
    if (this.player.landingSpeed > 0.5) {
      const impact = this.player.landingSpeed;
      this.dust.crown(p.x, p.y, p.z, impact);
      this.stampFootPair();
      if (impact > 2.5) this.cameraRig.addTrauma(Math.min(0.5, (impact - 2.5) * 0.18 + 0.2));
    }
    if (wasGrounded && !this.player.grounded && this.player.velocity.y > 0) {
      this.dust.burst(p.x, p.y, p.z, 10, 1.2, 0.6);
      this.stampFootPair();
    }
    if (this.player.grounded && moved > 0 && !this.player.sliding) {
      this.strideDistance += moved;
      const stride = running ? 1.05 : 0.8;
      if (this.strideDistance >= stride) {
        this.strideDistance -= stride;
        this.stampFoot(this.leftFoot);
        // Kick from the boot that just pushed off, backwards against the motion.
        const v = this.player.velocity;
        const f = this.player.facing;
        const side = this.leftFoot ? -0.13 : 0.13;
        this.dust.kick(p.x + Math.cos(f) * side, p.y, p.z - Math.sin(f) * side, v.x, v.z, Math.hypot(v.x, v.z));
        this.leftFoot = !this.leftFoot;
      }
    }
  }

  private stampFoot(left: boolean): void {
    const p = this.player.position;
    const f = this.player.facing;
    const side = left ? -0.13 : 0.13;
    this.footprints.stamp(p.x + Math.cos(f) * side, p.z - Math.sin(f) * side, f);
  }

  private stampFootPair(): void {
    this.stampFoot(true);
    this.stampFoot(false);
  }

  private readonly render = (alpha: number, frameDelta: number, realDelta: number): void => {
    this.elapsed += frameDelta;
    this.updateSlowMo(realDelta);
    this.updateAutosave(realDelta);
    this.updateInteraction();
    const pp = this.player.position;
    this.anticipation.update(frameDelta, this.elapsed, performance.now(), pp.x, pp.z, this.player.facing, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.updateSlideFeedback(frameDelta);
    const cam = this.renderer.camera.position;
    this.site.update(frameDelta, this.elapsed, cam.x, cam.z);
    this.propsView.update(frameDelta);
    this.rings.update(frameDelta);
    const flash = this.muzzleFlash.material;
    if (flash.opacity > 0) {
      flash.opacity = Math.max(0, flash.opacity - realDelta * 9);
      this.muzzleFlash.scale.setScalar(0.6 + flash.opacity);
    }
    this.updateToolDisplay();
    if (this.bayMessagePending && this.site.doorProgress >= 1) {
      this.bayMessagePending = false;
      this.hud.showTransmission(t('bayHeader'), t('bayBody'));
    }
    this.base.update(this.elapsed, frameDelta);
    this.rescue.update(alpha, frameDelta, this.elapsed);
    if (this.base.isPowered && !this.panelColliderUpright) this.standUpPanelCollider();
    this.updateObjectiveDirection();
    this.wreck.update(this.elapsed);
    this.nodeView.update(frameDelta, this.elapsed);
    this.buildSites.update(frameDelta, this.elapsed);
    this.updateProgress();
    this.dust.update(frameDelta);
    this.dust.setViewportHeight(this.renderer.canvas.height);
    this.playerModel.update(this.player, alpha, frameDelta);
    const p = this.playerModel.root.position;
    this.crashSite.update(frameDelta);
    this.earth.update(this.elapsed, frameDelta);
    this.frontier.update(frameDelta, this.elapsed);
    this.expedition.update(alpha, frameDelta, this.elapsed);
    this.luna3.update(alpha, frameDelta, this.elapsed);
    this.creatures.render(alpha, frameDelta, this.elapsed, this.container.clientWidth, this.container.clientHeight);
    if (this.sleepTimer > 0) this.sleepTimer = Math.max(0, this.sleepTimer - realDelta);
    const day = sampleDay(this.clock.time);
    this.lighting.setDay(day);
    updateSky(this.sky, this.elapsed, this.lighting.sunDirection, day.daylight);
    this.renderer.setClearColor(this.skyColor.copy(this.nightSkyColor).lerp(this.daySkyColor, day.daylight));
    this.base.setNight(1 - day.daylight);
    this.hud.setClock(
      day.phase === 'night'
        ? t('clockNight', { night: Math.max(1, this.clock.nights), min: minutesLeft(day.untilDawn) })
        : t('clockDay', { day: this.clock.nights + 1, min: minutesLeft(day.untilNight) }),
      day.phase === 'night',
      day.phase !== 'night' && day.untilNight <= 60,
    );

    this.input.consumeLook(this.look);
    if (this.intro) {
      // The opening drives the camera; the astronaut lies on the regolith, then gets up.
      const frame = this.intro.update(realDelta, this.player.facing);
      this.playerModel.applyWakePose(frame.getUp, this.elapsed);
      this.input.consumeZoom();
      if (!this.intro.active) this.endIntro(this.intro.completed);
    } else {
      this.cameraRig.update(frameDelta, this.look.x, this.look.y, this.input.consumeZoom(), p);
      this.blendCameraFromIntro(realDelta);
    }
    this.lighting.follow(p.x, p.y, p.z);
    this.sky.position.copy(this.renderer.camera.position);

    const speed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const run = Math.max(0, Math.min(1, (speed - playerConfig.walkSpeed) / (playerConfig.runSpeed - playerConfig.walkSpeed)));
    const slideKick = this.player.sliding ? Math.min(1, speed / playerConfig.slideMaxSpeed) * gameConfig.feel.runFovKick * 1.5 : 0;
    this.cameraRig.setFovKick(Math.max(slideKick, this.player.grounded ? run * gameConfig.feel.runFovKick : gameConfig.feel.runFovKick * 0.5 * run));

    this.renderer.render(this.elapsed);
  };

  /** Per-frame gameplay for discrete actions: focus, interact, inventory toggle. */
  private updateInteraction(): void {
    if (this.input.consumePress('inventory')) this.hud.setInventoryOpen(!this.hud.inventoryOpen);
    if (this.buildMode) {
      this.updateBuildMode();
      return;
    }
    this.input.consumePress('rotate');
    if (this.anticipation.journalOpen) {
      this.hud.setInteractPrompt(null);
      this.input.consumePress('interact');
      return;
    }

    const p = this.player.position;
    const v = this.viewer;
    v.x = p.x;
    v.y = p.y;
    v.z = p.z;
    v.viewX = this.cameraRig.forwardX;
    v.viewZ = this.cameraRig.forwardZ;
    const focus = findFocus(this.interactables, this.isNodeAvailable, v);

    // Only collectibles have a ground ring; pads show their own prompt.
    this.nodeView.setFocused(focus && this.nodes.has(focus.id) ? focus.id : null);
    this.hud.setInteractPrompt(focus ? this.promptFor(focus.id, focus.promptKey) : null);

    const pressed = this.input.consumePress('interact');
    if (!pressed || !focus) return;
    const node = this.nodes.get(focus.id);
    if (node) this.collect(node);
    else if (findPad(focus.id)) this.enterBuildMode(focus.id);
    else if (focus.id === poi.habitatBed) this.sleep();
    else if (focus.id === CAPTURE_ID) this.creatures.capture();
    else if (!this.rescue.use(focus.id) && !this.expedition.use(focus.id) && !this.luna3.use(focus.id) && !this.anticipation.examine(focus.id)) this.useStoryPoint(focus.id);
  }

  /** Walkable radius for everything that walks or rolls (grows when the pass opens). */
  private setWorldBounds(radius: number): void {
    this.player.setBoundsRadius(radius);
    this.props.boundsRadius = radius;
    this.rescue.setBounds(radius);
  }

  private podBeaconSolid = false;

  /** The red beacon mast by the escape pod is solid once it has been raised. */
  private addPodBeaconCollider(): void {
    if (this.podBeaconSolid) return;
    this.podBeaconSolid = true;
    const b = worldData.arca7.podBeacon;
    const y = terrainHeight(b.x, b.z);
    const mast = capsuleCollider('pod-beacon-mast', { x: b.x, y: y + 0.2, z: b.z }, { x: b.x, y: y + 4.2, z: b.z }, 0.3);
    // Same object in every list: props, player and camera.
    this.staticColliders.push(mast);
    this.colliders.push(mast);
    this.cameraColliders.push(mast);
    this.creatures.addObstacles([mast]);
  }

  // ------------------------------------------------------------ day and night (M10)

  private tickClock(step: number): void {
    for (const event of advanceClock(this.clock, step)) this.onClockEvent(event);
  }

  private onClockEvent(event: ClockEvent): void {
    if (event === 'warning') {
      if (this.state.hasFlag(flags.rescued)) this.hud.showTransmission(`${t('sallyName')} · ${t('sallyRole')}`, t('sallySunset'));
      else this.hud.showToast(t('toastSunset'), 'warning');
    } else if (event === 'nightfall') {
      this.hud.showToast(t('toastNightfall', { night: this.clock.nights }), 'warning');
    } else {
      this.hud.showToast(t('toastDawn', { day: this.clock.nights + 1 }));
    }
  }

  /** Habitat at dusk or night: black out, wake up at dawn (allowed every night). */
  private sleep(): void {
    if (!canSleep(this.clock) || this.sleepTimer > 0) return;
    const night = this.clock.time >= dayCycleConfig.day ? this.clock.nights : this.clock.nights + 1;
    this.sleepTimer = this.hud.sleep(() => {
      sleepToDawn(this.clock);
      this.saveNow();
    }, t('sleepLine', { night })) / 1000;
    window.setTimeout(() => this.hud.showToast(t('toastSlept', { day: this.clock.nights + 1 })), 2700);
  }

  private promptFor(id: string, fallback: StringKey): StringKey {
    const rescuePrompt = this.rescue.promptFor(id);
    if (rescuePrompt) return rescuePrompt;
    if (id === poi.cargoDoor) return this.state.hasFlag(flags.signalReceived) ? 'promptOpenBay' : 'promptSealedBay';
    return fallback;
  }

  // ------------------------------------------------------------ ARCA-7 story points

  private useStoryPoint(id: string): void {
    const state = this.state;
    if (id === poi.cargoDoor) {
      if (!state.hasFlag(flags.signalReceived)) {
        // Before the signal: knock, nothing. Plants the question.
        this.hud.showToast(t('toastBaySealed'), 'warning');
        this.cameraRig.addTrauma(0.08);
        return;
      }
      if (!state.setFlag(flags.cargoOpened)) return;
      this.site.openDoor();
      this.bayMessagePending = true;
      const c = cargoLayout();
      this.dust.burst(c.doorX, terrainHeight(c.doorX, c.doorZ), c.doorZ, 30, 1.8, 0.4);
      this.cameraRig.addTrauma(0.28);
    } else if (id === poi.pulsador) {
      if (!state.setFlag(flags.hasPulsador)) return;
      this.site.takePulsador();
      this.playerModel.setPulsadorVisible(true);
      this.pulsador.charges = pulsadorConfig.maxCharges;
      this.hud.addControl('controlsPulsador');
      this.celebrate({
        stamp: t('discoveredStamp'),
        name: t('pulsadorName'),
        description: t('pulsadorDescription'),
        hints: [t('pulsadorHintJump'), t('pulsadorHintPush'), t('discoveryJournalHint')],
      });
    } else if (id === poi.recorder) {
      if (!state.setFlag(flags.heardLog)) return;
      this.site.setLogHeard();
      this.addPodBeaconCollider();
      this.hud.showTransmission(t('logHeader'), t('logBody'));
      this.cameraRig.addTrauma(0.1);
    }
  }

  /** The repaired panel stands up: swap its colliders in every shared list. */
  private standUpPanelCollider(): void {
    this.panelColliderUpright = true;
    const broken = baseLayout.solarPanels.find((p) => p.broken);
    if (!broken) return;
    const prefix = `base-${broken.id}-`;
    const upright = solarPanelColliders(broken.id, false);
    for (const list of [this.staticColliders, this.colliders, this.cameraColliders]) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i]!.id.startsWith(prefix)) list.splice(i, 1);
      list.push(...upright);
    }
  }

  /** Discovery ceremony (GAME_DESIGN §2): slow-motion beat, ring, stamped card. */
  private celebrate(model: DiscoveryModel): void {
    this.hud.showDiscovery(model);
    this.slowMoTimer = 1.1;
    this.loop.timeScale = 0.3;
    const p = this.player.position;
    this.rings.spawn(p.x, p.y + 0.9, p.z, 0, 1, 0, 2.2);
    this.cameraRig.addTrauma(0.2);
  }

  private giveItems(itemId: ItemId, quantity: number): number {
    const given = this.state.inventory.add(itemId, quantity);
    if (given > 0) this.hud.setInventory(this.state.inventory.getSlots(), itemId);
    return given;
  }

  /** Sliding: a dust wake behind the boots and a wider FOV while fast. */
  private updateSlideFeedback(dt: number): void {
    if (!this.player.sliding) return;
    this.slideDustTimer -= dt;
    if (this.slideDustTimer > 0) return;
    this.slideDustTimer = 0.05;
    const p = this.player.position;
    const v = this.player.velocity;
    const speed = Math.hypot(v.x, v.z);
    this.dust.burst(p.x - (v.x / (speed || 1)) * 0.4, p.y, p.z - (v.z / (speed || 1)) * 0.4, 3, 0.6 + speed * 0.08, 0.35);
  }

  /** Short slow-motion beat (wall-clock timed), easing back to normal speed. */
  private updateSlowMo(realDelta: number): void {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - realDelta);
      this.loop.timeScale = this.hitStopTimer > 0 ? 0.06 : this.slowMoTimer > 0 ? this.loop.timeScale : 1;
      if (this.hitStopTimer > 0) return;
    }
    if (this.slowMoTimer <= 0) return;
    this.slowMoTimer = Math.max(0, this.slowMoTimer - realDelta);
    const t = this.slowMoTimer;
    this.loop.timeScale = t > 0.5 ? 0.3 : 0.3 + (1 - t / 0.5) * 0.7;
  }

  /** Charge pips on the HUD and the bulbs on the arm, updated on change. */
  private updateToolDisplay(): void {
    const charges = this.hasPulsador ? this.pulsador.charges : -1;
    const max = this.pulsador.maxCharges;
    const key = charges * 10 + max;
    if (key === this.shownCharges) return;
    this.shownCharges = key;
    this.hud.setToolCharges(charges < 0 ? null : charges, max);
    if (charges >= 0) this.playerModel.setPulsadorCharges(charges, max);
  }

  // ------------------------------------------------------------ construction

  private enterBuildMode(padId: string): void {
    const def = pendingBuilding(this.state);
    if (!def) return;
    this.buildDef = def;
    this.buildMode = { padId, rotation: 0, cardKey: '' };
    this.nodeView.setFocused(null);
    this.hud.setInteractPrompt(null);
  }

  private exitBuildMode(): void {
    this.buildMode = null;
    this.buildSites.hideGhost();
    this.hud.setBuildCard(null);
  }

  private updateBuildMode(): void {
    const mode = this.buildMode;
    const pad = mode ? findPad(mode.padId) : undefined;
    if (!mode || !pad) return;
    const p = this.player.position;
    const distance = Math.hypot(p.x - pad.x, p.z - pad.z);
    if (distance > 4.6) {
      this.exitBuildMode();
      return;
    }
    if (this.input.consumePress('rotate')) mode.rotation = ((mode.rotation + 1) % 4) as 0 | 1 | 2 | 3;

    const request = { definitionId: this.buildDef.id, padId: pad.id, rotation: mode.rotation, playerDistance: distance } as const;
    const check = checkBuild(this.state, request);
    this.buildSites.showGhost(pad.id, this.buildDef, mode.rotation, check.ok);
    this.refreshBuildCard(check);

    if (!this.input.consumePress('interact')) return;
    const result = build(this.state, request);
    if ('failed' in result) {
      this.hud.showToast(this.buildStatusText(result.failed), 'warning');
      return;
    }
    // Success: spend, collide, raise, then the radio picks up the ARCA-7.
    const placed = result.placed;
    const def = this.buildDef;
    const towerColliders = worldColliders(def, pad, placed.rotation, placed.id);
    // Same objects in every list: props, player and camera all respect the tower.
    this.staticColliders.push(...towerColliders);
    this.colliders.push(...towerColliders);
    this.cameraColliders.push(...towerColliders);
    this.creatures.addObstacles(towerColliders);
    this.hud.setInventory(this.state.inventory.getSlots());
    this.hud.showToast(t('toastBuilt', { name: t(def.nameKey) }));
    this.exitBuildMode();
    const y = padTopY(pad);
    this.dust.burst(pad.x, y, pad.z, 40, 2.2, 0.5);
    this.cameraRig.addTrauma(0.3);
    this.buildSites.place(placed, true, () => {
      this.dust.burst(pad.x, y, pad.z, 30, 1.6, 0.3);
      this.cameraRig.addTrauma(0.35);
      if (def.id === 'building-relay-tower' && this.state.setFlag(flags.signalReceived)) this.hud.showTransmission(t('transmissionHeader'), t('transmissionBody'));
      if (def.id === 'building-workshop') this.rescue.onWorkshopBuilt(pad, placed.rotation);
    });
  }

  /** Rebuilds the blueprint card only when something on it changed. */
  private refreshBuildCard(check: BuildCheck): void {
    const mode = this.buildMode;
    if (!mode) return;
    const costs = this.buildDef.cost.map((c) => ({
      name: t(itemDefinitions[c.itemId].nameKey),
      color: itemDefinitions[c.itemId].iconColor,
      have: this.state.inventory.count(c.itemId),
      need: c.quantity,
    }));
    const statusText = this.buildStatusText(check);
    const key = `${statusText}|${costs.map((c) => c.have).join(',')}`;
    if (key === mode.cardKey) return;
    mode.cardKey = key;
    const model: BuildCardModel = {
      title: t(this.buildDef.nameKey),
      functionText: t(this.buildDef.functionKey),
      costs,
      statusText,
      ready: check.ok,
    };
    this.hud.setBuildCard(model);
  }

  private buildStatusText(check: BuildCheck): string {
    if (check.ok) return t('buildReady');
    switch (check.reason) {
      case 'missing-resources':
        return t('buildMissing');
      case 'player-in-the-way':
        return t('buildPlayerInTheWay');
      case 'pad-occupied':
        return t('buildPadOccupied');
      case 'locked':
        return t('buildLocked');
    }
  }

  // ------------------------------------------------------------ progress

  /** Story flags from position + the current objective note (DOM only on change). */
  private updateProgress(): void {
    const p = this.player.position;
    const b = worldData.base;
    if (Math.hypot(p.x - b.x, p.z - b.z) < 12 && this.state.setFlag(flags.reachedBase)) {
      // The abandoned base's radio is still looping: it points at ARCA-7.
      this.hud.showTransmission(t('baseRadioHeader'), t('baseRadioBody'));
    }
    const w = worldData.wreck;
    if (Math.hypot(p.x - w.x, p.z - w.z) < 16 && this.state.setFlag(flags.reachedWreck)) {
      this.celebrate({ stamp: t('discoveredStamp'), name: t('arca7Name'), description: t('arca7Description'), hints: [t('discoveryJournalHint')] });
    }
    const objective = currentObjective(this.state);
    this.objective = objective;
    this.hud.setObjective({
      id: objective.id,
      title: t(objective.titleKey),
      detail: t(objective.detailKey),
      checklist: (objective.checklist ?? []).map((r) => ({ label: t(itemDefinitions[r.itemId].nameKey), have: r.have, need: r.need })),
    });
  }

  /** World point the current objective is about (null = nowhere in particular). */
  objectiveTargetPoint(): { x: number; z: number } | null {
    const o = this.objective;
    if (!o?.target) return null;
    const p = this.player.position;
    switch (o.target) {
      case 'wreck':
        return { x: worldData.wreck.x, z: worldData.wreck.z };
      case 'cargo': {
        const c = cargoLayout();
        return { x: c.doorX, z: c.doorZ };
      }
      case 'mesa': {
        const m = mesaLayout();
        return { x: m.x, z: m.z };
      }
      case 'pod':
        return { x: this.rescue.pod.hatchX, z: this.rescue.pod.hatchZ };
      case 'base':
        return { x: worldData.base.x, z: worldData.base.z };
      case 'survivor':
        return { x: this.rescue.survivor.position.x, z: this.rescue.survivor.position.z };
      case 'pass':
        return this.frontier.passPoint;
      case 'chawla':
        return this.expedition.stationPoint;
      case 'cell':
        return this.expedition.nearestCell(p.x, p.z);
      case 'crew':
        return null;
      case 'survey':
        return this.luna3.nearestSurvey(p.x, p.z);
      case 'oxygen':
        return this.luna3.nearestOxygen(p.x, p.z);
      case 'luna3':
        return this.luna3.modulePoint;
      case 'camp': {
        const camp = worldData.finds.find((f) => f.id === 'find-camp');
        return camp ? { x: camp.x, z: camp.z } : null;
      }
      case 'free-pad': {
        let best: { x: number; z: number } | null = null;
        let bestD = Infinity;
        for (const pad of worldData.buildPads) {
          if (this.state.colony.onPad(pad.id)) continue;
          const d = Math.hypot(pad.x - p.x, pad.z - p.z);
          if (d < bestD) {
            bestD = d;
            best = { x: pad.x, z: pad.z };
          }
        }
        return best;
      }
      case 'resources': {
        // Nearest untouched node of something still missing from the checklist.
        const missing = new Set((o.checklist ?? []).filter((r) => r.have < r.need).map((r) => r.itemId));
        let best: { x: number; z: number } | null = null;
        let bestD = Infinity;
        for (const node of this.nodes.values()) {
          if (this.state.isDepleted(node) || !missing.has(resourceDefinitions[node.kind].itemId)) continue;
          const d = Math.hypot(node.x - p.x, node.z - p.z);
          if (d < bestD) {
            bestD = d;
            best = { x: node.x, z: node.z };
          }
        }
        return best;
      }
    }
  }

  /** Arrow + distance on the objective card, relative to the camera. */
  private updateObjectiveDirection(): void {
    const target = this.objectiveTargetPoint();
    const p = this.player.position;
    if (!target) {
      this.hud.setObjectiveDirection(null, 0);
      return;
    }
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    if (d < 3.5) {
      this.hud.setObjectiveDirection(null, 0);
      return;
    }
    const bearing = Math.atan2(target.x - p.x, target.z - p.z);
    this.hud.setObjectiveDirection(relativeBearing(bearing, this.cameraRig.forwardX, this.cameraRig.forwardZ), d);
  }

  private collect(node: ResourceNode): void {
    const result = collectResource(this.state, node);
    switch (result.status) {
      case 'collected': {
        this.nodeView.playPickup(node.id, result.depleted);
        this.hud.setInventory(this.state.inventory.getSlots(), result.itemId);
        const item = t(itemDefinitions[result.itemId].nameKey);
        this.hud.showToast(t('toastCollected', { amount: result.amount, item }));
        break;
      }
      case 'inventory-full':
        this.hud.showToast(t('toastInventoryFull'), 'warning');
        break;
      case 'already-depleted':
        break;
    }
  }

  private readonly isNodeAvailable = (id: string): boolean => {
    const node = this.nodes.get(id);
    if (node) return !this.state.isDepleted(node);
    const find = this.anticipation.isFindAvailable(id);
    if (find !== undefined) return find;
    const rescue = this.rescue.isAvailable(id);
    if (rescue !== undefined) return rescue;
    const expedition = this.expedition.isAvailable(id);
    if (expedition !== undefined) return expedition;
    const luna3 = this.luna3.isAvailable(id);
    if (luna3 !== undefined) return luna3;
    switch (id) {
      case poi.cargoDoor:
        return !this.state.hasFlag(flags.cargoOpened);
      case poi.pulsador:
        return this.state.hasFlag(flags.cargoOpened) && this.site.doorProgress >= 1 && !this.hasPulsador;
      case poi.recorder:
        return !this.state.hasFlag(flags.heardLog);
      case poi.habitatBed:
        return canSleep(this.clock);
      case CAPTURE_ID:
        return this.creatures.captureAvailable;
    }
    // Build pads are interactable while empty.
    return findPad(id) !== undefined && this.state.colony.onPad(id) === undefined && pendingBuilding(this.state) !== null;
  };
}
