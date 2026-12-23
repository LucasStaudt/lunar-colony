/**
 * Handcrafted layout of the starting region. Pure data: no Three.js here.
 * The whole playable area sits inside a large "home" crater. The starter
 * base is on the south side; the crashed transport lies to the north-west.
 */

export interface CraterDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** Depth of the bowl below the surrounding surface. */
  depth: number;
  /** Height of the raised rim. */
  rim: number;
  /**
   * Proper name, as real lunar craters are named: homages to astronauts
   * (proper nouns, not translated).
   */
  name?: string;
}

export interface RockDef {
  id: string;
  x: number;
  z: number;
  radius: number;
}

/** Circular area kept free of scattered rocks. */
export interface ClearZone {
  x: number;
  z: number;
  radius: number;
}

export type PointOfInterestKind = 'base' | 'wreck';

export interface PointOfInterestDef {
  id: string;
  kind: PointOfInterestKind;
  x: number;
  z: number;
}

export const worldData = {
  /** Player cannot leave this horizontal radius (just inside the home crater rim)… */
  boundsRadius: 62,
  /** …until the Komarov Pass is open (M10): then the outer plains up to here. */
  outerBoundsRadius: 235,
  horizonRadius: 360,
  /** Terrain mesh side length; the area beyond the outer bounds is scenery (hills). */
  terrainSize: 858,
  terrainSegments: 660,
  /** Horizon hills start rising here (outside every playable area). */
  hillsStart: 352,

  /**
   * Komarov Pass (M10): a notch in the north rim of the home crater, the way
   * Guga and Lucia left. A rockslide plugs it until the upgraded Pulsador
   * knocks it loose. `dirX/dirZ` point from the crater centre outwards.
   * The slide sits just past `boundsRadius` and fills the groove wall to
   * wall: closed, you can touch its face but there is no way round or over.
   */
  pass: { dirX: -0.15, dirZ: -0.989, inner: 44, outer: 86, width: 7, slideAt: 63.5 },

  /**
   * Chawla station (M11): a small survey outpost north of the pass, where
   * Guga and Lucia are shut in. Its three power cells were thrown out
   * when the antenna fell; `onRoof` sits on the module's flat roof.
   */
  /**
   * M12, the LUNA-3 signal: two high points where the beacon is measured
   * (Chawla's roof and the Glenn crater rim), then the LUNA-3 habitation
   * module that tore off in the crash, far to the east, with Anne inside and
   * two oxygen cylinders thrown out on the way down (one on a boulder top).
   */
  luna3: {
    survey: [
      { id: 'survey-chawla', onChawlaRoof: true, x: -29.2, z: -131.2, flag: 'flag-survey-chawla' },
      { id: 'survey-glenn', x: 96, z: -26.5, flag: 'flag-survey-glenn' },
    ],
    module: { x: 124, z: 58 },
    boulder: { x: 108, z: 44, radius: 2.6, height: 3.4 },
    oxygen: [
      { id: 'oxygen-1', x: 112, z: 63, flag: 'flag-oxygen-1' },
      { id: 'oxygen-2', onBoulder: true, x: 108, z: 44, flag: 'flag-oxygen-2' },
    ],
  },

  /**
   * The Base Collins rover: its tracks leave the base east, over the crater
   * rim; it rolled down the outer slope and lost a wheel. Reachable once the
   * Komarov pass opens.
   */
  rover: { x: 92, z: -8 },

  chawla: {
    x: -30,
    z: -132,
    radius: 3.2,
    height: 3.3,
    cells: [
      { id: 'cell-chawla-1', x: -14, z: -121, flag: 'flag-chawla-cell-1' },
      { id: 'cell-chawla-2', x: -12, z: -146, flag: 'flag-chawla-cell-2' },
      { id: 'cell-chawla-3', onRoof: true, x: -30.8, z: -132.6, flag: 'flag-chawla-cell-3' },
    ],
  },

  craters: [
    { id: 'crater-home', x: 0, z: 0, radius: 58, depth: 3, rim: 6, name: 'Gagarin' },
    { id: 'crater-a', x: -16, z: -6, radius: 6, depth: 1.4, rim: 0.7, name: 'Ochoa' },
    { id: 'crater-b', x: 24, z: -20, radius: 10, depth: 2.2, rim: 1.1, name: 'Armstrong' },
    { id: 'crater-c', x: 22, z: 24, radius: 5, depth: 1.0, rim: 0.5, name: 'Meir' },
    { id: 'crater-d', x: -30, z: 20, radius: 8, depth: 1.8, rim: 0.9, name: 'Aldrin' },
    { id: 'crater-f', x: 36, z: 4, radius: 3.5, depth: 0.7, rim: 0.35, name: 'Jemison' },
    { id: 'crater-g', x: -2, z: 40, radius: 6, depth: 1.3, rim: 0.6, name: 'Pontes' },
    // Outer plains (beyond the Komarov Pass).
    { id: 'crater-o1', x: 40, z: -112, radius: 16, depth: 3, rim: 1.6, name: 'Lovell' },
    { id: 'crater-o2', x: -62, z: -104, radius: 11, depth: 2.2, rim: 1.1, name: 'Mukai' },
    { id: 'crater-o3', x: 96, z: -40, radius: 13, depth: 2.6, rim: 1.3, name: 'Glenn' },
    { id: 'crater-o4', x: -104, z: 30, radius: 14, depth: 2.6, rim: 1.4, name: 'Shepard' },
    { id: 'crater-o5', x: 70, z: 96, radius: 12, depth: 2.4, rim: 1.2, name: 'Yaping' },
    { id: 'crater-echo1', x: 156, z: -76, radius: 19, depth: 3.8, rim: 1.6, name: 'Leonov' },
    { id: 'crater-echo2', x: 76, z: -184, radius: 24, depth: 5, rim: 2, name: 'Ride' },
    { id: 'crater-echo3', x: -66, z: -199, radius: 29, depth: 6, rim: 2.6, name: 'Tereshkova' },
    { id: 'crater-o6', x: -12, z: -146, radius: 8, depth: 1.6, rim: 0.8, name: 'Chawla' },
  ] satisfies CraterDef[],

  /** Starter base: a flattened pad with a damaged habitat. */
  base: {
    id: 'base-starter',
    x: 6,
    z: 13,
    /** Radius of the perfectly flat pad. */
    padRadius: 7,
    /** Extra distance over which terrain blends back to natural height. */
    blendRadius: 5,
    /** Yaw (radians) of the base layout; the door faces the wreck. */
    yaw: -2.6,
  },

  /** Crashed evacuation transport and the trench it dug on impact. */
  wreck: {
    id: 'wreck-transport-01',
    x: -26,
    z: -38,
    /** Direction of travel when it crashed (yaw, radians). */
    heading: -2.25,
    trenchLength: 34,
    trenchWidth: 4.5,
    trenchDepth: 1.3,
  },

  pointsOfInterest: [
    { id: 'poi-base-starter', kind: 'base', x: 6, z: 13 },
    { id: 'poi-wreck-transport-01', kind: 'wreck', x: -26, z: -38 },
  ] satisfies PointOfInterestDef[],

  /**
   * Collectible scrap around the crash site, in wreck-local coordinates:
   * `along` the crash heading (negative = back along the trench), `side` to the right.
   */
  scrapNodes: [
    { id: 'node-scrap-01', along: -16, side: 3.2, quantity: 2 },
    { id: 'node-scrap-02', along: -21, side: -3.6, quantity: 3 },
    { id: 'node-scrap-03', along: -26.5, side: 2.4, quantity: 2 },
    { id: 'node-scrap-04', along: -4, side: 6.5, quantity: 3 },
    { id: 'node-scrap-05', along: 5, side: -5.5, quantity: 2 },
    { id: 'node-scrap-06', along: -31, side: -2.2, quantity: 3 },
  ],

  /** Regolith deposits. The first one is close to the base to teach collecting. */
  regolithNodes: [
    { id: 'node-regolith-01', x: 13.5, z: 6, quantity: 3 },
    { id: 'node-regolith-02', x: -13, z: 9, quantity: 3 },
    { id: 'node-regolith-03', x: 19, z: -9, quantity: 3 },
    { id: 'node-regolith-04', x: -31, z: -2, quantity: 3 },
    { id: 'node-regolith-05', x: 9, z: -29, quantity: 3 },
    // Outer plains (M12b): enough for the greenhouse and more, beyond the crater.
    { id: 'node-regolith-06', x: -40, z: -92, quantity: 3 },
    { id: 'node-regolith-07', x: 42, z: -84, quantity: 3 },
    { id: 'node-regolith-08', x: 74, z: 28, quantity: 3 },
    { id: 'node-regolith-09', x: -62, z: 58, quantity: 3 },
    { id: 'node-regolith-10', x: 18, z: 112, quantity: 3 },
  ],

  /** Scrap away from the ARCA-7 (world coordinates): LUNA-3 debris and Chawla's yard. */
  outerScrapNodes: [
    { id: 'node-scrap-07', x: 117, z: 50, quantity: 3 },
    { id: 'node-scrap-08', x: 131, z: 66, quantity: 3 },
    { id: 'node-scrap-09', x: 112, z: 72, quantity: 2 },
    { id: 'node-scrap-10', x: -21, z: -141, quantity: 3 },
  ],

  /**
   * The player's own lander, LUNA-3, crashed south-east of the abandoned
   * Collins base. New games start here (opening sequence).
   */
  // Playtest 13/12: the player wakes beside the wreck, not with it between
  // them and the Earth (it hid the Earth and pushed the camera in).
  crashSite: { x: 16, z: 34, yaw: 2.4, wakeX: 19.9, wakeZ: 31.6 },

  /** Night flower on the highest peak of Gagarin's western rim, out of the base's way. */
  moonflower: { x: -56, z: -14 },

  /** M7: escape pod next to the red beacon on the east plateau. */
  pod: { id: 'escape-pod', x: 47.2, z: -3.6 },

  /**
   * Optional finds (M6): small handmade discoveries the scanner points at.
   * Each sets `flag` when examined and adds journal pages.
   */
  finds: [
    { id: 'find-probe', kind: 'probe', x: 24, z: -20, yaw: 0.7, flag: 'flag-find-probe' },
    { id: 'find-supply', kind: 'supply', x: -29, z: 21, yaw: -0.4, flag: 'flag-find-supply', reward: { itemId: 'item-scrap', quantity: 3 } },
    { id: 'find-marker', kind: 'marker', x: -44, z: 32, yaw: 2.2, flag: 'flag-find-marker' },
    // Beyond the Komarov Pass: Guga and Lucia's trail (M10).
    { id: 'find-camp', kind: 'marker', text: 'camp', x: -16, z: -100, yaw: 0.4, flag: 'flag-find-camp' },
    { id: 'find-cache', kind: 'supply', text: 'cache', x: 22, z: -128, yaw: -0.8, flag: 'flag-find-cache', reward: { itemId: 'item-scrap', quantity: 4 } },
  ],

  /**
   * Build pads (anchors) around the base. `yaw` is the default facing of a
   * building placed there; players can rotate in 90° steps.
   */
  buildPads: [
    { id: 'pad-relay-01', x: 14.5, z: 15, radius: 1.6, yaw: 0 },
    { id: 'pad-relay-02', x: -1.5, z: 20.5, radius: 1.6, yaw: 0 },
    // M12b: the greenhouse goes here, south of the habitat (front faces the base door).
    { id: 'pad-colony-03', x: -1, z: 5, radius: 1.6, yaw: 0.6 },
    // The canteen: north-east of the habitat, between the two relay pads (no rocks there).
    { id: 'pad-colony-04', x: 7.5, z: 25, radius: 1.6, yaw: Math.PI },
  ],

  /**
   * ARCA-7 story beats (M5), in wreck-local coordinates (`along` the crash
   * heading, `side` to the right):
   *  - the cargo container thrown clear of the hull (holds the Pulsador);
   *  - a steep rock mesa only reachable with a pulse-jump (holds the recorder);
   *  - the escape-pod beacon on the east plateau (M7 hook), in world coords.
   */
  arca7: {
    cargo: { id: 'arca7-cargo', along: -9, side: -5.5, length: 3.2, width: 2.2, height: 2.3 },
    mesa: { id: 'arca7-mesa', along: 2, side: -10.5, radius: 3, heightAboveGround: 4.5 },
    podBeacon: { id: 'pod-beacon-east', x: 50, z: -6 },
  },

  /** Loose cargo that the Pulsador can push (dynamic props, stable ids). */
  looseProps: [
    { id: 'prop-crate-01', along: -11.5, side: -3.2, radius: 0.5 },
    { id: 'prop-crate-02', along: -12.3, side: -7.4, radius: 0.42 },
    { id: 'prop-crate-03', along: -6.2, side: -7.8, radius: 0.55 },
    { id: 'prop-drum-04', along: -13.5, side: -5.2, radius: 0.38 },
    // Clear of the fallen solar panel and of Cado's path to his spot.
    { id: 'prop-crate-05', worldX: 14.5, worldZ: 8, radius: 0.45 },
    // Thrown out of the ARCA-7 hold on the way down: pressure bottles still full,
    // two of them side by side, and a spill of crates on the way to the capsule.
    { id: 'prop-tank-01', worldX: -8.6, worldZ: -31.4, radius: 0.42, gas: 2.6 },
    { id: 'prop-tank-02', worldX: -7.2, worldZ: -30.2, radius: 0.42, gas: 2.2 },
    { id: 'prop-tank-03', worldX: 0, worldZ: -26.6, radius: 0.42, gas: 3 },
    { id: 'prop-tank-04', worldX: 8.4, worldZ: -25.6, radius: 0.42, gas: 2.4 },
    { id: 'prop-tank-05', worldX: 29.6, worldZ: -15.4, radius: 0.42, gas: 2.8 },
    { id: 'prop-crate-06', worldX: 14.6, worldZ: -22.2, radius: 0.4 },
    { id: 'prop-crate-07', worldX: 15.4, worldZ: -21, radius: 0.46 },
    { id: 'prop-crate-08', worldX: 15.9, worldZ: -22.3, radius: 0.38 },
    { id: 'prop-crate-09', worldX: 16.7, worldZ: -21.2, radius: 0.42 },
  ],

  /** Landmark boulders placed by hand. */
  landmarkRocks: [
    { id: 'rock-landmark-01', x: -9, z: -2, radius: 2.4 },
    { id: 'rock-landmark-02', x: 17, z: 4, radius: 1.8 },
    { id: 'rock-landmark-03', x: 30, z: -6, radius: 3.2 },
    { id: 'rock-landmark-04', x: -38, z: -14, radius: 2.8 },
    { id: 'rock-landmark-05', x: 4, z: -18, radius: 1.4 },
  ] satisfies RockDef[],

  /** Small scattered rocks: deterministic, generated from a fixed seed. */
  scatter: {
    seed: 4242,
    count: 45,
    minRadius: 0.25,
    maxRadius: 0.9,
    clearZones: [
      { x: 6, z: 13, radius: 13 },
      { x: 14.5, z: 15, radius: 4 },
      { x: -1.5, z: 20.5, radius: 4 },
      { x: 2, z: 5, radius: 5 },
      { x: -26, z: -38, radius: 14 },
      { x: -12, z: -27, radius: 9 },
      { x: 13.5, z: 6, radius: 3 },
      { x: -9, z: 9, radius: 3 },
      { x: -13, z: 9, radius: 3 },
      { x: 19, z: -9, radius: 3 },
      { x: -31, z: -2, radius: 3 },
      { x: 9, z: -29, radius: 3 },
    ] satisfies ClearZone[],
  },

  /** Rocks on the outer plains (separate seed: the crater's rocks stay put). */
  outerScatter: {
    seed: 9191,
    count: 165,
    minRadius: 0.3,
    maxRadius: 1.4,
    /** Distance band from the crater centre. */
    from: 74,
    to: 228,
    clearZones: [
      { x: 0, z: 236, radius: 14 },
      { x: 0, z: -236, radius: 14 },
      { x: 244, z: 0, radius: 8 },
      { x: -244, z: 0, radius: 8 },
       { x: 110, z: 155, radius: 32 },
      { x: 140, z: 256, radius: 34 },
      { x: -145, z: -256, radius: 34 },
      { x: 70, z: 96, radius: 11 },
      { x: 96, z: -40, radius: 4 },
      { x: 40, z: -112, radius: 4 },
      { x: -62, z: -104, radius: 4 },
      { x: -147, z: 94, radius: 15 },
      { x: -120, z: 124, radius: 6 },
      { x: -95, z: 111, radius: 5 },
      { x: -104, z: 30, radius: 10 },
      { x: 156, z: -76, radius: 7 },
      { x: 76, z: -184, radius: 7 },
      { x: -66, z: -199, radius: 7 },
      { x: -16, z: -100, radius: 6 },
      { x: 22, z: -128, radius: 5 },
      { x: -30, z: -132, radius: 11 },
      { x: -14, z: -121, radius: 3 },
      { x: 124, z: 58, radius: 10 },
      { x: 108, z: 44, radius: 5 },
      { x: 112, z: 63, radius: 3 },
      { x: 96, z: -26.5, radius: 3 },
      // The Base Collins rover, stuck at the end of its tracks.
      { x: 92, z: -8, radius: 8 },
    ] satisfies ClearZone[],
  },
} as const;
