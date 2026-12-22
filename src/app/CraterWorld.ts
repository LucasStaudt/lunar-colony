import { leonov, leonovTank } from '../world/Leonov.ts';
import type { Group, Scene } from 'three';
import { DustSystem } from '../effects/DustSystem.ts';
import { Footprints } from '../effects/Footprints.ts';
import { ShockRings } from '../effects/ShockRings.ts';
import { BrokenEarth, EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { Lighting } from '../rendering/Lighting.ts';
import { bootPrintTexture, treadTexture } from '../rendering/paintedTextures.ts';
import { createSky } from '../rendering/Sky.ts';
import { t } from '../ui/strings.ts';
import { airCylinder, arcaSpur, shelves } from '../world/ArcaSpur.ts';
import { Arca7Site } from '../world/Arca7Site.ts';
import { type CargoLayout, cargoColliders, cargoLayout, loosePropDefs, mesaCameraCollider, type MesaLayout, mesaLayout } from '../world/arca7Layout.ts';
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
import type { GameConfig } from './gameConfig.ts';

/**
 * The crater as a place (US-02: moved out of Game.ts): sky and set pieces,
 * terrain and rocks, the starter base, the wreck, the ARCA-7 site, loose
 * props, and the colliders of all of it. Built once and added to the scene;
 * the gameplay systems get the parts they need from here.
 */
export class CraterWorld {
  readonly lighting: Lighting;
  readonly sky: Group;
  readonly earth: BrokenEarth;
  readonly crashSite: CrashSiteView;
  readonly spur = arcaSpur();
  readonly base: StarterBase;
  readonly wreck: Wreck;
  readonly site: Arca7Site;
  readonly props: LooseProps;
  readonly propsView: LoosePropsView;
  readonly colliders: ColliderSet;
  readonly rockPusher: RockPusher;
  readonly rings: ShockRings;
  readonly dust: DustSystem;
  readonly footprints: Footprints;
  readonly mesa: MesaLayout;
  readonly cargo: CargoLayout;

  constructor(scene: Scene, config: GameConfig) {
    // Sky and set pieces
    this.lighting = new Lighting(scene, config, EARTH_DIRECTION);
    this.sky = createSky(config.sky.starCount, config.sky.radius, this.lighting.sunDirection);
    this.earth = new BrokenEarth(config.sky.radius * 0.85);
    this.sky.add(this.earth.root);
    this.crashSite = new CrashSiteView();
    scene.add(this.sky, this.crashSite.root, this.spur.root);

    // What collides in the crater
    const {x:tx,z:tz} = leonovTank;
    const refill = airCylinder('leonov-tank',tx,terrainHeight(tx,tz),tz);
    scene.add(refill.root);
    const rocks = createRocks();
    const wreckSections = resolveWreckSections();
    this.cargo = cargoLayout();
    this.mesa = mesaLayout();
    const statics = [
      ...rockColliders(rocks),
      this.spur.solid, refill.solid,
      ...this.spur.rocks,
      ...baseColliders(),
      ...wreckColliders(wreckSections),
      ...cargoColliders(this.cargo),
      ...FindsView.colliders(),
      ...podColliders(podLayout()),
      ...CrashSiteView.colliders(),
    ];
    const columns = [this.mesa, ...shelves, leonov];
    this.props = new LooseProps([...loosePropDefs(), podLayout().slab], terrainHeight, statics, columns, worldData.boundsRadius);
    this.colliders = new ColliderSet(statics, this.props.colliders(), [mesaCameraCollider(this.mesa), ...this.spur.camera], columns);
    const rocksMesh = createRocksMesh(rocks);
    this.rockPusher = new RockPusher(rocks, rocksMesh, this.colliders, terrainHeight);

    // What you see
    this.base = new StarterBase();
    this.wreck = new Wreck(wreckSections);
    this.site = new Arca7Site(this.cargo, this.mesa, t('bayScratch'));
    this.propsView = new LoosePropsView(this.props.props);
    this.rings = new ShockRings(scene);
    this.dust = new DustSystem(700, terrainHeight);
    const bootPrint = bootPrintTexture();
    this.footprints = new Footprints(300, bootPrint, terrainHeight);
    scene.add(createTerrainMesh(), rocksMesh, this.base.root, this.wreck.root, this.site.root, this.propsView.root);
    scene.add(this.dust.points, this.footprints.mesh, new Storytelling(bootPrint, treadTexture()).root);
  }
}
