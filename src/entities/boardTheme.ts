import type { SpriteName } from './sprites';

// How a map's ground, road and scenery look. Drawing only: the rules never read it.

/** Scenery drawn with shapes rather than a sprite: the sprites all stand on grass. */
export type DrawnShape = 'pine' | 'rock' | 'drift';

interface DecorationBase {
  /** How often it is picked, against the others' weights. */
  weight: number;
  scale: number;
}

export type Decoration =
  | (DecorationBase & { kind: 'sprite'; sprite: SpriteName })
  | (DecorationBase & { kind: 'drawn'; shape: DrawnShape });

export interface SnowCover {
  /** The snow itself, laid over the whole map. */
  color: number;
  /** Small flecks of shade and glitter scattered over it, so it does not look flat. */
  flecks: readonly { color: number; alpha: number; count: number }[];
}

export interface BoardTheme {
  roadColor: number;
  roadEdgeColor: number;
  /** What is scattered off the road, the slots and the interface. */
  decorations: readonly Decoration[];
  /** Snow over the grass, or null to leave the grass bare. */
  snow: SnowCover | null;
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
  snow: null,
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
  snow: {
    color: 0xe8f0f7,
    flecks: [
      { color: 0xc6d6e6, alpha: 0.7, count: 700 },
      { color: 0xffffff, alpha: 0.9, count: 500 },
    ],
  },
};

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
};

export function boardTheme(mapId: string): BoardTheme {
  return Object.hasOwn(THEMES, mapId) ? THEMES[mapId] : GRASS_THEME;
}
