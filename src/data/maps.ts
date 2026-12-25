import { createPath } from '../core/path';
import { TICKS_PER_SECOND, type Level } from '../core/simulation';
import type { EndlessGroup } from '../core/waves';
import {
  abyssHeartEndless,
  abyssHeartWaves,
  cursedDunesEndless,
  cursedDunesWaves,
  fallenCitadelEndless,
  fallenCitadelWaves,
  fortressEndless,
  fortressWaves,
  frozenPassEndless,
  frozenPassWaves,
  swampEndless,
  swampWaves,
  witheredWoodsEndless,
  witheredWoodsWaves,
} from './mapWaves';
import { GAME_HEIGHT, GAME_WIDTH, sharedRules, standardWaves } from './rules';

export interface GameMap {
  /** Stable name used in saved progress and in the address bar. Never rename one. */
  id: string;
  /** Name shown to the player. */
  name: string;
  /** One line for the map picker. */
  blurb: string;
  /**
   * Its world is `level.width` by `level.height`: the screen's size unless the
   * map says otherwise, and then the view scrolls over it.
   */
  level: Level;
  /**
   * Groups this map adds to the shared endless schedule, such as enemies that
   * only it sends. Missing for none.
   */
  endlessExtras?: readonly EndlessGroup[];
  /**
   * Enemy health growth per wave in endless mode, when it has to be steeper
   * than the campaign's. Missing to keep the campaign's.
   */
  endlessHpGrowth?: number;
  /** The line under the title when its campaign is won, instead of the usual one. Missing for that. */
  endingLine?: string;
}

/** How far outside the world roads start and end, so enemies walk in and out of sight. */
const OFFSCREEN = 30;

/**
 * Where roads start and end, just outside a world of that size. Most maps are
 * played on a world the size of the screen; a larger one scrolls (see `ui/camera`).
 */
function offscreen(world: { width: number; height: number }) {
  return { left: -OFFSCREEN, right: world.width + OFFSCREEN, top: -OFFSCREEN, bottom: world.height + OFFSCREEN };
}

const { left: OFF_LEFT, right: OFF_RIGHT } = offscreen({ width: GAME_WIDTH, height: GAME_HEIGHT });

/** One winding road. The map the tutorial is played on. */
const meadow: GameMap = {
  id: 'meadow',
  name: 'Pradera',
  blurb: 'Los campos del reino: un solo camino, de curvas amplias.',
  level: {
    ...sharedRules,
    waves: standardWaves,
    paths: [
      createPath([
        { x: OFF_LEFT, y: 110 },
        { x: 250, y: 110 },
        { x: 250, y: 400 },
        { x: 520, y: 400 },
        { x: 520, y: 170 },
        { x: 780, y: 170 },
        { x: 780, y: 440 },
        { x: OFF_RIGHT, y: 440 },
      ]),
    ],
    heroes: [
      { type: 'warrior', x: 250, y: 300 },
      { type: 'archer', x: 345, y: 215 },
      { type: 'mage', x: 345, y: 355 },
      { type: 'support', x: 330, y: 285 },
    ],
    buildSlots: [
      { x: 120, y: 180 },
      { x: 325, y: 130 },
      { x: 440, y: 320 },
      { x: 385, y: 452 },
      { x: 600, y: 300 },
      { x: 650, y: 100 },
      { x: 700, y: 300 },
      { x: 860, y: 370 },
      // Blocked by rocks until the player pays to clear them.
      { x: 180, y: 330, clearCost: 150 },
      { x: 450, y: 240, clearCost: 200 },
      { x: 860, y: 250, clearCost: 250 },
      { x: 690, y: 390, clearCost: 300 },
    ],
  },
};

/** One road, entering from the right and folding back on itself. */
const canyon: GameMap = {
  id: 'canyon',
  name: 'Desfiladero',
  blurb: 'La Horda baja por la derecha y el paso se pliega sobre sí mismo.',
  level: {
    ...sharedRules,
    // Its long folds keep enemies under fire for longer, so they come tougher.
    waveHpGrowth: 0.04,
    waves: standardWaves,
    paths: [
      createPath([
        { x: OFF_RIGHT, y: 90 },
        { x: 700, y: 90 },
        { x: 700, y: 300 },
        { x: 420, y: 300 },
        { x: 420, y: 120 },
        { x: 180, y: 120 },
        { x: 180, y: 430 },
        { x: OFF_LEFT, y: 430 },
      ]),
    ],
    heroes: [
      { type: 'warrior', x: 700, y: 200 },
      { type: 'archer', x: 775, y: 200 },
      { type: 'mage', x: 640, y: 255 },
      { type: 'support', x: 765, y: 285 },
    ],
    buildSlots: [
      { x: 840, y: 160 },
      { x: 620, y: 190 },
      { x: 500, y: 205 },
      { x: 560, y: 380 },
      { x: 300, y: 200 },
      { x: 260, y: 330 },
      { x: 90, y: 330 },
      { x: 780, y: 380 },
      // Blocked by rocks until the player pays to clear them.
      { x: 110, y: 200, clearCost: 150 },
      { x: 400, y: 375, clearCost: 200 },
      { x: 640, y: 370, clearCost: 250 },
      { x: 240, y: 260, clearCost: 300 },
    ],
  },
};

// The two roads of the crossroads meet at (330, 320) and share the rest of the way.
const SHARED_STRETCH = [
  { x: 330, y: 320 },
  { x: 620, y: 320 },
  { x: 620, y: 150 },
  { x: 820, y: 150 },
  { x: 820, y: 400 },
  { x: OFF_RIGHT, y: 400 },
];

/** Two entrances that merge. Wave groups alternate between them. */
const crossroads: GameMap = {
  id: 'crossroads',
  name: 'Encrucijada',
  blurb: 'La Horda llega por dos caminos que se unen: reparte la defensa.',
  level: {
    ...sharedRules,
    waves: standardWaves.map((wave) => wave.map((group, index) => ({ ...group, path: index % 2 }))),
    paths: [
      createPath([{ x: OFF_LEFT, y: 140 }, { x: 330, y: 140 }, ...SHARED_STRETCH]),
      createPath([
        { x: OFF_LEFT, y: 430 },
        { x: 160, y: 430 },
        { x: 160, y: 320 },
        ...SHARED_STRETCH,
      ]),
    ],
    heroes: [
      { type: 'warrior', x: 450, y: 320 },
      { type: 'archer', x: 410, y: 395 },
      { type: 'mage', x: 570, y: 270 },
      { type: 'support', x: 495, y: 268 },
    ],
    buildSlots: [
      { x: 200, y: 220 },
      { x: 420, y: 230 },
      { x: 250, y: 400 },
      { x: 90, y: 330 },
      { x: 530, y: 220 },
      { x: 480, y: 400 },
      { x: 720, y: 250 },
      { x: 900, y: 300 },
      // Blocked by rocks until the player pays to clear them.
      { x: 90, y: 220, clearCost: 150 },
      { x: 255, y: 262, clearCost: 200 },
      { x: 700, y: 100, clearCost: 250 },
      { x: 880, y: 220, clearCost: 300 },
    ],
  },
};

/**
 * One long road in three horizontal runs, so towers between two runs reach both.
 * The first map with branches, skeletons and shamans.
 */
const swamp: GameMap = {
  id: 'swamp',
  name: 'Pantano',
  blurb: 'Un camino largo entre aguas muertas: esqueletos que se levantan y chamanes que curan.',
  endlessExtras: swampEndless,
  // Specialized towers outlast the campaign's growth: endless grows steeper here.
  endlessHpGrowth: 0.085,
  level: {
    ...sharedRules,
    towerBranches: true,
    // Its long road keeps enemies under fire for longer, so they come tougher.
    waveHpGrowth: 0.0675,
    waves: swampWaves,
    paths: [
      createPath([
        { x: OFF_LEFT, y: 110 },
        { x: 700, y: 110 },
        { x: 700, y: 270 },
        { x: 180, y: 270 },
        { x: 180, y: 430 },
        { x: OFF_RIGHT, y: 430 },
      ]),
    ],
    heroes: [
      { type: 'warrior', x: 450, y: 270 },
      { type: 'archer', x: 470, y: 205 },
      { type: 'mage', x: 420, y: 330 },
      { type: 'support', x: 380, y: 300 },
    ],
    buildSlots: [
      { x: 380, y: 190 },
      { x: 200, y: 190 },
      { x: 560, y: 190 },
      { x: 300, y: 350 },
      { x: 780, y: 200 },
      { x: 520, y: 350 },
      { x: 720, y: 350 },
      { x: 880, y: 340 },
      // Blocked by rocks until the player pays to clear them.
      { x: 90, y: 350, clearCost: 150 },
      { x: 100, y: 190, clearCost: 200 },
      { x: 620, y: 350, clearCost: 250 },
      { x: 290, y: 190, clearCost: 300 },
    ],
  },
};

// The fortress's two gates open on the same road across the top, one from each
// side. Both roads meet at (480, 120) and share the rest of the way.
const INNER_ROAD = [
  { x: 480, y: 120 },
  { x: 480, y: 290 },
  { x: 240, y: 290 },
  { x: 240, y: 430 },
  { x: OFF_RIGHT, y: 430 },
];

/** Two gates, west and east, whose roads meet before the walls. Every new enemy. */
const fortress: GameMap = {
  id: 'fortress',
  name: 'Fortaleza',
  blurb: 'El último bastión: dos puertas, al oeste y al este, y la Horda entera ante la muralla.',
  endlessExtras: fortressEndless,
  endlessHpGrowth: 0.0425,
  level: {
    ...sharedRules,
    towerBranches: true,
    // Two gates to cover from the first wave: enough for a tower at each.
    startingGold: 160,
    waves: fortressWaves,
    paths: [
      createPath([{ x: OFF_LEFT, y: 120 }, ...INNER_ROAD]),
      createPath([{ x: OFF_RIGHT, y: 120 }, ...INNER_ROAD]),
    ],
    heroes: [
      { type: 'warrior', x: 480, y: 200 },
      { type: 'archer', x: 520, y: 255 },
      { type: 'mage', x: 420, y: 330 },
      { type: 'support', x: 540, y: 300 },
    ],
    buildSlots: [
      { x: 400, y: 205 },
      { x: 160, y: 200 },
      { x: 800, y: 200 },
      { x: 560, y: 205 },
      { x: 620, y: 340 },
      { x: 330, y: 360 },
      { x: 800, y: 340 },
      { x: 150, y: 350 },
      // Blocked by rocks until the player pays to clear them.
      { x: 280, y: 205, clearCost: 150 },
      { x: 680, y: 270, clearCost: 200 },
      { x: 480, y: 360, clearCost: 250 },
      { x: 890, y: 210, clearCost: 300 },
    ],
  },
};

/**
 * One road that coils around the middle of the map: in along the top, down the
 * east side, back along the bottom and up the west side, then out to the west.
 * Towers in the middle reach it on every side. Ghosts and berserkers.
 */
const frozenPass: GameMap = {
  id: 'frozen_pass',
  name: 'Paso Helado',
  blurb: 'Un paso de montaña que se enrosca sobre sí mismo: fantasmas que solo la magia revela y berserkers furiosos.',
  endlessExtras: frozenPassEndless,
  endlessHpGrowth: 0.039,
  level: {
    ...sharedRules,
    towerBranches: true,
    // Its short road leaves little time to earn before the first crowds.
    startingGold: 150,
    // The coil keeps enemies under fire from the middle on every side, so they come tougher.
    waveHpGrowth: 0.037,
    waves: frozenPassWaves,
    paths: [
      createPath([
        { x: OFF_LEFT, y: 140 },
        { x: 700, y: 140 },
        { x: 700, y: 410 },
        { x: 280, y: 410 },
        { x: 280, y: 270 },
        { x: OFF_LEFT, y: 270 },
      ]),
    ],
    heroes: [
      { type: 'warrior', x: 600, y: 410 },
      { type: 'archer', x: 640, y: 275 },
      // On the east side, where his magic shows ghosts to the towers in the middle.
      { type: 'mage', x: 700, y: 300 },
      { type: 'support', x: 480, y: 380 },
    ],
    buildSlots: [
      // The middle of the coil.
      { x: 380, y: 200 },
      { x: 580, y: 200 },
      { x: 380, y: 350 },
      { x: 580, y: 350 },
      // Outside it, east and west.
      { x: 750, y: 215 },
      { x: 160, y: 205 },
      { x: 750, y: 335 },
      { x: 150, y: 360 },
      // Blocked by rocks until the player pays to clear them.
      { x: 745, y: 100, clearCost: 150 },
      { x: 60, y: 205, clearCost: 200 },
      { x: 230, y: 345, clearCost: 250 },
      // The very middle of the coil, the dearest.
      { x: 480, y: 275, clearCost: 300 },
    ],
  },
};

/** The fallen citadel's world: about twice the screen, the same shape. The view scrolls over it. */
const CITADEL_WORLD = { width: 1344, height: 756 };
const CITADEL_EDGE = offscreen(CITADEL_WORLD);

// Where the citadel's three roads meet: the plaza at the foot of the old keep.
// From there they go on as one, down and across the lower city to the exit.
const CITADEL_PLAZA = { x: 672, y: 300 };
const LOWER_CITY = [
  CITADEL_PLAZA,
  { x: 672, y: 470 },
  { x: 300, y: 470 },
  { x: 300, y: 640 },
  { x: 1044, y: 640 },
  { x: 1044, y: CITADEL_EDGE.bottom },
];

/**
 * A ruined citadel on a world larger than the screen: three gates, west, north
 * and east, whose roads meet at the plaza, and one long road from there through
 * the lower city. More slots than any map before it. Necromancers and saboteurs.
 */
const fallenCitadel: GameMap = {
  id: 'fallen_citadel',
  name: 'Ciudadela Caída',
  blurb: 'Tres puertas sobre una ciudadela en ruinas: nigromantes que alzan a los caídos y saboteadores que apagan las torres.',
  endlessExtras: fallenCitadelEndless,
  endlessHpGrowth: 0.035,
  level: {
    ...sharedRules,
    ...CITADEL_WORLD,
    towerBranches: true,
    // Three gates to cover from the first waves.
    startingGold: 180,
    waveHpGrowth: 0.034,
    waves: fallenCitadelWaves,
    paths: [
      // West gate.
      createPath([{ x: CITADEL_EDGE.left, y: 160 }, { x: 250, y: 160 }, { x: 250, y: 300 }, ...LOWER_CITY]),
      // North gate.
      createPath([{ x: 520, y: CITADEL_EDGE.top }, { x: 520, y: 150 }, { x: 672, y: 150 }, ...LOWER_CITY]),
      // East gate.
      createPath([{ x: CITADEL_EDGE.right, y: 160 }, { x: 1094, y: 160 }, { x: 1094, y: 300 }, ...LOWER_CITY]),
    ],
    heroes: [
      { type: 'warrior', x: 672, y: 420 },
      { type: 'archer', x: 500, y: 420 },
      { type: 'mage', x: 840, y: 420 },
      { type: 'support', x: 700, y: 520 },
    ],
    buildSlots: [
      // In the corners of the plaza, reaching every road that meets there, and
      // close enough to it for a saboteur passing by to reach them; and inside
      // the bends of the lower city, over its long stretches, which every enemy
      // walks whatever gate it came in by.
      { x: 610, y: 362 },
      { x: 650, y: 555 },
      { x: 480, y: 555 },
      { x: 734, y: 238 },
      { x: 610, y: 238 },
      { x: 820, y: 555 },
      { x: 380, y: 555 },
      { x: 734, y: 362 },
      // Further out: between the west road and the lower city, the east end of
      // the lower city, the east gate and the exit.
      { x: 400, y: 380 },
      { x: 944, y: 555 },
      { x: 1184, y: 240 },
      { x: 1120, y: 710 },
      // Blocked by rubble until the player pays to clear it, dearer each time.
      { x: 380, y: 230, clearCost: 150 },
      { x: 964, y: 230, clearCost: 200 },
      { x: 380, y: 705, clearCost: 250 },
      { x: 900, y: 705, clearCost: 300 },
      { x: 160, y: 240, clearCost: 350 },
      { x: 440, y: 90, clearCost: 400 },
    ],
  },
};

/** The largest worlds, about two and a half screens: the dunes, the woods and the heart of the abyss. The view scrolls over them. */
const LARGE_WORLD = { width: 1536, height: 864 };
const LARGE_EDGE = offscreen(LARGE_WORLD);

/** The towers the dunes and the woods offer besides the ones every map has. */
const NEW_TOWERS = ['fire', 'seismic'];

/** What every nest and shrine has in common. Where they stand, and how tough a nest is, is up to each map. */
const NEST = { kind: 'nest', enemy: 'hatchling', intervalTicks: 7 * TICKS_PER_SECOND, maxAlive: 3, fromWave: 5 } as const;
const SHRINE = { kind: 'shrine', radius: 100, healAmount: 8, intervalTicks: TICKS_PER_SECOND } as const;

// One road comes down from the north, winds west and back, and splits at a
// fork in the middle of the world. The west road mirrors the east one, so both
// are as long. Everything walks the first half; after the fork each tower
// covers one road, or stands between the two.
const DUNES_FORK = { x: 768, y: 450 };
const DUNES_TRUNK = [
  { x: 1040, y: LARGE_EDGE.top },
  { x: 1040, y: 140 },
  { x: 500, y: 140 },
  { x: 500, y: 300 },
  { x: DUNES_FORK.x, y: 300 },
  DUNES_FORK,
];

/** One entrance from the north, one road, and a fork: two roads to two exits, west and east. Sand worms and drummers. */
const cursedDunes: GameMap = {
  id: 'cursed_dunes',
  name: 'Dunas Malditas',
  blurb: 'Un camino que se parte en dos entre las dunas: gusanos que avanzan bajo la arena y tambores que apuran a la Horda.',
  endlessExtras: cursedDunesEndless,
  endlessHpGrowth: 0.033,
  level: {
    ...sharedRules,
    ...LARGE_WORLD,
    towerBranches: true,
    specialTowers: NEW_TOWERS,
    startingGold: 220,
    waveHpGrowth: 0.032,
    waves: cursedDunesWaves,
    paths: [
      // West.
      createPath([
        ...DUNES_TRUNK,
        { x: 450, y: 450 },
        { x: 450, y: 590 },
        { x: 640, y: 590 },
        { x: 640, y: 740 },
        { x: LARGE_EDGE.left, y: 740 },
      ]),
      // East.
      createPath([
        ...DUNES_TRUNK,
        { x: 1086, y: 450 },
        { x: 1086, y: 590 },
        { x: 896, y: 590 },
        { x: 896, y: 740 },
        { x: LARGE_EDGE.right, y: 740 },
      ]),
    ],
    heroes: [
      // At the fork, which everything walks through, and around it.
      { type: 'warrior', x: DUNES_FORK.x, y: DUNES_FORK.y },
      { type: 'archer', x: DUNES_FORK.x, y: 590 },
      { type: 'mage', x: DUNES_FORK.x, y: 300 },
      { type: 'support', x: 640, y: DUNES_FORK.y },
    ],
    buildSlots: [
      // Over the road before the fork and the fork itself, and beside and
      // between the two roads after it.
      { x: 700, y: 380 },
      { x: 640, y: 220 },
      { x: 836, y: 380 },
      { x: 768, y: 520 },
      { x: 560, y: 520 },
      { x: 976, y: 520 },
      { x: 768, y: 660 },
      { x: 740, y: 220 },
      // Further out: the last bends and exits of both roads, and the way in.
      { x: 540, y: 670 },
      { x: 996, y: 670 },
      { x: 420, y: 220 },
      { x: 900, y: 220 },
      { x: 300, y: 660 },
      { x: 1236, y: 660 },
      // Blocked by rubble until the player pays to clear it, dearer each time.
      { x: 380, y: 520, clearCost: 150 },
      { x: 1156, y: 520, clearCost: 200 },
      { x: 1120, y: 90, clearCost: 250 },
      { x: 600, y: 70, clearCost: 300 },
      { x: 160, y: 660, clearCost: 350 },
      { x: 1376, y: 660, clearCost: 400 },
    ],
    structures: [
      // An oasis a short walk from the fork.
      { ...SHRINE, look: 'oasis', x: 940, y: 330 },
      // Far from the fork, over the road's first bend: whoever goes to tear it
      // down leaves the crossing without a hero.
      { ...NEST, x: 320, y: 230, maxHp: 900, bounty: 150 },
    ],
  },
};

/** Where the two roads of the withered woods cross, each going straight on. */
const WOODS_CLEARING = { x: 768, y: 430 };

/** Two gates, west and north, whose roads cross at a clearing in the middle and leave by the east and the west. Trolls and witches. */
const witheredWoods: GameMap = {
  id: 'withered_woods',
  name: 'Bosque Marchito',
  blurb: 'Dos caminos que se cruzan en un claro del bosque muerto: troles que se curan solos y brujas que callan a los héroes.',
  endlessExtras: witheredWoodsEndless,
  endlessHpGrowth: 0.031,
  level: {
    ...sharedRules,
    ...LARGE_WORLD,
    towerBranches: true,
    specialTowers: NEW_TOWERS,
    // Two gates to hold from the first waves.
    startingGold: 360,
    waveHpGrowth: 0.026,
    waves: witheredWoodsWaves,
    paths: [
      // From the west gate, across the clearing, to the east.
      createPath([
        { x: LARGE_EDGE.left, y: 200 },
        { x: 310, y: 200 },
        { x: 310, y: WOODS_CLEARING.y },
        WOODS_CLEARING,
        { x: 1200, y: WOODS_CLEARING.y },
        { x: 1200, y: 620 },
        { x: 960, y: 620 },
        { x: 960, y: 770 },
        { x: LARGE_EDGE.right, y: 770 },
      ]),
      // From the north gate, across the clearing, to the west.
      createPath([
        { x: 1220, y: LARGE_EDGE.top },
        { x: 1220, y: 200 },
        { x: WOODS_CLEARING.x, y: 200 },
        WOODS_CLEARING,
        { x: WOODS_CLEARING.x, y: 700 },
        { x: 430, y: 700 },
        { x: 430, y: 575 },
        { x: LARGE_EDGE.left, y: 575 },
      ]),
    ],
    heroes: [
      // In the clearing, where both roads pass, and on its arms.
      { type: 'warrior', x: WOODS_CLEARING.x, y: WOODS_CLEARING.y },
      { type: 'archer', x: WOODS_CLEARING.x, y: 310 },
      { type: 'mage', x: WOODS_CLEARING.x, y: 550 },
      { type: 'support', x: 640, y: WOODS_CLEARING.y },
    ],
    buildSlots: [
      // In the four corners of the crossing, reaching both roads.
      { x: 688, y: 350 },
      { x: 848, y: 350 },
      { x: 688, y: 510 },
      { x: 848, y: 510 },
      // Along the arms of the crossing.
      { x: 860, y: 270 },
      { x: 560, y: 510 },
      { x: 980, y: 510 },
      { x: 660, y: 620 },
      // Further out: the bends each road takes before and after it.
      { x: 390, y: 330 },
      { x: 1110, y: 520 },
      { x: 1060, y: 690 },
      { x: 530, y: 630 },
      { x: 300, y: 640 },
      { x: 1300, y: 690 },
      // Blocked by fallen rock until the player pays to clear it, dearer each time.
      { x: 1130, y: 280, clearCost: 150 },
      { x: 860, y: 620, clearCost: 200 },
      { x: 400, y: 510, clearCost: 250 },
      { x: 980, y: 120, clearCost: 300 },
      { x: 160, y: 280, clearCost: 350 },
      { x: 160, y: 655, clearCost: 400 },
    ],
    structures: [
      // A ring of old stones a short walk west of the clearing.
      { ...SHRINE, look: 'stones', x: 540, y: 270 },
      // One nest over each road, near its gate.
      { ...NEST, x: 1350, y: 170, maxHp: 1000, bounty: 160 },
      { ...NEST, x: 180, y: 420, maxHp: 1000, bounty: 160 },
    ],
  },
};

/** The Horde's portal, a little above the middle of the world: the only road start inside a world. */
const ABYSS_PORTAL = { x: 768, y: 400 };

// Out of the portal the road runs north to a fork, where it splits west and
// east into two plazas beside it. From each plaza a road runs straight down
// past the portal, and turns out at the bottom to its own exit, so towers
// between the two reach both nearly all the way. The gates' roads come in low
// on the sides and wind up to the plazas, where they join the portal's.
// Everything west of the portal mirrors what is east of it.
/** How far west and east of the portal the two roads down run. */
const ABYSS_ROAD_OFFSET = 108;
const ABYSS_WEST_ROAD_X = ABYSS_PORTAL.x - ABYSS_ROAD_OFFSET;
const ABYSS_EAST_ROAD_X = ABYSS_PORTAL.x + ABYSS_ROAD_OFFSET;
/** The height of the fork and of the plazas beside it. */
const ABYSS_PLAZA_Y = 250;
/** Where the roads down turn out towards their exits. */
const ABYSS_TURN_Y = 760;
/** The height the gates' roads come in at. */
const ABYSS_GATE_Y = 700;
const ABYSS_FORK = { x: ABYSS_PORTAL.x, y: ABYSS_PLAZA_Y };
const WEST_DESCENT = [
  { x: ABYSS_WEST_ROAD_X, y: ABYSS_PLAZA_Y },
  { x: ABYSS_WEST_ROAD_X, y: ABYSS_TURN_Y },
  { x: 540, y: ABYSS_TURN_Y },
  { x: 540, y: LARGE_EDGE.bottom },
];
const EAST_DESCENT = [
  { x: ABYSS_EAST_ROAD_X, y: ABYSS_PLAZA_Y },
  { x: ABYSS_EAST_ROAD_X, y: ABYSS_TURN_Y },
  { x: 996, y: ABYSS_TURN_Y },
  { x: 996, y: LARGE_EDGE.bottom },
];

/**
 * The Horde's own portal, on one of the largest worlds: two roads out of the portal
 * near the middle fork west and east and run down either side of it to two
 * exits, and two gates low on the sides send roads winding up to join them.
 * The last map, where shield bearers and brood mothers first appear and the
 * Lord of the Portal waits at the end.
 */
const abyssHeart: GameMap = {
  id: 'abyss_heart',
  name: 'Corazón del Abismo',
  blurb: 'El portal de la Horda: portaescudos que protegen a los suyos, arañas madre que llenan el camino y el Señor del Portal al final.',
  endlessExtras: abyssHeartEndless,
  // The last map: winning it ends the story.
  endingLine: 'El portal se cierra. La Horda del Abismo no volverá.',
  endlessHpGrowth: 0.021,
  level: {
    ...sharedRules,
    ...LARGE_WORLD,
    towerBranches: true,
    // Two roads to hold, and a portal in the middle, from the first waves.
    startingGold: 450,
    waveHpGrowth: 0.02,
    waves: abyssHeartWaves,
    paths: [
      // Out of the portal, west.
      createPath([ABYSS_PORTAL, ABYSS_FORK, ...WEST_DESCENT]),
      // Out of the portal, east.
      createPath([ABYSS_PORTAL, ABYSS_FORK, ...EAST_DESCENT]),
      // West gate.
      createPath([
        { x: LARGE_EDGE.left, y: ABYSS_GATE_Y },
        { x: 320, y: ABYSS_GATE_Y },
        { x: 320, y: 420 },
        { x: 500, y: 420 },
        { x: 500, y: ABYSS_PLAZA_Y },
        ...WEST_DESCENT,
      ]),
      // East gate.
      createPath([
        { x: LARGE_EDGE.right, y: ABYSS_GATE_Y },
        { x: 1216, y: ABYSS_GATE_Y },
        { x: 1216, y: 420 },
        { x: 1036, y: 420 },
        { x: 1036, y: ABYSS_PLAZA_Y },
        ...EAST_DESCENT,
      ]),
    ],
    heroes: [
      // On the two roads down, where everything on each side walks, in reach
      // of the towers beside them.
      { type: 'warrior', x: ABYSS_WEST_ROAD_X, y: 450 },
      { type: 'support', x: ABYSS_WEST_ROAD_X, y: 600 },
      { type: 'archer', x: ABYSS_EAST_ROAD_X, y: 450 },
      // Between the two roads down, reaching both.
      { type: 'mage', x: ABYSS_PORTAL.x, y: 600 },
    ],
    buildSlots: [
      // Between each gate's road and the road down it joins, reaching both,
      // and under the portal, between the two roads down, reaching both.
      { x: 580, y: 340 },
      { x: 580, y: 520 },
      { x: 956, y: 520 },
      { x: 580, y: 680 },
      { x: 768, y: 520 },
      { x: 956, y: 340 },
      { x: 768, y: 680 },
      { x: 956, y: 680 },
      // Further out, along the gates' roads.
      { x: 410, y: 330 },
      { x: 1126, y: 330 },
      { x: 410, y: 560 },
      { x: 1126, y: 560 },
      { x: 200, y: 600 },
      { x: 1336, y: 600 },
      // Blocked by fallen rock until the player pays to clear it, dearer each time.
      { x: 768, y: 170, clearCost: 150 },
      { x: 600, y: 170, clearCost: 200 },
      { x: 936, y: 170, clearCost: 250 },
      { x: 768, y: 820, clearCost: 300 },
      { x: 240, y: 780, clearCost: 350 },
      { x: 1296, y: 780, clearCost: 400 },
    ],
  },
};

/** In the order they are played: winning one opens the next. */
export const MAPS: readonly GameMap[] = [
  meadow,
  canyon,
  crossroads,
  swamp,
  fortress,
  frozenPass,
  fallenCitadel,
  cursedDunes,
  witheredWoods,
  abyssHeart,
];

export const MAP_IDS: readonly string[] = MAPS.map((map) => map.id);

/**
 * Whether this version of the game has a map with that id. A shared game must
 * check it before building anything: `findMap` would quietly play another map.
 */
export function isKnownMap(id: string | null | undefined): boolean {
  return MAPS.some((map) => map.id === id);
}

/** The map with that id, or the first one when the id is unknown. */
export function findMap(id: string | null | undefined): GameMap {
  return MAPS.find((map) => map.id === id) ?? MAPS[0];
}
