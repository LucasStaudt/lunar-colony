import { type Group, Scene } from 'three';
import { AudioEngine } from '../audio/AudioEngine.ts';
import type { BuildingId } from '../colony/buildingDefinitions.ts';
import type { BuildPad } from '../colony/placement.ts';
import { GameLoop } from '../core/GameLoop.ts';
import { GameState } from '../core/GameState.ts';
import { DustSystem } from '../effects/DustSystem.ts';
import { Footprints } from '../effects/Footprints.ts';
import { ShockRings } from '../effects/ShockRings.ts';
import { InputManager } from '../input/InputManager.ts';
import { findFocus, type Interactable, InteractionRouter, type Viewer } from '../interaction/InteractionSystem.ts';
import type { ItemId } from '../inventory/itemDefinitions.ts';
import { createSave, applySave, type SaveData, type WorldSnapshot } from '../persistence/SaveSchema.ts';
import { playerConfig } from '../player/PlayerConfig.ts';
import { type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { currentObjective, flags } from '../progression/objectives.ts';
import { BrokenEarth, EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { CameraRig } from '../rendering/CameraRig.ts';
import { Lighting } from '../rendering/Lighting.ts';
import { bootPrintTexture, disposePaintedTextures, treadTexture } from '../rendering/paintedTextures.ts';
import { Renderer } from '../rendering/Renderer.ts';
import { createSky } from '../rendering/Sky.ts';
import { disposeToon } from '../rendering/toon.ts';
import { CompanionJobs } from '../creatures/CompanionJobs.ts';
import { CreatureSystem } from '../creatures/CreatureSystem.ts';
import { type DiscoveryModel, HUD } from '../ui/HUD.ts';
import { setPlayerName, t } from '../ui/strings.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { disposeGlowTexture } from '../utils/glowTexture.ts';
import { Arca7Site } from '../world/Arca7Site.ts';
import { cargoColliders, cargoLayout, loosePropDefs, mesaCameraCollider, mesaLayout } from '../world/arca7Layout.ts';
import { ColliderSet } from '../world/ColliderSet.ts';
import { CrashSiteView } from '../world/CrashSiteView.ts';
import { FindsView } from '../world/FindsView.ts';
import { LooseProps } from '../world/LooseProps.ts';
import { LoosePropsView } from '../world/LoosePropsView.ts';
import { podColliders, podLayout } from '../world/podLayout.ts';
import { createRocks, rockColliders } from '../world/rockObstacles.ts';
import { createRocksMesh } from '../world/Rocks.ts';
import { RockPusher } from '../world/RockPusher.ts';
import { StarterBase } from '../world/StarterBase.ts';
import { Storytelling } from '../world/Storytelling.ts';
import { baseColliders, resolveWreckSections, wreckColliders } from '../world/structureLayout.ts';
import { createTerrainMesh } from '../world/Terrain.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { Wreck } from '../world/Wreck.ts';
import { worldData } from '../world/worldData.ts';
import { Anticipation } from './Anticipation.ts';
import { chapterSave, isChapter } from './chapters.ts';
import { Expedition } from './Expedition.ts';
import { Farming } from './Farming.ts';
import { Frontier } from './Frontier.ts';
import { gameConfig } from './gameConfig.ts';
import { Luna3Search } from './Luna3Search.ts';
import { Rescue } from './Rescue.ts';
import type { GameServices } from './services.ts';
import { CanteenSystem } from './systems/CanteenSystem.ts';
import { type GameSettings, graphicsPreset, loadSettings, saveSettings } from '../settings/settings.ts';
import { AutoSave } from './systems/AutoSave.ts';
import { Construction } from './systems/Construction.ts';
import { CraterStory } from './systems/CraterStory.ts';
import { DayNight } from './systems/DayNight.ts';
import { Guidance } from './systems/Guidance.ts';
import { IntroFlow } from './systems/IntroFlow.ts';
import { MeteorShower } from './systems/MeteorShower.ts';
import { MovementFeedback } from './systems/MovementFeedback.ts';
import { ObjectiveTracker } from './systems/ObjectiveTracker.ts';
import { PulsadorActions } from './systems/PulsadorActions.ts';
import { ResourceCollector } from './systems/ResourceCollector.ts';
import { RoverSystem } from './systems/RoverSystem.ts';
import { SuitAirSystem } from './systems/SuitAirSystem.ts';
import { TimeEffects } from './systems/TimeEffects.ts';

/** Actions swallowed while the opening, the name card or the sleep black-out has control. */
const LOCKED_ACTIONS = ['jump', 'tool', 'interact', 'scan', 'journal', 'inventory'] as const;

/**
 * Composition root: builds the world and the systems, wires them together
 * and runs them in order each step and each frame. Holds no gameplay rules
 * itself: each rule lives in its system (see src/app/systems and the story
 * modules next to this file).
 */
export class Game {
  // Engine
  private readonly scene = new Scene();
  private readonly container: HTMLElement;
  private readonly renderer: Renderer;
  private readonly input: InputManager;
  private readonly hud: HUD;
  private readonly loop: GameLoop;
  private readonly time: TimeEffects;
  private readonly audio = new AudioEngine();
  private elapsed = 0;

  // World
  private readonly state = new GameState();
  private readonly colliders: ColliderSet;
  private readonly lighting: Lighting;
  private readonly sky: Group;
  private readonly earth: BrokenEarth;
  private readonly crashSite: CrashSiteView;
  private readonly base: StarterBase;
  private readonly wreck: Wreck;
  private readonly site: Arca7Site;
  private readonly props: LooseProps;
  private readonly propsView: LoosePropsView;
  private readonly dust: DustSystem;
  private readonly rings: ShockRings;

  // Player
  private readonly player: PlayerController;
  private readonly playerModel = new PlayerModel();
  private readonly cameraRig: CameraRig;
  private readonly movement: MovementFeedback;
  private readonly tool: PulsadorActions;

  // Systems
  private readonly interactables: Interactable[] = [];
  private readonly router = new InteractionRouter();
  private readonly resources: ResourceCollector;
  private readonly construction: Construction;
  private readonly crater: CraterStory;
  private readonly dayNight: DayNight;
  private readonly objectives: ObjectiveTracker;
  private readonly intro: IntroFlow;
  private readonly saves: AutoSave;
  private readonly suit: SuitAirSystem;
  private readonly guidance: Guidance;
  private readonly meteors: MeteorShower;
  private readonly rover: RoverSystem;
  private readonly anticipation: Anticipation;
  private readonly rescue: Rescue;
  private readonly frontier: Frontier;
  private readonly creatures: CreatureSystem;
  private readonly jobs: CompanionJobs;
  private readonly expedition: Expedition;
  private readonly luna3: Luna3Search;
  private readonly farming: Farming;
  private readonly rockPusher: RockPusher;
  private settings: GameSettings = loadSettings();
  private readonly canteen: CanteenSystem;

  // Reused per frame to avoid allocations.
  private readonly viewer: Viewer = { x: 0, y: 0, z: 0, viewX: 0, viewZ: -1 };
  private readonly look = { x: 0, y: 0 };
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new Renderer(container, this.scene, gameConfig);
    this.input = new InputManager(this.renderer.canvas);
    this.hud = new HUD(container, () => this.input.requestPointerLock());
    this.input.onPointerLock((locked) => {
      this.hud.setPointerLocked(locked);
      // Esc mid-game pauses: a good moment to save.
      if (!locked && !this.intro.locked) this.saves.saveNow();
    });
    this.hud.onCue = (cue) => this.audio.play(cue);
    this.loop = new GameLoop({ fixedUpdate: this.fixedUpdate, render: this.render }, gameConfig.loop);
    this.time = new TimeEffects(this.loop);

    // --- Sky and set pieces
    this.lighting = new Lighting(this.scene, gameConfig, EARTH_DIRECTION);
    this.sky = createSky(gameConfig.sky.starCount, gameConfig.sky.radius, this.lighting.sunDirection);
    this.earth = new BrokenEarth(gameConfig.sky.radius * 0.85);
    this.sky.add(this.earth.root);
    this.crashSite = new CrashSiteView();
    this.scene.add(this.sky, this.crashSite.root);

    // --- The crater and what collides in it
    const rocks = createRocks();
    const wreckSections = resolveWreckSections();
    const cargo = cargoLayout();
    const mesa = mesaLayout();
    const statics = [...rockColliders(rocks), ...baseColliders(), ...wreckColliders(wreckSections), ...cargoColliders(cargo), ...FindsView.colliders(), ...podColliders(podLayout()), ...CrashSiteView.colliders()];
    const columns = [mesa];
    this.props = new LooseProps([...loosePropDefs(), podLayout().slab], terrainHeight, statics, columns, worldData.boundsRadius);
    this.colliders = new ColliderSet(statics, this.props.colliders(), [mesaCameraCollider(mesa)], columns);
    const rocksMesh = createRocksMesh(rocks);
    this.rockPusher = new RockPusher(rocks, rocksMesh, this.colliders, terrainHeight);

    this.base = new StarterBase();
    this.wreck = new Wreck(wreckSections);
    this.site = new Arca7Site(cargo, mesa, t('bayScratch'));
    this.propsView = new LoosePropsView(this.props.props);
    this.rings = new ShockRings(this.scene);
    this.dust = new DustSystem(700, terrainHeight);
    const bootPrint = bootPrintTexture();
    const footprints = new Footprints(300, bootPrint, terrainHeight);
    this.scene.add(createTerrainMesh(), rocksMesh, this.base.root, this.wreck.root, this.site.root, this.propsView.root);
    this.scene.add(this.dust.points, footprints.mesh, new Storytelling(bootPrint, treadTexture()).root);

    // --- The player
    this.player = new PlayerController(playerConfig, {
      heightAt: terrainHeight,
      obstacles: this.colliders.player,
      columns: this.colliders.columns,
      boundsRadius: worldData.boundsRadius,
    });
    this.scene.add(this.playerModel.root);
    this.cameraRig = new CameraRig(this.renderer.camera, terrainHeight, this.colliders.camera);
    this.cameraRig.placeBehind(playerConfig.spawn.facing, playerConfig.spawnCameraOffset);
    this.cameraRig.setShakeStrength(gameConfig.feel.shakeStrength);
    this.movement = new MovementFeedback(this.player, this.dust, footprints, this.cameraRig, (cue, options) => this.audio.play(cue, options));

    // What most systems need, built once.
    const services: GameServices = {
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      dust: this.dust,
      rings: this.rings,
      staticColliders: this.colliders.statics,
      columns: this.colliders.columns,
      addSolid: (capsules, cols) => this.colliders.addSolid(capsules, cols),
      addMoving: (c) => this.colliders.addMoving(c),
      celebrate: (model) => this.celebrate(model),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
      giveItems: (itemId, quantity) => this.giveItems(itemId, quantity),
      spendItems: (itemId, quantity) => this.spendItems(itemId, quantity),
      sound: (cue, options) => this.audio.play(cue, options),
    };

    // --- Gameplay systems (story order)
    this.resources = new ResourceCollector(this.state, this.hud, this.scene, (x, z) => this.jobs.carrierBonusAt(x, z));
    this.anticipation = new Anticipation({
      ...services,
      input: this.input,
      objectiveTarget: () => this.objectives.targetPoint(this.player.position.x, this.player.position.z),
      survivorPosition: () => (this.state.hasFlag(flags.rescued) ? this.rescue.survivor.position : null),
    });
    this.scene.add(this.anticipation.finds.root);
    this.tool = new PulsadorActions({
      ...services,
      player: this.player,
      playerModel: this.playerModel,
      cameraRig: this.cameraRig,
      props: this.props,
      time: this.time,
      targets: {
        onPropHit: (prop, ax, az) => this.rescue.onPushHit(prop, ax, az),
        onCone: (origin, ax, az, range, cos) => {
          const slide = this.frontier.onPush(origin, ax, az, range, cos, this.state.hasFlag(flags.pulsadorUpgraded), this.elapsed);
          const creatures = this.creatures.onPush(origin, ax, az, range, cos);
          return slide || creatures > 0;
        },
      },
    });
    this.crater = new CraterStory({
      ...services,
      site: this.site,
      base: this.base,
      playerModel: this.playerModel,
      replaceColliders: (prefix, list) => this.colliders.replace(prefix, list),
      onPulsadorTaken: () => this.tool.onPickedUp(),
    });
    this.dayNight = new DayNight({ ...services, lighting: this.lighting, sky: this.sky, renderer: this.renderer, base: this.base, saveNow: () => this.saves.saveNow(), onTimeSkipped: (seconds) => {
        this.farming.fixedUpdate(seconds);
        this.jobs.skipTime(seconds);
        this.meteors.skipTime(seconds);
      },
      onDawn: (day, afterSleep) => this.canteen.onDawn(day, afterSleep ? 3200 : 0),
    });
    this.construction = new Construction({
      ...services,
      input: this.input,
      player: this.player,
      cameraRig: this.cameraRig,
      onEnter: () => this.resources.setFocused(null),
      onRaised: (id, pad, rotation) => this.onBuildingRaised(id, pad, rotation),
    });
    this.rescue = new Rescue({ ...services, base: this.base, pulsador: this.tool.pulsador, upgradeSuitTank: () => this.suit.upgradeTank() });
    const slab = this.props.props.find((p) => p.id === podLayout().slab.id);
    if (slab) this.rescue.attachSlab(slab);
    this.colliders.addMoving(this.rescue.collider);
    this.frontier = new Frontier({
      ...services,
      addColliders: (list) => this.colliders.addSolid(list),
      setBounds: (radius) => this.setWorldBounds(radius),
    });
    this.creatures = new CreatureSystem({
      ...services,
      camera: this.renderer.camera,
      labelParent: container,
      player: this.player,
      playerColliders: this.colliders.player,
      passOpen: () => this.frontier.open,
      // On the move after the camp: the first ones burst out of the ground ahead of you.
      firstSightingReady: () => this.state.hasFlag(flags.campFound) && Math.hypot(this.player.velocity.x, this.player.velocity.z) > 1.5,
      isNight: () => this.dayNight.isNight,
    });
    this.jobs = new CompanionJobs({ ...services, companions: () => this.creatures.companions() });
    // Anything solid added from now on keeps creatures out too.
    this.colliders.onSolidAdded((list) => this.creatures.addObstacles(list));
    this.meteors = new MeteorShower({
      ...services,
      player: this.player,
      boundsRadius: () => (this.frontier.open ? worldData.outerBoundsRadius : worldData.boundsRadius),
    });
    this.expedition = new Expedition(services);
    this.luna3 = new Luna3Search(services);
    this.farming = new Farming({ ...services, camera: this.renderer.camera, labelParent: container });
    this.canteen = new CanteenSystem({ ...services, camera: this.renderer.camera, labelParent: container });
    this.objectives = new ObjectiveTracker({
      ...services,
      locate: {
        pod: () => ({ x: this.rescue.pod.hatchX, z: this.rescue.pod.hatchZ }),
        survivor: () => ({ x: this.rescue.survivor.position.x, z: this.rescue.survivor.position.z }),
        pass: () => this.frontier.passPoint,
        chawla: () => this.expedition.stationPoint,
        cell: (x, z) => this.expedition.nearestCell(x, z),
        survey: (x, z) => this.luna3.nearestSurvey(x, z),
        oxygen: (x, z) => this.luna3.nearestOxygen(x, z),
        luna3: () => this.luna3.modulePoint,
        mae: () => this.luna3.maePoint,
        greenhouse: () => this.farming.point,
        canteen: () => this.canteen.counterPoint,
        resource: (items, x, z) => this.resources.nearest(items, x, z),
      },
    });
    this.rover = new RoverSystem({
      ...services,
      player: this.player,
      playerModel: this.playerModel,
      cameraRig: this.cameraRig,
      playerColliders: this.colliders.player,
      isSoft: (c) => this.props.isLight(c) || this.creatures.owns(c) || this.rockPusher.isPushable(c),
      ram: (x, y, z, vx, vz, radius) =>
        this.props.ram(x, y, z, vx, vz, radius) + this.creatures.ram(x, y, z, vx, vz, radius) + this.rockPusher.ram(x, y, z, vx, vz, radius),
      boundsRadius: () => (this.frontier.open ? worldData.outerBoundsRadius : worldData.boundsRadius),
    });
    this.creatures.addObstacles([this.rover.body]);
    this.suit = new SuitAirSystem({ ...services, player: this.player, cameraRig: this.cameraRig, inVehicle: () => this.rover.driving });
    this.guidance = new Guidance({
      state: this.state,
      hud: this.hud,
      camera: this.renderer.camera,
      playerPosition: () => this.player.position,
      objectiveTarget: (x, z) => this.objectives.targetPoint(x, z),
      airReturn: (x, z) => (this.suit.needsReturn ? this.suit.returnPoint(x, z) : null),
      locked: () => this.intro.locked || this.dayNight.sleeping || this.suit.blackingOut,
      solidTopNear: (x, z) => this.colliders.topNear(x, z, 1.2),
    });
    this.intro = new IntroFlow({ container, state: this.state, hud: this.hud, renderer: this.renderer, player: this.player, playerModel: this.playerModel, cameraRig: this.cameraRig });

    // --- What "E" can reach (first owner of an id wins)
    const handlers = [this.resources, this.construction, this.dayNight, this.creatures, this.jobs, this.rescue, this.expedition, this.luna3, this.farming, this.canteen, this.meteors, this.rover, this.anticipation, this.crater];
    this.router.add(...handlers);
    for (const h of handlers) this.interactables.push(...h.interactables());
    this.hud.setInventory(this.state.inventory.getSlots());

    // --- Save or new game
    this.saves = new AutoSave({ hud: this.hud, snapshot: () => this.snapshot(), progressSignature: () => this.progressSignature() });
    if (!this.loadSave()) this.intro.start();
    this.saves.markSaved();

    // --- Options (title/pause card)
    this.applySettings(this.settings);
    this.hud.attachOptions(this.settings, (s) => {
      this.settings = s;
      this.applySettings(s);
      saveSettings(s);
    });

    if (import.meta.env.DEV) {
      // Debug handle for manual tuning in the browser console.
      (window as unknown as { __lunar?: unknown }).__lunar = { player: this.player, camera: this.cameraRig, colliders: this.colliders, state: this.state, dust: this.dust, props: this.props, pulsador: this.tool.pulsador, site: this.site, mesa, cargo, game: this };
    }
  }

  start(): void {
    this.loop.start();
  }

  /** Options: volumes, mouse look and graphics quality, applied at once. */
  private applySettings(s: GameSettings): void {
    this.audio.setLevels(s.master, s.sfx, s.music);
    this.cameraRig.sensitivityScale = s.sensitivity;
    this.cameraRig.invertY = s.invertY;
    const g = graphicsPreset(s.graphics);
    this.renderer.setMaxPixelRatio(g.maxPixelRatio);
    this.lighting.setShadowQuality(g.shadows, g.shadowMapSize);
  }

  dispose(): void {
    this.saves.dispose();
    this.audio.dispose();
    this.loop.stop();
    this.input.dispose();
    this.hud.dispose();
    this.resources.dispose();
    this.construction.dispose();
    disposeObject3D(this.scene);
    disposeGlowTexture();
    disposePaintedTextures();
    disposeToon();
    this.renderer.dispose();
  }

  // ------------------------------------------------------------ simulation (fixed step)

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

    // Watching the opening, naming, sleeping or reading the journal: stand still.
    const locked = this.intro.locked || this.dayNight.sleeping || this.suit.blackingOut;
    if (locked) for (const action of LOCKED_ACTIONS) input.consumePress(action);
    else this.dayNight.tick(step);
    const reading = this.anticipation.journalOpen;
    // Driving: W/S and A/D go to the rover, not to the legs; no jumping or shooting.
    const driving = this.rover.driving;
    if (driving) {
      input.consumePress('jump');
      input.consumePress('tool');
    }
    if (reading || locked || driving) {
      mx = 0;
      mz = 0;
    }
    const intent = this.intent;
    intent.moveX = mx;
    intent.moveZ = mz;
    intent.run = input.isDown('run');
    intent.slide = input.isDown('slide');
    intent.jumpPressed = input.consumePress('jump') && !reading && !locked;
    intent.jumpHeld = input.isDown('jump');
    this.tool.handleInput(intent, input.consumePress('tool'), this.construction.active);

    const player = this.player;
    const wasGrounded = player.grounded;
    const bx = player.position.x;
    const bz = player.position.z;
    const bvx = player.velocity.x;
    const bvz = player.velocity.z;
    if (driving) this.rover.fixedUpdate(step, locked || reading ? 0 : forward, locked || reading ? 0 : strafe);
    else {
      this.rover.fixedUpdate(step, 0, 0);
      player.fixedUpdate(step, intent);
    }
    const px = player.position.x;
    const pz = player.position.z;
    this.props.nudgeFrom(px, pz, bvx, bvz, playerConfig.radius);
    this.props.fixedUpdate(step);
    this.rescue.fixedUpdate(step, px, pz);
    this.creatures.fixedUpdate(step, intent.run, fx, fz);
    this.expedition.fixedUpdate(step, px, pz, fx, fz);
    this.luna3.fixedUpdate(step, px, pz, fx, fz);
    this.farming.fixedUpdate(step);
    this.canteen.fixedUpdate(step);
    this.jobs.fixedUpdate(step);
    if (!locked) this.meteors.fixedUpdate(step);
    if (!locked) this.suit.fixedUpdate(step, intent.run && Math.hypot(intent.moveX, intent.moveZ) > 0.1);
    this.tool.afterStep(step);
    if (!driving) this.movement.afterStep(wasGrounded, Math.hypot(px - bx, pz - bz), intent.run);
  };

  // ------------------------------------------------------------ frame

  private readonly render = (alpha: number, frameDelta: number, realDelta: number): void => {
    // The title/pause card is up (mouse released, no opening playing): the world waits.
    this.loop.paused = !this.input.pointerLocked && !this.intro.locked;
    this.elapsed += frameDelta;
    const elapsed = this.elapsed;
    this.time.update(realDelta);
    this.saves.update(realDelta);
    this.updateInteraction();
    const pp = this.player.position;
    this.anticipation.update(frameDelta, elapsed, performance.now(), pp.x, pp.z, this.player.facing, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.movement.update(frameDelta);
    const cam = this.renderer.camera.position;
    this.site.update(frameDelta, elapsed, cam.x, cam.z);
    this.propsView.update(frameDelta);
    this.rings.update(frameDelta);
    this.tool.update(realDelta);
    this.base.update(elapsed, frameDelta);
    this.rescue.update(alpha, frameDelta, elapsed);
    this.crater.update();
    this.objectives.updateDirection(pp.x, pp.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.wreck.update(elapsed);
    this.resources.update(frameDelta, elapsed);
    this.construction.animate(frameDelta, elapsed);
    this.objectives.update(pp.x, pp.z);
    this.dust.update(frameDelta);
    this.dust.setViewportHeight(this.renderer.canvas.height);
    this.playerModel.update(this.player, alpha, frameDelta);
    const head = this.playerModel.root.position;
    this.crashSite.update(frameDelta);
    this.earth.update(elapsed, frameDelta);
    this.frontier.update(frameDelta, elapsed);
    this.expedition.update(alpha, frameDelta, elapsed);
    this.luna3.update(alpha, frameDelta, elapsed);
    this.farming.update(elapsed, this.container.clientWidth, this.container.clientHeight);
    this.canteen.update(this.container.clientWidth, this.container.clientHeight);
    this.creatures.render(alpha, frameDelta, elapsed, this.container.clientWidth, this.container.clientHeight);
    this.dayNight.update(realDelta, elapsed);
    this.suit.update(realDelta);
    this.jobs.update();
    this.meteors.update(frameDelta, elapsed);
    this.rover.update();
    this.audio.update(this.dayNight.daylight);

    this.input.consumeLook(this.look);
    if (this.intro.updateCamera(realDelta, elapsed)) {
      this.input.consumeZoom();
    } else {
      this.cameraRig.update(frameDelta, this.look.x, this.look.y, this.input.consumeZoom(), this.rover.driving ? this.rover.focus : head);
      this.intro.blend(realDelta);
    }
    this.lighting.follow(head.x, head.y, head.z);
    const ears = this.renderer.camera.position;
    this.audio.setListener(ears.x, ears.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.sky.position.copy(this.renderer.camera.position);
    this.updateFovKick();
    this.renderer.camera.updateMatrixWorld();
    this.guidance.update(realDelta, this.container.clientWidth, this.container.clientHeight);

    this.renderer.render(elapsed);
  };

  /** Wider view when running or sliding fast (narrower in the air). */
  private updateFovKick(): void {
    const player = this.player;
    const kick = gameConfig.feel.runFovKick;
    const speed = Math.hypot(player.velocity.x, player.velocity.z);
    const run = Math.max(0, Math.min(1, (speed - playerConfig.walkSpeed) / (playerConfig.runSpeed - playerConfig.walkSpeed)));
    const slideKick = player.sliding ? Math.min(1, speed / playerConfig.slideMaxSpeed) * kick * 1.5 : 0;
    this.cameraRig.setFovKick(Math.max(slideKick, player.grounded ? run * kick : kick * 0.5 * run));
  }

  /** Per frame: inventory toggle, build mode, focus and "E". */
  private updateInteraction(): void {
    const { input, hud } = this;
    if (input.consumePress('inventory')) hud.setInventoryOpen(!hud.inventoryOpen);
    if (input.consumePress('mute')) {
      const mode = this.audio.cycleMode();
      hud.showToast(t(mode === 'all' ? 'toastSoundOn' : mode === 'sfx' ? 'toastSoundSfx' : 'toastSoundOff'));
    }
    if (this.construction.active) {
      this.construction.update();
      return;
    }
    input.consumePress('rotate');
    if (this.rover.driving) {
      hud.setInteractPrompt('promptRoverExit');
      if (input.consumePress('interact')) this.rover.exit();
      return;
    }
    if (this.anticipation.journalOpen) {
      hud.setInteractPrompt(null);
      input.consumePress('interact');
      return;
    }

    const p = this.player.position;
    const v = this.viewer;
    v.x = p.x;
    v.y = p.y;
    v.z = p.z;
    v.viewX = this.cameraRig.forwardX;
    v.viewZ = this.cameraRig.forwardZ;
    const focus = findFocus(this.interactables, this.router.isAvailable, v);
    this.resources.setFocused(focus ? focus.id : null);
    hud.setInteractPrompt(focus ? this.router.promptFor(focus.id, focus.promptKey) : null);
    // Always consume the press, so one made with nothing in focus is not kept for later.
    if (input.consumePress('interact') && focus) this.router.use(focus.id);
  }

  // ------------------------------------------------------------ shared helpers

  /** Discovery ceremony (GAME_DESIGN §2): slow-motion beat, ring, stamped card. */
  private celebrate(model: DiscoveryModel): void {
    this.hud.showDiscovery(model);
    this.time.slowMo();
    const p = this.player.position;
    this.rings.spawn(p.x, p.y + 0.9, p.z, 0, 1, 0, 2.2);
    this.cameraRig.addTrauma(0.2);
  }

  private giveItems(itemId: ItemId, quantity: number): number {
    const given = this.state.inventory.add(itemId, quantity);
    if (given > 0) this.hud.setInventory(this.state.inventory.getSlots(), itemId);
    return given;
  }

  private spendItems(itemId: ItemId, quantity: number): boolean {
    const inventory = this.state.inventory;
    if (inventory.count(itemId) < quantity) return false;
    inventory.remove(itemId, quantity);
    this.hud.setInventory(inventory.getSlots());
    return true;
  }

  /** Walkable radius for everything that walks or rolls (grows when the pass opens). */
  private setWorldBounds(radius: number): void {
    this.player.setBoundsRadius(radius);
    this.props.boundsRadius = radius;
    this.rescue.setBounds(radius);
  }

  /** Story hooks when a building finishes rising. */
  private onBuildingRaised(id: BuildingId, pad: BuildPad, rotation: 0 | 1 | 2 | 3): void {
    if (id === 'building-relay-tower' && this.state.setFlag(flags.signalReceived)) this.hud.showTransmission(t('transmissionHeader'), t('transmissionBody'));
    if (id === 'building-workshop') this.rescue.onWorkshopBuilt(pad, rotation);
    if (id === 'building-greenhouse') this.farming.attach(pad, rotation);
    if (id === 'building-canteen') this.canteen.attach(pad, rotation);
  }

  // ------------------------------------------------------------ save / load (M8)

  /** Returns true if a save (or a chapter shortcut) was loaded. */
  private loadSave(): boolean {
    // Developer shortcut: ?capitulo=oficina|planicies|chawla|luna3|estufa (never saved).
    const chapter = new URLSearchParams(window.location.search).get('capitulo');
    if (isChapter(chapter)) {
      this.saves.disabled = true;
      // Keep the crew name from the real save, if there is one (read only).
      const real = this.saves.load();
      this.restore(chapterSave(chapter, real.status === 'loaded' ? (real.data.playerName ?? '') : ''));
      this.objectives.update(this.player.position.x, this.player.position.z);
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
    this.objectives.update(this.player.position.x, this.player.position.z);
    this.hud.setContinueMode(t(currentObjective(this.state).titleKey), () => this.saves.newGame());
    return true;
  }

  /** Rebuilds the world from a fresh GameState + save (no cards, no toasts). */
  private restore(data: SaveData): void {
    const state = this.state;
    applySave(state, data);
    setPlayerName(state.playerName);
    this.dayNight.restore(data.clock);
    this.suit.restore(data.suit);
    this.farming.restore(data.farm);
    this.canteen.restore(data.canteen);
    this.resources.restore();
    this.hud.setInventory(state.inventory.getSlots());

    let workshop: { pad: BuildPad; rotation: 0 | 1 | 2 | 3 } | null = null;
    for (const b of this.construction.restore()) {
      if (b.id === 'building-workshop') workshop = { pad: b.pad, rotation: b.rotation };
      if (b.id === 'building-greenhouse') this.farming.attach(b.pad, b.rotation);
      if (b.id === 'building-canteen') this.canteen.attach(b.pad, b.rotation);
    }

    const w = data.world;
    this.crater.restore();
    this.tool.restore(w.pulsador.charges);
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
    this.creatures.restore(data.creatures);
    this.jobs.restore(data.jobs);
    this.meteors.restore(data.meteors);
    this.rover.restore(data.rover);
    this.expedition.restore(data.expedition);
    this.luna3.restore(data.expedition);
  }

  private snapshot(): SaveData {
    return createSave(this.state, this.worldSnapshot(), new Date(), {
      clock: this.dayNight.snapshot(),
      creatures: this.creatures.snapshot(),
      expedition: { ...this.expedition.snapshot(), ...this.luna3.snapshot() },
      farm: this.farming.snapshot(),
      canteen: this.canteen.snapshot(),
      suit: this.suit.snapshot(),
      jobs: this.jobs.snapshot(),
      meteors: this.meteors.snapshot(),
      rover: this.rover.snapshot(),
    });
  }

  private worldSnapshot(): WorldSnapshot {
    const p = this.player.position;
    const s = this.rescue.survivor;
    const pulsador = this.tool.pulsador;
    return {
      player: { x: p.x, y: p.y, z: p.z, facing: this.player.facing },
      pulsador: { charges: pulsador.charges, maxCharges: pulsador.maxCharges },
      survivor: s.mode === 'trapped' ? null : { mode: s.mode, x: s.position.x, z: s.position.z },
      props: this.props.props.map((pr) => ({ id: pr.id, x: pr.position.x, y: pr.position.y, z: pr.position.z })),
    };
  }

  /** Changes when something worth keeping happened (not just walking around). */
  private progressSignature(): string {
    const s = this.state;
    const inv = s.inventory.getSlots().map((x) => (x ? `${x.itemId}:${x.quantity}` : '-')).join(',');
    return `${[...s.flagSnapshot()].length}|${inv}|${s.colony.all().length}|${s.nodeEntries().join(';')}|${s.journalSeen.size}|${this.tool.pulsador.maxCharges}|${this.dayNight.clock.nights}`;
  }
}
