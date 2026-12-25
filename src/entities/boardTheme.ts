import type { Path, Point } from '../core/path';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import type { SpriteName } from './sprites';

// How a map's ground, road and scenery look. Drawing only: the rules never read it.

/**
 * Scenery drawn with shapes rather than a sprite: the sprites all stand on grass.
 * Snowy pines, rocks and drifts for the frozen pass; broken pillars, rubble and
 * braziers for the fallen citadel; glowing fissures, rock spires and ruined
 * banners for the heart of the abyss; wind ripples, cacti, bones and half-buried
 * ruins for the cursed dunes; dead trees, glowing mushrooms and roots for the
 * withered woods.
 */
export type DrawnShape =
  | 'pine'
  | 'rock'
  | 'drift'
  | 'pillar'
  | 'rubble'
  | 'brazier'
  | 'fissure'
  | 'spire'
  | 'banner'
  | 'ripple'
  | 'cactus'
  | 'bones'
  | 'buried'
  | 'deadTree'
  | 'glowshroom'
  | 'root';

interface DecorationBase {
  /** How often it is picked, against the others' weights. */
  weight: number;
  scale: number;
}

export type Decoration =
  | (DecorationBase & { kind: 'sprite'; sprite: SpriteName })
  | (DecorationBase & { kind: 'drawn'; shape: DrawnShape });

/** Something laid over the grass of the whole map: snow, ash. */
export interface GroundCover {
  color: number;
  /**
   * Small flecks scattered over it, so it does not look flat. `count` is for a
   * map the size of the screen; a larger world gets as many for each part of it.
   */
  flecks: readonly { color: number; alpha: number; count: number }[];
}

export interface BoardTheme {
  roadColor: number;
  roadEdgeColor: number;
  /** What is scattered off the road, the slots and the interface. */
  decorations: readonly Decoration[];
  /** What covers the grass, or null to leave it bare. */
  cover: GroundCover | null;
  /** Whether a paved plaza is drawn where roads meet, so they read as joining rather than tangling. */
  plazas: boolean;
}

/** The green fields most maps are played on. */
export const GRASS_THEME: BoardTheme = {
  roadColor: 0xe2a366,
  roadEdgeColor: 0x8a5a33,
  decorations: [
    { kind: 'sprite', sprite: 'grass-tuft', weight: 34, scale: 2 },
    { kind: 'sprite', sprite: 'grass-flowers', weight: 16, scale: 2 },
    { kind: 'sprite', sprite: 'tree-pine', weight: 16, scale: 2.5 },
    { kind: 'sprite', sprite: 'tree-round', weight: 14, scale: 2.5 },
    { kind: 'sprite', sprite: 'bush', weight: 10, scale: 2 },
    { kind: 'sprite', sprite: 'stones', weight: 6, scale: 2 },
    { kind: 'sprite', sprite: 'mushrooms', weight: 4, scale: 2 },
  ],
  cover: null,
  plazas: false,
};

/** A frozen mountain pass: snow, a road of packed ice, snowy pines, rocks and drifts. */
export const SNOW_THEME: BoardTheme = {
  roadColor: 0xa9c6dc,
  roadEdgeColor: 0x5b7a94,
  decorations: [
    { kind: 'drawn', shape: 'pine', weight: 34, scale: 1 },
    { kind: 'drawn', shape: 'pine', weight: 14, scale: 1.3 },
    { kind: 'drawn', shape: 'rock', weight: 20, scale: 1 },
    { kind: 'drawn', shape: 'drift', weight: 24, scale: 1 },
    { kind: 'sprite', sprite: 'tree-round', weight: 8, scale: 2.5 },
  ],
  cover: {
    color: 0xe8f0f7,
    flecks: [
      { color: 0xc6d6e6, alpha: 0.7, count: 700 },
      { color: 0xffffff, alpha: 0.9, count: 500 },
    ],
  },
  plazas: false,
};

/**
 * A fallen citadel: ash over scorched earth, a road of old grey stone paved
 * into plazas where the roads meet, broken pillars, rubble and braziers still
 * burning.
 */
export const CITADEL_THEME: BoardTheme = {
  roadColor: 0x8f8a80,
  roadEdgeColor: 0x4a4540,
  decorations: [
    { kind: 'drawn', shape: 'rubble', weight: 34, scale: 1 },
    { kind: 'drawn', shape: 'pillar', weight: 22, scale: 1 },
    { kind: 'drawn', shape: 'pillar', weight: 8, scale: 1.3 },
    { kind: 'drawn', shape: 'brazier', weight: 10, scale: 1 },
    { kind: 'drawn', shape: 'rubble', weight: 12, scale: 0.7 },
  ],
  cover: {
    color: 0x5d5853,
    flecks: [
      { color: 0x3e3a36, alpha: 0.8, count: 800 },
      { color: 0x7d776f, alpha: 0.7, count: 600 },
      // Embers still glowing in the ash.
      { color: 0xd2692a, alpha: 0.9, count: 60 },
    ],
  },
  plazas: true,
};

/**
 * The cursed dunes: bright sand rippled by the wind, a road of trodden earth
 * dark enough to stand out from it, cacti, bones and ruins the sand has half
 * swallowed.
 */
export const DUNES_THEME: BoardTheme = {
  roadColor: 0xb98a55,
  roadEdgeColor: 0x7a5530,
  decorations: [
    { kind: 'drawn', shape: 'ripple', weight: 44, scale: 1 },
    { kind: 'drawn', shape: 'ripple', weight: 16, scale: 1.5 },
    { kind: 'drawn', shape: 'cactus', weight: 18, scale: 1 },
    { kind: 'drawn', shape: 'cactus', weight: 6, scale: 1.3 },
    { kind: 'drawn', shape: 'bones', weight: 10, scale: 1 },
    { kind: 'drawn', shape: 'buried', weight: 12, scale: 1 },
  ],
  cover: {
    color: 0xe9cf94,
    flecks: [
      { color: 0xd4b475, alpha: 0.8, count: 700 },
      { color: 0xf7e6b8, alpha: 0.9, count: 500 },
    ],
  },
  plazas: false,
};

/** The colors of the scenery `DUNES_THEME` draws with shapes. */
export const DESERT_SCENERY = {
  shadow: 0xc7a567,
  crest: 0xf9ebc2,
  trough: 0xcfae6e,
  cactus: 0x4f8a4a,
  cactusLight: 0x74ad5e,
  cactusDark: 0x35663a,
  bloom: 0xe8628a,
  bone: 0xf6f0de,
  boneShade: 0xb9ab8a,
  stone: 0xc4a274,
  stoneLight: 0xe0c396,
  stoneDark: 0x8d6d47,
  water: 0x3fa9c4,
  waterLight: 0x9be4ee,
  reed: 0x5f9a4c,
} as const;

/**
 * The withered woods: dark teal moss under a dead forest, a pale road of
 * packed leaves that opens into a clearing where the two cross, bare trees,
 * mushrooms glowing in the gloom and roots breaking the ground.
 */
export const WOODS_THEME: BoardTheme = {
  roadColor: 0x86785c,
  roadEdgeColor: 0x2e2a24,
  decorations: [
    { kind: 'drawn', shape: 'deadTree', weight: 36, scale: 1 },
    { kind: 'drawn', shape: 'deadTree', weight: 14, scale: 1.4 },
    { kind: 'drawn', shape: 'glowshroom', weight: 20, scale: 1 },
    { kind: 'drawn', shape: 'root', weight: 24, scale: 1 },
  ],
  cover: {
    color: 0x24423f,
    flecks: [
      { color: 0x17302f, alpha: 0.9, count: 900 },
      { color: 0x35605a, alpha: 0.7, count: 600 },
      // Fallen leaves, and spores glowing in the moss.
      { color: 0x7a5a3a, alpha: 0.8, count: 120 },
      { color: 0x7df0d0, alpha: 0.8, count: 60 },
    ],
  },
  plazas: true,
};

/** The colors of the scenery `WOODS_THEME` draws with shapes. */
export const WITHERED_SCENERY = {
  shadow: 0x142625,
  bark: 0x6a5a52,
  barkLight: 0x8f7d70,
  barkDark: 0x3c322f,
  stem: 0xcfe8dc,
  cap: 0x4fe0c0,
  capLight: 0xc8fff0,
  glow: 0x4fe0c0,
  stone: 0x7d8a88,
  stoneLight: 0xa9b8b4,
  stoneDark: 0x48534f,
} as const;

/**
 * The heart of the abyss: cracked dark rock round the Horde's portal, a road
 * of black basalt paved into plazas where the roads meet, fissures glowing with
 * lava and violet light, jagged spires and the Horde's banners, torn.
 */
export const ABYSS_THEME: BoardTheme = {
  roadColor: 0x5a4f60,
  roadEdgeColor: 0x1c1722,
  decorations: [
    { kind: 'drawn', shape: 'fissure', weight: 30, scale: 1 },
    { kind: 'drawn', shape: 'fissure', weight: 10, scale: 1.5 },
    { kind: 'drawn', shape: 'spire', weight: 24, scale: 1 },
    { kind: 'drawn', shape: 'spire', weight: 8, scale: 1.4 },
    { kind: 'drawn', shape: 'banner', weight: 10, scale: 1 },
  ],
  cover: {
    color: 0x2e2833,
    flecks: [
      { color: 0x1a161e, alpha: 0.9, count: 900 },
      { color: 0x4a4250, alpha: 0.7, count: 500 },
      // Sparks of lava and of the portal's light in the cracks.
      { color: 0xff6a2a, alpha: 0.9, count: 70 },
      { color: 0xb27cff, alpha: 0.9, count: 70 },
    ],
  },
  plazas: true,
};

/** The colors of the scenery `ABYSS_THEME` draws with shapes. */
export const ABYSS_SCENERY = {
  shadow: 0x141017,
  rock: 0x3b3442,
  rockLight: 0x5a5162,
  rockDark: 0x221d27,
  lava: 0xff6a2a,
  lavaCore: 0xffd08a,
  violet: 0xa060ff,
  pole: 0x2a2026,
  cloth: 0x7a1f2a,
  clothDark: 0x4a1218,
} as const;

/** The colors of the ruins `CITADEL_THEME` draws with shapes. */
export const RUINED_SCENERY = {
  shadow: 0x2c2926,
  stone: 0x9b958b,
  stoneLight: 0xbdb7ab,
  stoneDark: 0x66615a,
  iron: 0x3a3634,
  flame: 0xff9a3c,
  flameCore: 0xffe08a,
  glow: 0xff7a2a,
} as const;

/** The colors of the scenery `SNOW_THEME` draws with shapes. */
export const SNOWY_SCENERY = {
  pineGreen: 0x2e5a48,
  pineShade: 0x22453a,
  bark: 0x5a3b26,
  snow: 0xf8fbff,
  snowShade: 0xc9d8e6,
  rock: 0x7d8a96,
  rockLight: 0x9aa7b3,
} as const;

/** Map ids that do not use the green fields. */
const THEMES: Readonly<Record<string, BoardTheme>> = {
  frozen_pass: SNOW_THEME,
  fallen_citadel: CITADEL_THEME,
  cursed_dunes: DUNES_THEME,
  withered_woods: WOODS_THEME,
  abyss_heart: ABYSS_THEME,
};

export function boardTheme(mapId: string): BoardTheme {
  return Object.hasOwn(THEMES, mapId) ? THEMES[mapId] : GRASS_THEME;
}

/** Scenery attempts on a map the size of the screen. */
const SCREEN_DECORATION_ATTEMPTS = 150;

/** How many times to try placing scenery: as many for each part of a larger world as on one screen. */
export function decorationAttempts(world: { width: number; height: number }): number {
  return Math.round(SCREEN_DECORATION_ATTEMPTS * screensIn(world));
}

/** How many of a cover's flecks a world of that size gets: as many for each part of it as one screen. */
export function fleckCount(count: number, world: { width: number; height: number }): number {
  return Math.round(count * screensIn(world));
}

/** How many screens' worth of area a world covers: 1 for a map the size of the screen. */
function screensIn(world: { width: number; height: number }): number {
  return (world.width * world.height) / (GAME_WIDTH * GAME_HEIGHT);
}

/**
 * Where roads meet: for each pair of roads, the first point of one that the
 * other also passes through. Each spot once, in the order the roads list them.
 */
export function roadJunctions(paths: readonly Path[]): Point[] {
  const junctions: Point[] = [];
  for (let a = 0; a < paths.length; a++) {
    for (let b = a + 1; b < paths.length; b++) {
      const shared = paths[a].points.find((p) => paths[b].points.some((q) => q.x === p.x && q.y === p.y));
      if (shared && !junctions.some((j) => j.x === shared.x && j.y === shared.y)) junctions.push({ x: shared.x, y: shared.y });
    }
  }
  return junctions;
}
