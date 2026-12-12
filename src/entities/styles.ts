import type { CastEffectKind } from './abilityEffects';
import type { SpriteName } from './sprites';
import type { UnitName } from './units';

// How things look and what they are called on screen. No game rules here.

/**
 * The pixel font bundled with the game (`public/assets/fonts`), so text is the
 * same size on every machine. Loaded before the game starts (see `loadGameFont`).
 */
export const GAME_FONT_FAMILY = 'DotGothic16';

/**
 * Every text of the game. The system fonts after it draw the odd symbol it
 * lacks (the tick), and everything if it could not be loaded.
 */
export const FONT = `"${GAME_FONT_FAMILY}", system-ui, sans-serif`;

export const PATH_WIDTH = 46;
export const HERO_RADIUS = 15;
export const SLOT_RADIUS = 18;

/** The sprites are 16 px pixel art; these are how many times larger they are drawn. */
export const HERO_SCALE = 2;
export const TOWER_ICON_SCALE = 1.5;
export const GROUND_SCALE = 2;

/** How long a shot stays visible. */
export const SHOT_VISIBLE_TICKS = 6;

export const SHOT_COLOR = 0xfff3b0;
export const SPLASH_COLOR = 0xffb347;
export const SLOW_COLOR = 0x9be7ff;
export const STUN_COLOR = 0xffe066;
export const HEAL_COLOR = 0x7dff9b;
export const STORM_COLOR = 0xd980fa;
export const SELECTION_COLOR = 0xffe066;

/**
 * `radius` is the size of the enemy for rings and health bars, in map pixels.
 * Every enemy is drawn twice as large: the boss's art is already the biggest.
 */
export const ENEMY_STYLE: Record<string, { radius: number; sprite: UnitName; scale: number }> = {
  soldier: { radius: 13, sprite: 'enemy-soldier', scale: 2 },
  runner: { radius: 10, sprite: 'enemy-runner', scale: 2 },
  armored: { radius: 14, sprite: 'enemy-armored', scale: 2 },
  flyer: { radius: 11, sprite: 'enemy-flyer', scale: 2 },
  boss: { radius: 22, sprite: 'enemy-boss', scale: 2 },
  shaman: { radius: 13, sprite: 'enemy-shaman', scale: 2 },
  skeleton: { radius: 12, sprite: 'enemy-skeleton', scale: 2 },
  big_zombie: { radius: 21, sprite: 'enemy-big-zombie', scale: 2 },
  tiny_zombie: { radius: 9, sprite: 'enemy-tiny-zombie', scale: 2 },
  ogre: { radius: 21, sprite: 'enemy-ogre', scale: 2 },
};

/** Keys that trigger a hero's abilities, in the order the hero type lists them. */
export const ABILITY_KEYS = ['Q', 'W'];

/** The longest `shortName` a hero may have: it has to fit the hero bar at the bottom of the game. */
export const HERO_SHORT_NAME_MAX = 8;

export interface HeroStyle {
  color: number;
  sprite: UnitName;
  /** The hero's full name, where there is room for it: the menu. */
  name: string;
  /** What the hero is called where space is tight: the hero bar, the co-op lobby, notices. */
  shortName: string;
  /** What the hero does, shown next to the name so players know who to use where. */
  role: string;
  /** On-screen names, in the same order as the hero type's abilities. */
  abilities: string[];
  /** What each ability looks like when cast, in the same order. */
  effects: CastEffectKind[];
}

/**
 * Every hero's names and looks. The keys are the hero types' ids, which never
 * change: only what is shown does.
 */
export const HERO_STYLE: Record<string, HeroStyle> = {
  warrior: {
    color: 0xe8edf2,
    sprite: 'hero-warrior',
    name: 'Sir Bruno, el Escudo',
    shortName: 'Bruno',
    role: 'Guerrero',
    abilities: ['Golpe sísmico', 'Segundo aliento'],
    effects: ['quake', 'zone'],
  },
  archer: {
    color: 0x6fcf4a,
    sprite: 'hero-archer',
    name: 'Lira de los Robles',
    shortName: 'Lira',
    role: 'Arquera',
    abilities: ['Ráfaga', 'Tiro perforante'],
    effects: ['volley', 'pierce'],
  },
  mage: {
    color: 0xb37feb,
    sprite: 'hero-mage',
    name: 'Maese Orlan',
    shortName: 'Orlan',
    role: 'Mago',
    abilities: ['Meteoro', 'Tormenta arcana'],
    effects: ['meteor', 'zone'],
  },
  support: {
    color: 0x7ef0e0,
    sprite: 'hero-support',
    name: 'Grajo, el Sanador',
    shortName: 'Grajo',
    role: 'Soporte',
    abilities: ['Zona de hielo', 'Congelación'],
    effects: ['zone', 'freeze'],
  },
};

/** Lightning that jumps from one enemy to the next. */
export const LIGHTNING_COLOR = 0xd9c2ff;
/** How an enemy frozen by an ice tower is coloured. */
export const FROZEN_TINT = 0x7fd4ff;

/** The colour that marks a tower specialized into each branch: its badge and its banner (tools/tower-art.py). */
export const BRANCH_STYLE: Record<string, { color: number }> = {
  ballesta: { color: 0xf0c060 },
  lluvia: { color: 0x9be36b },
  mortero: { color: 0xe08a4a },
  bombarda: { color: 0xff6a4d },
  ventisca: { color: 0xd8f4ff },
  escarcha: { color: 0x6fd3ff },
  rayo: { color: 0xc9a6ff },
  desintegrar: { color: 0xff7ad9 },
};

/**
 * The stone tower at each level, the banner each branch flies over the biggest,
 * and the last level's taller tower with its own banners (see tools/tower-art.py).
 */
export const TOWER_SPRITES = [
  'tower-1',
  'tower-2',
  'tower-3',
  'tower-4',
  ...Object.keys(BRANCH_STYLE).flatMap((branch) => [`banner-${branch}`, `banner5-${branch}`]),
];

/** The towers are drawn this many times larger, like the units. */
export const TOWER_ART_SCALE = 2;
/** How far below the middle of its spot a tower stands: the bottom row of its art. */
export const TOWER_FOOT = 16;

/** The tower art for a level, and how high above the floor (in screen px) its kind's icon sits on the wall. */
export function towerArt(level: number, branch: string | null): { body: string; banner: string | null; iconRise: number } {
  // Level 5 (the second level of a branch) has a tower of its own: taller, with a keep and gold trim.
  if (level >= 4) {
    return { body: 'tower-4', banner: branch === null ? null : `banner5-${branch}`, iconRise: 10 * TOWER_ART_SCALE };
  }
  const body = level <= 0 ? 'tower-1' : level === 1 ? 'tower-2' : 'tower-3';
  // In art pixels: the middle of the front wall, under the battlement (and above the door at level 3).
  const rise = level <= 0 ? 8 : level === 1 ? 10 : 9;
  return { body, banner: branch === null ? null : `banner-${branch}`, iconRise: rise * TOWER_ART_SCALE };
}

/** `icon` sits on the front of the tower. */
export const TOWER_STYLE: Record<string, { name: string; icon: SpriteName }> = {
  archery: { name: 'Arquería', icon: 'icon-archery' },
  cannon: { name: 'Cañón', icon: 'icon-cannon' },
  ice: { name: 'Hielo', icon: 'icon-ice' },
  arcane: { name: 'Arcana', icon: 'icon-arcane' },
};
