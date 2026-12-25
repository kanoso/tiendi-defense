import type { CastEffectKind } from './abilityEffects';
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
export const GROUND_SCALE = 2;

/** How long a shot stays visible. */
export const SHOT_VISIBLE_TICKS = 6;

export const SHOT_COLOR = 0xfff3b0;
export const SPLASH_COLOR = 0xffb347;
export const SLOW_COLOR = 0x9be7ff;
export const STUN_COLOR = 0xffe066;
export const HEAL_COLOR = 0x7dff9b;
export const STORM_COLOR = 0xd980fa;
/** What a witch's curse shows in: her pulse, the mark on the hero and its card. */
export const CURSE_COLOR = 0xb06bff;
export const SELECTION_COLOR = 0xffe066;

/**
 * `radius` is the size of the enemy for rings and health bars, in map pixels.
 * Every enemy is drawn twice as large: the boss's art is already the biggest.
 */
export interface EnemyStyle {
  radius: number;
  sprite: UnitName;
  scale: number;
  /**
   * Drawn whole by the game instead of with its sprite, which only measures it:
   * a sand worm, or the mound it raises under the sand. Missing for the rest.
   */
  drawn?: 'worm';
  /** Legs drawn under its body as it walks: a spider's. Missing for none. */
  legs?: 'spider';
  /** What the notice says when it comes onto the map as a boss, instead of the usual line. */
  notice?: string;
}

export const ENEMY_STYLE: Record<string, EnemyStyle> = {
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
  // A pale, see-through skeleton, and an orc warrior flushed red with rage: see `enemyLooks`.
  ghost: { radius: 12, sprite: 'enemy-skeleton', scale: 2 },
  berserker: { radius: 14, sprite: 'enemy-soldier', scale: 2 },
  // A shaman in necromancer's purple, a skeleton with a sickly green glow and a
  // goblin in soot-black: see `enemyLooks`.
  necromancer: { radius: 13, sprite: 'enemy-shaman', scale: 2 },
  raised_skeleton: { radius: 12, sprite: 'enemy-skeleton', scale: 2 },
  saboteur: { radius: 10, sprite: 'enemy-runner', scale: 2 },
  // An armored warrior in gold, a big zombie in dark violet with a spider's
  // legs, her spiderlings tiny violet zombies on eight legs, and the Lord of
  // the Portal, a boss half as large again in crimson: see `enemyLooks`.
  shield_bearer: { radius: 15, sprite: 'enemy-armored', scale: 2 },
  brood_mother: { radius: 20, sprite: 'enemy-big-zombie', scale: 2, legs: 'spider' },
  spiderling: { radius: 7, sprite: 'enemy-tiny-zombie', scale: 1.3, legs: 'spider' },
  // Those of the dunes and the woods, and the small ones a nest sends: see `enemyLooks`.
  sand_worm: { radius: 16, sprite: 'enemy-tiny-zombie', scale: 2, drawn: 'worm' },
  drummer: { radius: 13, sprite: 'enemy-soldier', scale: 2 },
  forest_troll: { radius: 21, sprite: 'enemy-ogre', scale: 2 },
  swamp_witch: { radius: 13, sprite: 'enemy-shaman', scale: 2 },
  hatchling: { radius: 8, sprite: 'enemy-tiny-zombie', scale: 1.6 },
  portal_lord: {
    radius: 32,
    sprite: 'enemy-boss',
    scale: 3,
    notice: '¡El Señor del Portal en persona sale a la batalla!',
  },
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

/** What helps find the way on a map larger than the screen: the minimap and the arrows at its edge. */
export const VIEW_AID_PANEL_COLOR = 0x10140d;
export const VIEW_AID_ENEMY_COLOR = 0xff5040;
export const VIEW_AID_BOSS_COLOR = 0xd06bff;
export const VIEW_AID_SHRINE_COLOR = 0x5fe0c8;
export const VIEW_AID_NEST_COLOR = 0xff9a3c;
/** How an enemy frozen by an ice tower is coloured. */
export const FROZEN_TINT = 0x7fd4ff;

export interface BranchStyle {
  color: number;
  /** Its fire is burning tar, darker and thick with smoke. */
  tar?: boolean;
  /** Its blows on the ground shake the screen harder. */
  heavy?: boolean;
}

/** The colour that marks a tower specialized into each branch: its badge and its banner (tools/tower-art.py). */
export const BRANCH_STYLE: Record<string, BranchStyle> = {
  ballesta: { color: 0xf0c060 },
  lluvia: { color: 0x9be36b },
  mortero: { color: 0xe08a4a },
  bombarda: { color: 0xff6a4d },
  ventisca: { color: 0xd8f4ff },
  escarcha: { color: 0x6fd3ff },
  rayo: { color: 0xc9a6ff },
  desintegrar: { color: 0xff7ad9 },
  lanzallamas: { color: 0xff8a1f },
  brea: { color: 0x6a5580, tar: true },
  terremoto: { color: 0xb07a40 },
  martillo: { color: 0x8fb0c8, heavy: true },
};

/** What each kind of tower is called on screen. Each also has art of its own (see `towerArt`). */
export const TOWER_STYLE: Record<string, { name: string }> = {
  archery: { name: 'Arquería' },
  cannon: { name: 'Cañón' },
  ice: { name: 'Hielo' },
  arcane: { name: 'Arcana' },
  fire: { name: 'Fuego' },
  seismic: { name: 'Sísmica' },
};

/** The levels a tower has art for: three base levels and the two levels of a branch. */
export const TOWER_ART_LEVELS = 5;

/**
 * Every kind's tower at each level, and the banner each branch hangs on its kind's
 * two branch levels (see tools/tower-art.py).
 */
export const TOWER_SPRITES = [
  ...Object.keys(TOWER_STYLE).flatMap((kind) =>
    Array.from({ length: TOWER_ART_LEVELS }, (_, level) => `tower-${kind}-${level + 1}`),
  ),
  ...Object.keys(BRANCH_STYLE).flatMap((branch) => [`banner-${branch}`, `banner5-${branch}`]),
];

/** The towers are drawn this many times larger, like the units. */
export const TOWER_ART_SCALE = 2;
/** How far below the middle of its spot a tower stands: the bottom row of its art. */
export const TOWER_FOOT = 16;

/**
 * The art for a kind of tower at a level (0 to 4): its body, and over it the banner of
 * its branch, if it has one. Each kind looks different and grows with every level, so
 * both read at a glance; levels 1 to 3 carry their number (I, II, III) on the front,
 * and the two branch levels the branch's banner, bigger and gold-edged on the last.
 */
export function towerArt(kind: string, level: number, branch: string | null): { body: string; banner: string | null } {
  const shown = Math.min(Math.max(level, 0), TOWER_ART_LEVELS - 1) + 1;
  const body = `tower-${kind}-${shown}`;
  if (branch === null || shown < 4) return { body, banner: null };
  return { body, banner: shown === 5 ? `banner5-${branch}` : `banner-${branch}` };
}
