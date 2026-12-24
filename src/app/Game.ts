import {Achievements} from './Achievements.ts';
import {JetWash} from '../rendering/JetWash.ts';
import {requestAt} from '../colony/requests.ts';
import {advanceNetwork} from '../colony/freight.ts';
import { DamageResponse, impactTiming } from '../player/DamageResponse.ts';
import { Hollow } from './Hollow.ts';
import { Scene } from 'three';
import { AudioEngine } from '../audio/AudioEngine.ts';
import type { BuildingId } from '../colony/buildingDefinitions.ts';
import type { BuildPad } from '../colony/placement.ts';
import { GameLoop } from '../core/GameLoop.ts';
import { updateTerrainDetail } from '../world/Terrain.ts';
import { GameState } from '../core/GameState.ts';
import { InputManager } from '../input/InputManager.ts';
import { astronautConfig, playerConfig } from '../player/PlayerConfig.ts';
import { type MoveIntent, PlayerController } from '../player/PlayerController.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import {contracts} from '../progression/afterglow.ts';
import {reachAt} from '../progression/reach.ts';
import {Jetpack} from '../player/Jetpack.ts';
import {chambers} from '../progression/chambers.ts';
import { Unstick } from '../player/Unstick.ts';
import { SoundNote } from '../ui/SoundNote.ts';
import { flags } from '../progression/objectives.ts';
import { CameraRig } from '../rendering/CameraRig.ts';
import { disposePaintedTextures } from '../rendering/paintedTextures.ts';
import { Renderer } from '../rendering/Renderer.ts';
import { disposeToon } from '../rendering/toon.ts';
import { CompanionJobs } from '../creatures/CompanionJobs.ts';
import { CreatureSystem } from '../creatures/CreatureSystem.ts';
import { type DiscoveryModel, HUD } from '../ui/HUD.ts';
import { t } from '../ui/strings.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { disposeGlowTexture } from '../utils/glowTexture.ts';
import { podLayout } from '../world/podLayout.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';
import { Anticipation } from './Anticipation.ts';
import { CraterWorld } from './CraterWorld.ts';
import { giveItems, spendItems } from './inventoryOps.ts';
import { GameSaves } from './GameSaves.ts';
import { InteractionFlow } from './systems/InteractionFlow.ts';
import { OptionsSystem } from './systems/OptionsSystem.ts';
import { readMoveInput } from './systems/moveInput.ts';
import { Expedition } from './Expedition.ts';
import { Farming } from './Farming.ts';
import { Frontier } from './Frontier.ts';
import { gameConfig } from './gameConfig.ts';
import { Luna3Search } from './Luna3Search.ts';
import { Rescue } from './Rescue.ts';
import type { GameServices } from './services.ts';
import { CanteenSystem } from './systems/CanteenSystem.ts';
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
import { aggressionConfig } from '../creatures/aggression.ts';
import { TimeEffects } from './systems/TimeEffects.ts';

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
  private readonly world: CraterWorld;

  // Player
  private readonly player: PlayerController;
  private readonly unstick: Unstick;
  private readonly jet=new Jetpack();
  private readonly wash=new JetWash('moon');
  private readonly damage = new DamageResponse();
  private readonly playerModel = new PlayerModel();
  private readonly cameraRig: CameraRig;
  private readonly movement: MovementFeedback;
  private readonly tool: PulsadorActions;

  // Systems
  private readonly interaction: InteractionFlow;
  private readonly persistence: GameSaves;
  private readonly resources: ResourceCollector;
  private readonly construction: Construction;
  private readonly fields:FieldEvents;
  private readonly regions:Regions;
  private readonly thief:ScrapThief;
  private readonly achievements:Achievements;
  private readonly pad:PadFlow;
  private readonly upgrades:BaseUpgrades;
  private readonly airPipes=new AirPipes();
  private readonly smallShadows:readonly NearShadows[];
  private readonly tanks:RocketTanks;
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
  private readonly residents:Residents;
  private readonly farming: Farming;
  private readonly options: OptionsSystem;
  private readonly archive:Archive;
  private readonly landing:Landing;
  private readonly orbit:OrbitalSearch;
  private readonly hollow:Hollow;
  private readonly canteen: CanteenSystem;

  // Reused per frame to avoid allocations.
  private readonly look = { x: 0, y: 0 };
  private readonly intent: MoveIntent = { moveX: 0, moveZ: 0, run: false, jumpPressed: false, jumpHeld: false };

  constructor(container: HTMLElement) {
    this.container = container;
    this.hollow=new Hollow(container);
    this.renderer = new Renderer(container, this.scene, gameConfig);
    this.input = new InputManager(this.renderer.canvas);
    this.hud = new HUD(container, () => this.input.requestPointerLock());
    this.input.onPointerLock((locked) => {
      this.hud.setPointerLocked(locked);
      // Esc mid-game pauses: a good moment to save.
      if (!locked && !this.intro.locked) this.saves.saveNow();
    });
    this.hud.onCue = (cue) => this.audio.play(cue);
    this.hud.onSpeech = (header, body) => this.audio.say(header, body);
    const note = new SoundNote(container, this.audio.mode);
    this.audio.onMode = (mode) => note.show(mode);
    this.hud.speechSeconds = (body) => this.audio.speechSeconds(body);
    this.loop = new GameLoop({ fixedUpdate: this.fixedUpdate, render: this.render }, gameConfig.loop);
    this.time = new TimeEffects(this.loop);

    // --- The crater as a place (terrain, set pieces, colliders)
    const world = new CraterWorld(this.scene, gameConfig);
    this.world = world;

    // --- The player
    this.player = new PlayerController(astronautConfig, {
      uphillStride: true,
      heightAt: terrainHeight,
      obstacles: this.world.colliders.player,
      columns: this.world.colliders.columns,
      boundsRadius: worldData.boundsRadius,
    });
    this.unstick = new Unstick(this.world.colliders.player, terrainHeight, playerConfig.radius, playerConfig.height);
    this.playerModel.seedSuit.bindDamage(this.damage);
    this.scene.add(this.playerModel.root,this.wash.root);
    this.cameraRig = new CameraRig(this.renderer.camera, terrainHeight, this.world.colliders.camera);
    this.cameraRig.placeBehind(playerConfig.spawn.facing, playerConfig.spawnCameraOffset);
    this.cameraRig.setShakeStrength(gameConfig.feel.shakeStrength);
    this.movement = new MovementFeedback(this.player, this.world.dust, world.footprints, this.cameraRig, (cue, options) => this.audio.play(cue, options));

    // What most systems need, built once.
    const services: GameServices = {
      state: this.state,
      hud: this.hud,
      scene: this.scene,
      dust: this.world.dust,
      rings: this.world.rings,
      staticColliders: this.world.colliders.statics,
      columns: this.world.colliders.columns,
      addSolid: (capsules, cols) => this.world.colliders.addSolid(capsules, cols),
      addMoving: (c) => this.world.colliders.addMoving(c),
      celebrate: (model) => this.celebrate(model),
      freeze: seconds => this.loop.freeze(seconds),
      addTrauma: (amount) => this.cameraRig.addTrauma(amount),
      giveItems: (itemId, quantity) => giveItems(this.state, this.hud, itemId, quantity),
      spendItems: (itemId, quantity) => spendItems(this.state, this.hud, itemId, quantity),
      sound: (cue, options) => this.audio.play(cue, options),
      speak: (key, delay) => this.audio.speak(key, delay),
      score: (name, time = 0) => (name ? this.audio.cutscene(name, time) : this.audio.endCutscene()),
    };

    // --- Gameplay systems (story order)
    this.resources = new ResourceCollector(this.state, this.hud, this.scene, (x, z) => this.jobs.carrierBonusAt(x, z));
    this.anticipation = new Anticipation({
      polarScan:(x,z)=>this.archive.scan(x,z),
      player:this.player, driving:()=>this.rover.driving,
      onScan:()=>this.playerModel.scanPulse(),
      enterHollow:()=>this.hollow.enter(),
      scanWithGuga: (x, z) => this.luna3.scanWithGuga(x, z),
      ...services,
      input: this.input,
      routes: (x,z) => this.objectives.routes(x,z),
      trackRoute: id => this.objectives.selectRoute(id),
      objectiveTarget: () => this.objectives.targetPoint(this.player.position.x, this.player.position.z),
      ironSpots: () => this.meteors.onGround,
      survivorPosition: () => (this.state.hasFlag(flags.rescued) ? this.rescue.survivor.position : null),
    });
    this.scene.add(this.anticipation.finds.root,this.anticipation.gardenView.root);
    this.tool = new PulsadorActions({
      onPulse:kind=>{
        const session=this.persistence.observation;
        if(!session)return;
        if(kind==='jump')session.pulseJump();
        else session.push(this.player.position.x,this.player.position.z,this.state);
      },
      ...services,
      player: this.player,
      playerModel: this.playerModel,
      cameraRig: this.cameraRig,
      props: this.world.props,
      time: this.time,
      targets: {
        onPropHit: (prop, ax, az) => this.rescue.onPushHit(prop, ax, az),
        onCone: (origin, ax, az, range, cos) => {
          const slide = this.frontier.onPush(origin, ax, az, range, cos, this.state.hasFlag(flags.pulsadorUpgraded), this.elapsed);
          const creatures = this.creatures.onPush(origin, ax, az, range, cos);
          const defended=this.jobs.watch.push(origin,ax,az,range,cos);
          const caught=this.thief.onPush(origin,ax,az,range,cos);
          return slide || creatures > 0 || defended || caught;
        },
      },
    });
    this.thief=new ScrapThief(services);
    this.achievements=new Achievements(services);
    this.smallShadows=[new NearShadows(this.world.propsView.root,30),new NearShadows(this.resources.root,30)];
    this.pad=new PadFlow({input:this.input,hud:this.hud,container,opening:()=>this.intro.locked,
      reading:()=>this.anticipation.journalOpen&&!this.archive.active&&!this.hollow.active&&!this.landing.active&&!this.orbit.active,
      page:step=>this.anticipation.turnPage(step),silent:()=>this.audio.waiting,rumble:()=>this.options.rumble});
    this.cameraRig.onTrauma=amount=>this.pad.shake(amount);
    this.tanks=new RocketTanks({...services,player:this.player,props:this.world.props,cado:()=>this.rescue.survivor.position});
    this.fields=new FieldEvents(services,this.world.colliders);
    this.regions=new Regions(services);
    this.crater = new CraterStory({
      ...services,
      site: this.world.site,
      base: this.world.base,
      playerModel: this.playerModel,
      replaceColliders: (prefix, list) => this.world.colliders.replace(prefix, list),
      onPulsadorTaken: () => this.tool.onPickedUp(),
    });
    this.dayNight = new DayNight({ ...services, faceBed:yaw=>this.cameraRig.placeBehind(yaw), lighting: this.world.lighting, sky: this.world.sky, renderer: this.renderer, base: this.world.base, saveNow: () => this.saves.saveNow(), onTimeSkipped: (seconds) => {
        advanceNetwork(this.state,seconds);
        this.landing.generate(seconds,this.dayNight.isNight?1:0);
        this.farming.fixedUpdate(seconds,this.dayNight.isNight);
        this.canteen.reserveBreakfast();
        this.jobs.skipTime(seconds);
        this.meteors.skipTime(seconds);
      },
      onDawn: (day, afterSleep) => this.canteen.onDawn(day, afterSleep ? 3200 : 0),
    });
    this.archive=new Archive(container,services,this.audio,this.playerModel,this.wash);
    this.landing=new Landing(container,services,this.audio);
    this.orbit=new OrbitalSearch(container,services,this.dayNight,this.audio);
    this.construction = new Construction({
      ...services,
      input: this.input,
      player: this.player,
      cameraRig: this.cameraRig,
      onEnter: () => this.resources.setFocused(null),
      onRaised: (id, pad, rotation) => this.onBuildingRaised(id, pad, rotation),
    });
    this.rescue = new Rescue({ ...services, container, camera: this.renderer.camera, base: this.world.base, pulsador: this.tool.pulsador, upgradeSuitTank: () => this.suit.upgradeTank() });
    const slab = this.world.props.props.find((p) => p.id === podLayout().slab.id);
    if (slab) this.rescue.attachSlab(slab);
    this.world.colliders.addMoving(this.rescue.collider);
    this.frontier = new Frontier({
      ...services,
      addColliders: (list) => this.world.colliders.addSolid(list),
      setBounds: (radius) => this.setWorldBounds(radius),
    });
    this.creatures = new CreatureSystem({
      ...services,
      camera: this.renderer.camera,
      labelParent: container,
      player: this.player,
      playerColliders: this.world.colliders.player,
      passOpen: () => this.frontier.open,
      // On the move after the camp: the first ones burst out of the ground ahead of you.
      startled:()=>{
        this.playerModel.startle();
        this.cameraRig.punchFov(6);
        this.time.slowMo(.65);
      },
      firstSightingReady: () => this.state.hasFlag(flags.campFound) && Math.hypot(this.player.velocity.x, this.player.velocity.z) > 1.5,
      isNight: () => this.dayNight.isNight,
      creatureHit: (nx, nz, kind) => {
        if (this.rover.driving || this.suit.blackingOut || this.intro.locked ||
            this.dayNight.sleeping || this.anticipation.journalOpen) return false;
        const a = aggressionConfig;
        const scrape=kind==='contact';
        const seconds=scrape?a.contactLoss:a.airLoss;
        const hit=this.damage.receive(nx,nz,seconds/a.airLoss,()=>this.suit.puncture(seconds));
        if(!hit)return false;
        this.player.knockback(hit.x,hit.z,scrape?2.8:a.knockBack,scrape?.24:a.knockUp);
        this.cameraRig.addTrauma(hit.shake);
        if(!scrape)this.loop.freeze(impactTiming.freeze);
        this.hud.showToast(t(scrape?'toastContactHit':'toastLungeHit',{seconds}),'warning');
        return true;
      },
    });
    this.jobs = new CompanionJobs({ ...services, markThreat:(target,player,ms)=>this.anticipation.markThreat(target,player,ms), companions: () => this.creatures.companions() });
    // Anything solid added from now on keeps creatures out too.
    this.world.colliders.onSolidAdded((list) => this.creatures.addObstacles(list));
    this.meteors = new MeteorShower({
      forward:()=>({x:this.cameraRig.forwardX,z:this.cameraRig.forwardZ}),
      ...services,
      player: this.player,
      boundsRadius: () => reachAt(this.state, this.player.position.x, this.player.position.z),
    });
    this.expedition = new Expedition(services);
    this.luna3 = new Luna3Search(services);
    this.residents=new Residents(services,[this.rescue,this.expedition.Guga,this.expedition.Lucia,
      {survivor:this.luna3.Anne,model:this.luna3.AnneModel}]);
    this.farming = new Farming({ ...services, firstFeast:p=>{this.fields.celebrate(p);this.residents.cheer();}, camera: this.renderer.camera, labelParent: container });
    this.canteen = new CanteenSystem({ ...services, camera: this.renderer.camera, labelParent: container,
      gather: (places) => this.residents.gather(places), gathered: () => this.residents.gathered, cheer: () => this.residents.cheer() });
    this.objectives = new ObjectiveTracker({
      ...services,
      playerHeight: () => this.player.position.y,
      // US-47: a finished objective can wake a small group beyond the base perimeter.
      onObjectiveDone: () => window.setTimeout(() => this.creatures.wakeUp(this.cameraRig.forwardX, this.cameraRig.forwardZ), 2500),
      locate: {
        pod: () => ({ x: this.rescue.pod.hatchX, z: this.rescue.pod.hatchZ }),
        survivor: () => ({ x: this.rescue.survivor.position.x, z: this.rescue.survivor.position.z }),
        pass: () => this.frontier.passPoint,
        chawla: () => this.expedition.stationPoint,
        cell: (x, z) => this.expedition.nearestCell(x, z),
        survey: (x, z) => this.luna3.nearestSurvey(x, z),
        oxygen: (x, z) => this.luna3.nearestOxygen(x, z),
        luna3: () => this.luna3.modulePoint,
        Anne: () => this.luna3.AnnePoint,
        hopper: (x,z)=>this.creatures.nearestHopper(x,z),
        greenhouse: () => this.farming.point,
        canteen: () => this.canteen.counterPoint,
        iron:(x,z)=>this.meteors.nearestIron(x,z),
        resource: (items, x, z) => this.resources.nearest(items, x, z),
      },
    });
    this.rover = new RoverSystem({
      ...services,
      player: this.player,
      playerModel: this.playerModel,
      cameraRig: this.cameraRig,
      playerColliders: this.world.colliders.player,
      isSoft: (c) => this.world.props.isLight(c) || this.creatures.owns(c) || this.world.rockPusher.isPushable(c),
      ram: (x, y, z, vx, vz, radius) =>
        this.world.props.ram(x, y, z, vx, vz, radius) + this.creatures.ram(x, y, z, vx, vz, radius) + this.world.rockPusher.ram(x, y, z, vx, vz, radius),
      boundsRadius: () => reachAt(this.state, this.player.position.x, this.player.position.z),
    });
    this.creatures.addObstacles([this.rover.body]);
    this.suit = new SuitAirSystem({ ...services, player: this.player, cameraRig: this.cameraRig, inVehicle: () => this.rover.driving, rover: () => (this.state.hasFlag(flags.roverRepaired) ? this.rover.focus : null), fetcher: () => this.residents.fetcher() });
    this.scene.add(this.airPipes.root);
    this.world.colliders.addSolid(this.airPipes.solids);
    this.upgrades=new BaseUpgrades({...services,reinforce:(id,animate)=>this.construction.reinforce(id,animate)});
    this.guidance = new Guidance({
      state: this.state,
      hud: this.hud,
      camera: this.renderer.camera,
      playerPosition: () => this.player.position,
      objectiveTarget: (x, z) => this.objectives.navigationPoint(x, z),
      airReturn: (x, z) => (this.suit.needsReturn ? this.suit.returnPoint(x, z) : null),
      locked: () => this.intro.locked || this.dayNight.sleeping || this.suit.blackingOut,
      solidTopNear: (x, z) => this.world.colliders.topNear(x, z, 1.2),
    });
    this.intro = new IntroFlow({ audio:this.audio, earth: world.earth, lighting: world.lighting, sound: services.sound, container, state: this.state, hud: this.hud, renderer: this.renderer, player: this.player, playerModel: this.playerModel, cameraRig: this.cameraRig });

    // --- What "E" can reach (first owner of an id wins)
    this.interaction = new InteractionFlow(
      {
        input: this.input,
        hud: this.hud,
        viewer: (v) => {
          const p = this.player.position;
          v.x = p.x;
          v.y = p.y;
          v.z = p.z;
          v.viewX = this.cameraRig.forwardX;
          v.viewZ = this.cameraRig.forwardZ;
        },
        cycleSound: () => this.audio.cycleMode(),
        construction: this.construction,
        rover: this.rover,
        journalOpen: () => this.anticipation.journalOpen,
        setFocusedResource: (id) => this.resources.setFocused(id),
      },
      [this.resources, this.construction, this.upgrades, this.dayNight, this.creatures, this.jobs, this.rescue, this.expedition, this.luna3, this.farming, this.canteen, this.meteors, this.rover, this.archive, this.landing, this.residents, this.orbit, this.anticipation, this.crater, this.thief, this.fields, this.regions],
    );
    this.hud.setInventory(this.state.inventory.getSlots());

    // --- Save or new game
    this.persistence = new GameSaves({
      ...{ state: this.state, hud: this.hud, player: this.player, cameraRig: this.cameraRig, props: world.props, dayNight: this.dayNight, suit: this.suit },
      ...{ farming: this.farming, canteen: this.canteen, resources: this.resources, construction: this.construction, crater: this.crater, tool: this.tool },
      ...{ frontier: this.frontier, rescue: this.rescue, anticipation: this.anticipation, creatures: this.creatures, jobs: this.jobs, meteors: this.meteors },
      ...{ rover: this.rover, expedition: this.expedition, luna3: this.luna3, objectives: this.objectives },
    });
    this.saves = this.persistence.auto;
    this.saves.opening = () => this.intro.locked;
    if (!this.persistence.load()) this.intro.start();
    this.landing.sync();
    this.orbit.restore();
    this.saves.markSaved();

    // --- Options (title/pause card) and the FPS panel
    this.options = new OptionsSystem({ container, hud: this.hud, input: this.input, audio: this.audio, cameraRig: this.cameraRig, renderer: this.renderer, lighting: this.world.lighting });

    if (import.meta.env.DEV) {
      // Debug handle for manual tuning in the browser console.
      (window as unknown as { __lunar?: unknown }).__lunar = { player: this.player, camera: this.cameraRig, colliders: this.world.colliders, state: this.state, dust: this.world.dust, props: this.world.props, pulsador: this.tool.pulsador, site: this.world.site, mesa: world.mesa, cargo: world.cargo, game: this };
    }
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.persistence.observation?.dispose();
    this.saves.dispose();
    this.options.dispose();
    this.audio.dispose();
    this.loop.stop();
    this.pad.dispose();
    this.input.dispose();
    this.rescue.dispose();
    this.archive.dispose();
    this.landing.dispose();
    this.orbit.dispose();
    this.anticipation.gardenView.dispose();
    this.hollow.dispose();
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

  private readonly calls=new Map<string,string>();
  private relayReply=0;
  private callDelay=2;
  private radioCalls(dt:number){
    if(this.relayReply>0){
      const before=this.relayReply;
      this.relayReply-=dt;
      // The knock goes out, static comes back, and only then a voice. It is not hers.
      if(before>1.5&&this.relayReply<=1.5)this.audio.play('lost-link');
      if(this.relayReply<=0 && this.state.setFlag(flags.signalReceived)){
        this.relayReply=0;
        this.audio.play('radio');
        this.hud.showTransmission(t('transmissionHeader'),t('transmissionBody'),5200,'instant',
          ()=>!this.state.hasFlag(flags.cargoOpened));
      }
    }
    else if(!this.state.hasFlag(flags.signalReceived)&&this.state.colony.has('building-relay-tower')&&!this.construction.raising)this.relayReply=1.6;
    if(!this.state.hasFlag('archive-tree'))return;
    this.callDelay-=dt;
    for(const id of ['vesper','nivea'] as const){
      const call=requestAt(this.state,id);
      if(!call){this.calls.delete(id);continue;}
      if(this.calls.get(id)===call.message||this.callDelay>0||this.hud.cardBusy)continue;
      this.calls.set(id,call.message);
      this.callDelay=12;
      const planet=id==='vesper'?'Véspera':'Nívea';
      this.hud.showTransmission(call.caller+' · '+planet,t(call.message),4800,'instant',
        ()=>requestAt(this.state,id)?.caller===call.caller&&requestAt(this.state,id)?.message===call.message);
    }
  }

  private readonly fixedUpdate = (step: number): void => {
    if (this.rescue.staging) return;
    this.damage.advance(step);
    if(this.input.pointerLocked&&!this.dayNight.sleeping){
      const flight=this.state.network.flight;
      advanceNetwork(this.state,step);
      if(flight&&!this.state.network.flight)this.audio.play('dock');
    }
    if(this.hollow.active){
      this.dayNight.tick(step);
      this.farming.fixedUpdate(step,!this.dayNight.isNight);
      this.canteen.reserveBreakfast();
      this.landing.generate(step,this.dayNight.daylight);
      return;
    }
    if(this.orbit.active||this.landing.active||this.archive.active)return;
    const input = this.input;
    const fx = this.cameraRig.forwardX;
    const fz = this.cameraRig.forwardZ;
    const locked = this.intro.locked || this.dayNight.sleeping || this.suit.blackingOut;
    const reading = this.anticipation.journalOpen;
    if(!locked&&!reading&&input.pointerLocked)this.radioCalls(step);
    const driving = this.rover.driving;
    const hop=driving&&!locked&&!reading&&input.consumePress('jump');
    const intent = this.intent;
    const { forward, strafe } = readMoveInput(input, fx, fz, { locked, reading, driving }, intent);
    if (!locked){
      this.dayNight.tick(step);
      this.landing.generate(step,this.dayNight.daylight);
    }
    this.tool.handleInput(intent, input.consumePress('tool'), this.construction.active);

    const player = this.player;
    const wasGrounded = player.grounded;
    const bx = player.position.x;
    const bz = player.position.z;
    const bvx = player.velocity.x;
    const bvz = player.velocity.z;
    // Before the tree the limit depends on the direction (see reach.ts).
    if (this.frontier.open && !this.state.hasFlag('archive-tree')) this.setWorldBounds(reachAt(this.state, bx, bz));
    if (driving) this.rover.fixedUpdate(step, locked || reading ? 0 : forward, locked || reading ? 0 : strafe,hop,!locked&&!reading&&input.isDown('run'));
    else {
      this.rover.fixedUpdate(step, 0, 0);
      player.runScale=this.state.hasFlag(contracts[0].id)||this.state.hasFlag('nivea-lake')?1.25:1;
      player.jumpScale=this.state.hasFlag('vesper-forge')?1.225:1;
      this.jet.tank=this.state.hasFlag('nivea-ship')?1.6:1;
      this.jet.breath=this.state.hasFlag('vesper-wind')?2:1;
      if(this.state.hasFlag('archive-tree')){
        const thrust=input.isDown('jet')&&!locked&&!reading&&!this.construction.active;
        if(this.jet.step(player,step,thrust,intent))this.audio.play('jet-on');
        if(this.jet.firing){
          intent.jumpHeld=intent.blockSlide=true;
          intent.jumpPressed=false;
        }
      }
      player.edgeGraceBonus=this.state.hasFlag(chambers[2].id)?.16:0;
      player.airControlScale=this.state.hasFlag(chambers[0].id)?1.35:1;
      player.fixedUpdate(step, intent);
      // Something came down or went up where they stood: back to where they could walk.
      if(!locked&&!reading&&this.unstick.after(player,intent,step)){
        this.cameraRig.snapFocus();
        this.hud.showToast(t('toastFreed'));
      }
    }

    const px = player.position.x;
    const pz = player.position.z;
    this.world.props.nudgeFrom(px, pz, bvx, bvz, playerConfig.radius);
    this.world.props.fixedUpdate(step);
    this.tanks.fixedUpdate(step);
    this.rescue.fixedUpdate(step, px, pz);
    this.creatures.fixedUpdate(step, intent.run, fx, fz);
    this.expedition.fixedUpdate(step, px, pz, fx, fz);
    this.luna3.fixedUpdate(step, px, pz, fx, fz);
    if(!locked)this.farming.fixedUpdate(step,!this.dayNight.isNight);
    this.canteen.fixedUpdate(step);
    this.jobs.fixedUpdate(step);
    if(!locked&&!reading)this.jobs.night(step,this.dayNight.clock,player.position);
    if (!locked&&!reading) this.meteors.fixedUpdate(step);
    if (!locked) this.suit.fixedUpdate(step, intent.run && Math.hypot(intent.moveX, intent.moveZ) > 0.1, Math.hypot(player.velocity.x, player.velocity.z) < 0.4 && player.grounded);
    this.tool.afterStep(step);
    if (!driving) this.movement.afterStep(wasGrounded, Math.hypot(px - bx, pz - bz), intent.run);
  };

  // ------------------------------------------------------------ frame

  private readonly render = (alpha: number, frameDelta: number, realDelta: number): void => {
    // The title/pause card is up (mouse released, no opening playing): the world waits.
    this.pad.update();
    this.loop.paused = !this.input.pointerLocked && !this.intro.locked;
    const silent=this.loop.paused||this.intro.locked||this.dayNight.sleeping||this.landing.active||this.orbit.active;
    this.audio.scene(silent?{terrain:'quiet'}:this.archive.active?this.archive.soundFrame:
      this.hollow.active?{terrain:'vault'}:this.rover.driving?this.rover.soundFrame:
      {terrain:'moon',jet:this.jet.firing});
    this.elapsed += frameDelta;
    const elapsed = this.elapsed;
    this.time.update(realDelta);
    this.saves.update(realDelta);
    // Before the scenes below, which end the frame early: a shot fired just before E must still fade.
    this.world.rings.update(frameDelta);
    this.tool.update(realDelta);
    if(!this.rescue.staging&&!this.hollow.active&&!this.orbit.active&&!this.archive.active&&!this.landing.active)this.interaction.update();
    if (this.rescue.staging) {
      const locked = this.input.pointerLocked;
      this.hud.setIntro(locked);
      const dt = locked ? Math.min(realDelta,.08) : 0;
      this.input.consumeLook(this.look);
      this.input.consumeZoom();
      for (const key of ['scan','tool','jump','journal','inventory','slide','rotate','roverMission','trackRoute'] as const)
        this.input.consumePress(key);
      const skip = this.input.consumePress('interact');
      // Whoever pressed E on the run or in the recoil stands still for the scene (the gait reads the speed).
      const p = this.player;
      if (!p.grounded) p.teleport(p.position.x, p.position.z, p.position.y);
      p.grounded = true;
      p.hold();
      this.cameraRig.settleFov(dt);
      this.playerModel.update(p,1,dt);
      this.rescue.stage(dt,elapsed,locked && skip,this.playerModel);
      if (this.rescue.staging) {
        this.world.sky.position.copy(this.renderer.camera.position);
        this.world.dust.update(dt);
        this.renderer.render(elapsed);
        this.options.update(realDelta);
        return;
      }
      this.hud.setIntro(false);
      this.saves.saveNow();
    }
    if(this.archive.active){
      this.hud.setIntro(this.input.pointerLocked);
      this.player.hold();
      this.playerModel.update(this.player,1,Math.min(frameDelta,.08));
      this.archive.frame(Math.min(realDelta,.08),this.input,this.renderer.camera,this.cameraRig);
      if(this.archive.active){
        this.world.sky.position.copy(this.renderer.camera.position);
        this.world.dust.update(frameDelta);
        this.renderer.render(elapsed,this.archive.scene);
        this.options.update(realDelta);
        return;
      }
      if(this.state.hasFlag('archive-tree'))this.setWorldBounds(worldData.horizonRadius);
      this.hud.setIntro(false);
      this.saves.saveNow();
    }
    if(this.landing.active){
      this.hud.setIntro(this.input.pointerLocked);
      this.landing.frame(Math.min(realDelta,.08),this.input,this.renderer.camera);
      if(this.landing.active){
        this.world.sky.position.copy(this.renderer.camera.position);
        this.world.dust.update(frameDelta);
        this.renderer.render(elapsed);
        this.options.update(realDelta);
        return;
      }
      this.hud.setIntro(false);
      this.saves.saveNow();
    }
    if(this.orbit.active){
      this.hud.setIntro(this.input.pointerLocked);
      this.orbit.frame(Math.min(frameDelta,.06),this.input,this.renderer);
      if(this.orbit.active){
        this.options.update(realDelta);
        return;
      }
      this.hud.setIntro(false);
      this.saves.saveNow();
    }
    if(this.hollow.active){
      this.hud.setIntro(this.input.pointerLocked);
      this.hollow.frame(Math.min(frameDelta,.06),this.input,this.state,this.renderer,this.audio);
      if(this.hollow.active){
        this.options.update(realDelta);
        return;
      }
      this.hud.setIntro(false);
      this.saves.saveNow();
    }
    const pp = this.player.position;
    this.archive.update(elapsed,pp.x,pp.z);
    this.landing.update(pp.x,pp.z,this.dayNight.daylight,this.dayNight.clock.time,frameDelta);
    this.orbit.update(frameDelta,elapsed,pp.x,pp.z);
    this.anticipation.update(frameDelta, elapsed, performance.now(), pp.x, pp.z, this.player.facing, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.movement.update(frameDelta);
    const cam = this.renderer.camera.position;
    this.world.site.update(frameDelta, elapsed, cam.x, cam.z);
    this.world.propsView.update(frameDelta);
    for(const group of this.smallShadows)group.update(pp.x,pp.z);
    this.world.base.update(elapsed, frameDelta, Math.hypot(pp.x-worldData.base.x,pp.z-worldData.base.z));
    this.rescue.update(alpha, frameDelta, elapsed);
    this.crater.update();
    const roaming=this.input.pointerLocked&&!this.intro.locked&&!this.dayNight.sleeping&&!this.anticipation.journalOpen;
    if(roaming && !document.hidden){
      this.persistence.observation?.update(realDelta,this.state,pp.x,pp.z,this.dayNight.isNight);
    }
    this.thief.update(roaming?frameDelta:0,elapsed,pp.x,pp.z);
    if(roaming)this.achievements.update(realDelta);
    this.fields.update(roaming?frameDelta:0,elapsed,pp.x,pp.z,this.dayNight.isNight);
    this.regions.update(roaming?frameDelta:0,pp.x,pp.z,this.dayNight.daylight);
    if(this.input.consumePress('roverMission')&&this.input.pointerLocked&&!this.intro.locked&&!this.anticipation.journalOpen&&!this.dayNight.sleeping)this.objectives.toggleRover();
    this.world.wreck.update(elapsed);
    this.world.spur.update(this.state.hasFlag('arca-reserve'));
    this.resources.update(frameDelta, elapsed);
    this.construction.animate(frameDelta, elapsed);
    this.airPipes.update(f=>this.state.hasFlag(f));
    this.objectives.update(pp.x, pp.z);
    this.objectives.updateDirection(pp.x, pp.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.world.dust.update(frameDelta);
    this.world.dust.setViewportHeight(this.renderer.canvas.height);
    const rescues = Number(this.state.hasFlag(flags.survivorHome)) + Number(this.state.hasFlag(flags.crewHome)) + Number(this.state.hasFlag(flags.AnneHome));
    const growth=this.state.hasFlag('archive-tree')?2:Number(this.state.hasFlag(flags.firstPlanted));
    this.playerModel.seedSuit.setStage(growth);
    this.rover.setGrowth(growth);
    this.playerModel.setRescues(rescues);
    this.rover.setRescues(rescues);
    this.playerModel.update(this.player, alpha, frameDelta);
    const equipped=this.state.hasFlag('archive-tree')&&!this.rover.driving;
    const nozzle=this.playerModel.jetVisual(equipped,this.jet.firing,this.jet.fuel,this.jet.cruise);
    this.wash.update(frameDelta,nozzle,this.jet.fuel,terrainHeight,this.world.colliders.columns);
    this.hud.setFuel(equipped?this.jet.fuel:null,this.jet.recharging);
    const head = this.playerModel.root.position;
    this.world.crashSite.update(frameDelta);
    this.world.earth.update(elapsed, frameDelta);
    this.frontier.update(frameDelta, elapsed, pp.x, pp.z, this.input.pointerLocked && !this.intro.locked);
    this.expedition.update(alpha, frameDelta, elapsed);
    this.luna3.update(alpha, frameDelta, elapsed);
    this.residents.update(this.dayNight.clock.time,pp.x,pp.z,this.landing.receiving,frameDelta);
    this.farming.update(elapsed, this.container.clientWidth, this.container.clientHeight);
    this.canteen.update(this.container.clientWidth, this.container.clientHeight);
    this.creatures.render(alpha, frameDelta, elapsed, this.container.clientWidth, this.container.clientHeight);
    this.dayNight.update(realDelta, elapsed);
    this.suit.update(realDelta);
    this.playerModel.setAirGauge(this.suit.gauge,this.suit.warning);
    this.jobs.update();
    this.meteors.update(frameDelta, elapsed);
    this.rover.update();
    this.audio.update(this.dayNight.daylight);

    this.input.consumeLook(this.look);
    if (this.intro.updateCamera(realDelta, elapsed)) {
      this.input.consumeZoom();
    } else {
      if(this.rover.driving)this.rover.followCamera(frameDelta,!!(this.look.x||this.look.y));
      this.guideGaze(frameDelta);
      this.cameraRig.update(frameDelta, this.look.x, this.look.y, this.input.consumeZoom(), this.rover.driving ? this.rover.focus : head);
      if (!this.rover.driving) this.playerModel.lookUp(this.cameraRig.pitch);
      this.intro.blend(realDelta);
    }
    const base = worldData.base;
    const atBase = !this.intro.locked && Math.hypot(head.x-base.x,head.z-base.z) < 24;
    this.world.lighting.follow(head.x, head.y, head.z, frameDelta, atBase);
    const paused = this.loop.paused || this.intro.locked || this.dayNight.sleeping || this.rescue.staging;
    const v = this.player.velocity;
    this.audio.deafen(this.regions.deaf);
    this.audio.vitals({
      home: atBase && this.world.base.isPowered,
      running: this.player.grounded && Math.hypot(v.x, v.z) > 5.4 && !this.rover.driving,
      air: this.suit.warning, quiet: paused,
    }, realDelta);
    const ears = this.renderer.camera.position;
    this.audio.setListener(ears.x, ears.z, this.cameraRig.forwardX, this.cameraRig.forwardZ);
    this.world.sky.position.copy(this.renderer.camera.position);
    this.movement.updateFovKick(gameConfig.feel.runFovKick);
    this.renderer.camera.updateMatrixWorld();
    this.residents.showNearby(this.renderer.camera,pp.x,pp.z,this.anticipation.journalOpen||this.dayNight.sleeping||this.intro.locked);
    this.guidance.update(realDelta, this.container.clientWidth, this.container.clientHeight);

    updateTerrainDetail(ears.x,ears.z);
    this.renderer.render(elapsed,this.intro.cutaway);
    this.options.update(realDelta);
  };

  // ------------------------------------------------------------ shared helpers

  /** Camera pitch to give back after the first "look up". */
  private gazeHome?: number;
  private gazeRefused = false;

  /** The first time the Earth falls, the view tips up by itself. Any mouse movement keeps control with the player. */
  private guideGaze(dt: number): void {
    const cue = this.meteors.skyCue && !this.rover.driving && !this.anticipation.journalOpen;
    if (!cue) this.gazeRefused = false;
    if (this.look.x || this.look.y) {
      this.gazeRefused = cue;
      this.gazeHome = undefined;
      return;
    }
    const rig = this.cameraRig;
    if (cue && !this.gazeRefused) this.gazeHome ??= rig.pitch;
    if (this.gazeHome === undefined) return;
    const target = cue ? -0.2 : this.gazeHome;
    rig.pitch += (target - rig.pitch) * (1 - Math.exp(-dt * 2.6));
    if (!cue && Math.abs(target - rig.pitch) < 0.01) this.gazeHome = undefined;
  }

  /** Discovery ceremony (GAME_DESIGN §2): slow-motion beat, ring, stamped card. */
  private celebrate(model: DiscoveryModel): void {
    this.hud.showDiscovery(model);
    this.time.slowMo();
    const p = this.player.position;
    this.world.rings.spawn(p.x, p.y + 0.9, p.z, 0, 1, 0, 2.2);
    this.cameraRig.addTrauma(0.2);
  }

  /** Walkable radius for everything that walks or rolls (grows when the pass opens). */
  private setWorldBounds(radius: number): void {
    this.player.setBoundsRadius(radius);
    this.world.props.boundsRadius = radius;
    this.rescue.setBounds(radius);
  }

  /** Story hooks when a building finishes rising. */
  private onBuildingRaised(id: BuildingId, pad: BuildPad, rotation: 0 | 1 | 2 | 3): void {
    if (id === 'building-relay-tower' && !this.state.hasFlag(flags.signalReceived)) {
      this.audio.play('luna-call');
      this.relayReply=4.2;
    }
    if (id === 'building-workshop') {
      this.rescue.onWorkshopBuilt(pad, rotation);
      this.frontier.startCoil();
    }
    if (id === 'building-greenhouse') this.farming.attach(pad, rotation);
    if (id === 'building-canteen') this.canteen.attach(pad, rotation);
  }
}

import {OrbitalSearch} from './OrbitalSearch.ts';

import {Landing} from './Landing.ts';

import {FieldEvents} from './FieldEvents.ts';
import {Regions} from './Regions.ts';
import {ScrapThief} from './ScrapThief.ts';
import {NearShadows} from '../rendering/nearShadows.ts';
import {PadFlow} from './PadFlow.ts';
import {BaseUpgrades} from './BaseUpgrades.ts';
import {AirPipes} from '../world/AirPipes.ts';
import {RocketTanks} from './RocketTanks.ts';
import {Residents} from './Residents.ts';

import {Archive} from './Archive.ts';
