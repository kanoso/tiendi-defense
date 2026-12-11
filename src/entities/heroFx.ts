import type { Shot } from '../core/simulation';
import { FOOT_DROP } from './units';

/**
 * Effects of heroes, towers and enemy deaths drawn as sprite sheets (from pixelfx, see `public/assets/CREDITS.md`)
 * instead of with `Graphics`. Each sheet is an atlas in `public/assets/fx/`; its
 * frames are named `<name> <index>`.
 */
export interface FxSheet {
  frames: number;
  frameWidth: number;
  frameHeight: number;
  /**
   * The point of the frame that sits where the effect happens: where it lands
   * or hits the floor, the feet of whoever swings, the tip of what flies.
   */
  pivotX: number;
  pivotY: number;
  /** For a swing: the middle of the swinger's body, which the swing turns round. */
  bodyX?: number;
  bodyY?: number;
  /** For a beam: the end that lands on the target. The beam runs left from it. */
  tipX?: number;
  tipY?: number;
}

// Drawn at 1x: twice as fine as the units (16 px art at 2x), but at 2x the
// effects would dwarf the areas they stand for. Area effects are faded out at
// the edge of the ability's radius when exported. A test checks these against
// the exported JSON.
export const FX_SHEETS = {
  'mana-burst': { frames: 55, frameWidth: 208, frameHeight: 150, pivotX: 104, pivotY: 124 },
  meteor: { frames: 76, frameWidth: 272, frameHeight: 232, pivotX: 150, pivotY: 208 },
  'lightning-strike': { frames: 46, frameWidth: 240, frameHeight: 264, pivotX: 120, pivotY: 228 },
  'sword-slash': { frames: 24, frameWidth: 136, frameHeight: 104, pivotX: 44, pivotY: 92, bodyX: 44, bodyY: 73 },
  'ground-slam': { frames: 49, frameWidth: 288, frameHeight: 208, pivotX: 144, pivotY: 164 },
  'healing-bloom': { frames: 51, frameWidth: 124, frameHeight: 120, pivotX: 62, pivotY: 108 },
  arrow: { frames: 18, frameWidth: 112, frameHeight: 32, pivotX: 92, pivotY: 16 },
  'crit-hit': { frames: 28, frameWidth: 216, frameHeight: 136, pivotX: 84, pivotY: 106 },
  'ice-lance': { frames: 24, frameWidth: 176, frameHeight: 64, pivotX: 146, pivotY: 32 },
  'snowflake-burst': { frames: 49, frameWidth: 140, frameHeight: 120, pivotX: 70, pivotY: 106 },
  'blunt-hit': { frames: 28, frameWidth: 128, frameHeight: 88, pivotX: 64, pivotY: 72 },
  'plasma-shot': { frames: 24, frameWidth: 144, frameHeight: 60, pivotX: 108, pivotY: 30 },
  poof: { frames: 49, frameWidth: 112, frameHeight: 92, pivotX: 56, pivotY: 80 },
  'dark-explosion': { frames: 58, frameWidth: 280, frameHeight: 248, pivotX: 140, pivotY: 206 },
  'frost-nova': { frames: 52, frameWidth: 288, frameHeight: 192, pivotX: 144, pivotY: 150 },
  'zap-hit': { frames: 28, frameWidth: 144, frameHeight: 112, pivotX: 76, pivotY: 56 },
  // Exported with a longer beam than pixelfx draws (216 px), so it reaches as far as Desintegrar shoots.
  'arcane-beam': { frames: 18, frameWidth: 312, frameHeight: 100, pivotX: 26, pivotY: 84, tipX: 252, tipY: 60 },
} satisfies Record<string, FxSheet>;

export type FxName = keyof typeof FX_SHEETS;

/**
 * One sheet played for something a hero does. Where it plays:
 * - `spot`: on the spot the attack or ability landed.
 * - `hero`: at the hero's feet, unturned.
 * - `swing`: round the middle of the hero's body, turned to face the spot (sheets are drawn facing right).
 * - `fly`: from the hero to the spot (and `overshoot` px on), pointing the way it flies.
 * - `fan`: `count` of them flying out of the hero in every direction, as far as the ability reaches.
 * - `chain`: on the spot, turned to face away from where the strike came from (sheets strike from the left).
 * - `beam`: its tip on the spot, turned to face it, cut off where the shooter stands.
 */
export interface FxUse {
  name: FxName;
  /** How long it plays, in game ticks (60 per second): the whole sheet, or the whole flight. */
  ticks: number;
  at: 'spot' | 'hero' | 'swing' | 'fly' | 'fan' | 'chain' | 'beam';
  /** Ticks it takes to fade in at the start and out at the end: for looping sheets, which have neither. */
  fadeTicks?: number;
  delayTicks?: number;
  overshoot?: number;
  count?: number;
}

interface HeroFx {
  shot: FxUse[];
  /** Draw a bolt from the hero to the spot as well: an attack that only shows where it lands. */
  bolt: boolean;
  abilities: FxUse[][];
}

const HERO_FX: Partial<Record<string, HeroFx>> = {
  warrior: {
    shot: [{ name: 'sword-slash', ticks: 32, at: 'swing' }],
    bolt: false,
    abilities: [
      // Seismic strike: sped up, so the dust settles before the stun wears off.
      [{ name: 'ground-slam', ticks: 120, at: 'hero' }],
      // Second wind: the healing circle opens with a flower; the circle itself is drawn.
      [{ name: 'healing-bloom', ticks: 150, at: 'hero' }],
    ],
  },
  archer: {
    shot: [{ name: 'arrow', ticks: 8, at: 'fly' }],
    bolt: false,
    abilities: [
      [{ name: 'arrow', ticks: 20, at: 'fan', count: 18 }],
      // Piercing shot: the arrow goes through and on; the hit flashes as it passes.
      [
        { name: 'arrow', ticks: 10, at: 'fly', overshoot: 70 },
        { name: 'crit-hit', ticks: 36, at: 'spot', delayTicks: 7 },
      ],
    ],
  },
  mage: {
    shot: [{ name: 'mana-burst', ticks: 60, at: 'spot' }],
    bolt: true,
    abilities: [
      // Twice as fast as exported, so the rock lands soon after the damage.
      [{ name: 'meteor', ticks: 150, at: 'spot' }],
      // Recoloured to the storm's violet. Ends well before the zone does.
      [{ name: 'lightning-strike', ticks: 180, at: 'spot' }],
    ],
  },
  support: {
    shot: [{ name: 'ice-lance', ticks: 10, at: 'fly' }],
    bolt: false,
    abilities: [
      // Ice zone: a burst of snow as it opens; the zone itself is drawn.
      [{ name: 'snowflake-burst', ticks: 120, at: 'spot' }],
      // Deep freeze: lasts as long as the stun.
      [{ name: 'frost-nova', ticks: 180, at: 'spot' }],
    ],
  },
};

const NONE: readonly FxUse[] = [];

export function heroShotFx(heroType: string): readonly FxUse[] {
  return HERO_FX[heroType]?.shot ?? NONE;
}

export function heroShotBolt(heroType: string): boolean {
  return HERO_FX[heroType]?.bolt ?? false;
}

export function heroAbilityFx(heroType: string, ability: number): readonly FxUse[] {
  return HERO_FX[heroType]?.abilities[ability] ?? NONE;
}

/** How far the cannon's blast sheet reaches: it was faded out there when exported. */
export const CANNON_BLAST_RADIUS = 50;

/**
 * Towers by type, and the branches that look different from their type. A
 * branch set to `null` is left to the drawn effects.
 */
const TOWER_FX: Partial<Record<string, { shot: FxUse[]; branches?: Record<string, FxUse[] | null> }>> = {
  archery: { shot: [{ name: 'arrow', ticks: 8, at: 'fly' }] },
  // No shell flies: it lands where it was aimed. A mortar's splash is wider
  // than the blast, which only shows where the shell came down.
  cannon: { shot: [{ name: 'blunt-hit', ticks: 40, at: 'spot' }] },
  // Ventisca plays nothing: the ring of the area it slows shows it (see `towerShotRingOnly`).
  ice: { shot: [{ name: 'ice-lance', ticks: 10, at: 'fly' }], branches: { ventisca: null } },
  // Rayo keeps its drawn chain (see `towerShotLine`) and zaps each enemy it jumps to.
  arcane: {
    shot: [{ name: 'plasma-shot', ticks: 12, at: 'fly' }],
    branches: {
      rayo: [{ name: 'zap-hit', ticks: 45, at: 'chain' }],
      desintegrar: [{ name: 'arcane-beam', ticks: 30, at: 'beam', fadeTicks: 8 }],
    },
  },
};

/** Shots whose drawn line stays under the sprites: a chain, which no fixed sheet can bend along. */
const TOWER_LINES: ReadonlySet<string> = new Set(['arcane/rayo']);
/** Shots shown only by the faint ring of the area they reach, with no sprite and no drawn shot. */
const TOWER_RING_ONLY: ReadonlySet<string> = new Set(['ice/ventisca']);

export function towerShotRingOnly(towerType: string, branch: string | null): boolean {
  return TOWER_RING_ONLY.has(towerFxKey(towerType, branch));
}

/** How long a drawn chain stays, in game ticks: about as long as the zaps on the enemies it jumped to. */
export const CHAIN_LINE_TICKS = 30;
const CHAIN_LINE_FADE_TICKS = 10;

/** How visible a drawn chain is `age` ticks after the shot: fully shown, then fading out at the end. */
export function chainLineAlpha(age: number): number {
  if (age < 0 || age >= CHAIN_LINE_TICKS) return 0;
  return Math.min(1, (CHAIN_LINE_TICKS - age) / CHAIN_LINE_FADE_TICKS);
}

export function towerShotFx(towerType: string, branch: string | null): readonly FxUse[] {
  const tower = TOWER_FX[towerType];
  if (!tower) return NONE;
  const own = branch === null ? undefined : tower.branches?.[branch];
  if (own === null) return NONE;
  return own ?? tower.shot;
}

/** One key per tower type and branch, for keeping track of which play as sprites. */
export function towerFxKey(towerType: string, branch: string | null): string {
  return `${towerType}/${branch ?? ''}`;
}

export function towerShotLine(towerType: string, branch: string | null): boolean {
  return TOWER_LINES.has(towerFxKey(towerType, branch));
}

/**
 * A tower's shot, placed: once for each enemy it struck directly, or once at the
 * spot it shot. A chain strikes each enemy from the one before it.
 */
export function towerShotSpawns(
  uses: readonly FxUse[],
  origin: { x: number; y: number },
  shot: Pick<Shot, 'x' | 'y' | 'struck'>,
): FxSpawn[] {
  const targets = shot.struck && shot.struck.length > 0 ? shot.struck : [shot];
  return targets.flatMap((target, i) =>
    uses.flatMap((use) => {
      const from = use.at === 'chain' && i > 0 ? targets[i - 1] : origin;
      return placeUse(use, { fromX: from.x, fromY: from.y, x: target.x, y: target.y, radius: 0 });
    }),
  );
}

/** Every enemy goes in a puff; the boss in a dark blast, faded out at 100 px. */
const ENEMY_DEATH_FX: FxUse[] = [{ name: 'poof', ticks: 40, at: 'spot' }];
const BOSS_DEATH_FX: FxUse[] = [{ name: 'dark-explosion', ticks: 120, at: 'spot' }];

/** How long the faint ring showing a blast's real area stays on the ground. */
export const SPLASH_RING_TICKS = 30;
const SPLASH_RING_ALPHA = 0.22;
/** Towers whose shot does not show their splash: a ring shows the real area (of ice, only Ventisca has one). */
const SPLASH_RING_TOWERS: ReadonlySet<string> = new Set(['cannon', 'ice']);

/** The ring under a tower's blast `age` ticks after the shot, or null when there is none. */
export function towerSplashRing(
  towerType: string,
  splashRadius: number,
  age: number,
): { radius: number; alpha: number } | null {
  if (!SPLASH_RING_TOWERS.has(towerType) || splashRadius <= 0) return null;
  if (age < 0 || age >= SPLASH_RING_TICKS) return null;
  return { radius: splashRadius, alpha: SPLASH_RING_ALPHA * (1 - age / SPLASH_RING_TICKS) };
}

export function enemyDeathFx(enemyType: string): readonly FxUse[] {
  return enemyType === 'boss' ? BOSS_DEATH_FX : ENEMY_DEATH_FX;
}

/**
 * One sheet to play, placed: the point (`originX`, `originY`) of its frames
 * starts at (`x`, `y`) and ends at (`toX`, `toY`), and it turns round that point.
 */
export interface FxSpawn {
  name: FxName;
  ticks: number;
  delayTicks: number;
  x: number;
  y: number;
  toX: number;
  toY: number;
  originX: number;
  originY: number;
  /** Turn, in radians; sheets are drawn facing right. */
  angle: number;
  /** Mirrored top to bottom before turning: what arcs over the top still does when it points left. */
  mirror: boolean;
  /** See `FxUse.fadeTicks`. */
  fadeTicks: number;
  /** For a beam: how far it reaches back from its tip; the rest of the frame is cut off (see `fxCrop`). */
  length?: number;
}

/** Where the hero stood, where the action landed, and how far it reaches. */
export interface FxAction {
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  radius: number;
}

export function fxSpawns(uses: readonly FxUse[], action: FxAction): FxSpawn[] {
  return uses.flatMap((use) => placeUse(use, action));
}

function placeUse(use: FxUse, { fromX, fromY, x, y, radius }: FxAction): FxSpawn[] {
  const sheet: FxSheet = FX_SHEETS[use.name];
  const base = {
    name: use.name,
    ticks: use.ticks,
    delayTicks: use.delayTicks ?? 0,
    originX: sheet.pivotX,
    originY: sheet.pivotY,
    angle: 0,
    mirror: false,
    fadeTicks: use.fadeTicks ?? 0,
  };
  switch (use.at) {
    case 'spot':
      return [{ ...base, x, y, toX: x, toY: y }];
    case 'hero': {
      const feetY = fromY + FOOT_DROP;
      return [{ ...base, x: fromX, y: feetY, toX: fromX, toY: feetY }];
    }
    case 'swing': {
      const angle = Math.atan2(y - fromY, x - fromX);
      return [
        {
          ...base,
          x: fromX,
          y: fromY,
          toX: fromX,
          toY: fromY,
          originX: sheet.bodyX ?? sheet.pivotX,
          originY: sheet.bodyY ?? sheet.pivotY,
          angle,
          mirror: Math.cos(angle) < -1e-9,
        },
      ];
    }
    case 'fly': {
      const angle = Math.atan2(y - fromY, x - fromX);
      const on = use.overshoot ?? 0;
      return [{ ...base, x: fromX, y: fromY, toX: x + Math.cos(angle) * on, toY: y + Math.sin(angle) * on, angle }];
    }
    case 'chain': {
      const angle = Math.atan2(y - fromY, x - fromX);
      return [{ ...base, x, y, toX: x, toY: y, angle, mirror: Math.cos(angle) < -1e-9 }];
    }
    case 'beam': {
      const angle = Math.atan2(y - fromY, x - fromX);
      return [
        {
          ...base,
          x,
          y,
          toX: x,
          toY: y,
          originX: sheet.tipX ?? sheet.pivotX,
          originY: sheet.tipY ?? sheet.pivotY,
          angle,
          mirror: Math.cos(angle) < -1e-9,
          length: Math.hypot(x - fromX, y - fromY),
        },
      ];
    }
    case 'fan': {
      const count = use.count ?? 1;
      return Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const toX = fromX + Math.cos(angle) * radius;
        const toY = fromY + Math.sin(angle) * radius;
        return { ...base, x: fromX, y: fromY, toX, toY, angle };
      });
    }
  }
}

/** Where an effect is `age` ticks after it started (its delay already counted out). */
export function fxPosition(spawn: FxSpawn, age: number): { x: number; y: number } {
  const t = Math.min(1, Math.max(0, age / spawn.ticks));
  return { x: spawn.x + (spawn.toX - spawn.x) * t, y: spawn.y + (spawn.toY - spawn.y) * t };
}

/**
 * The frame to show `age` ticks after the effect started, or null when it has
 * not started or is over. It follows game ticks, so it holds still in a pause.
 */
export function fxFrame(sheet: { frames: number }, ticks: number, age: number): number | null {
  if (age < 0 || age >= ticks) return null;
  return Math.floor((age * sheet.frames) / ticks);
}

/**
 * How visible an effect is `age` ticks after it started: fading in over its
 * first `fadeTicks` and out over its last, fully shown when it does not fade.
 */
export function fxAlpha({ ticks, fadeTicks }: Pick<FxSpawn, 'ticks' | 'fadeTicks'>, age: number): number {
  if (fadeTicks <= 0) return 1;
  return Math.max(0, Math.min(1, (age + 1) / fadeTicks, (ticks - age) / fadeTicks));
}

/**
 * The part of each frame to show, in frame pixels: for a beam, from its length
 * behind the tip to the end of the frame. Null shows the whole frame.
 */
export function fxCrop({ name, length }: Pick<FxSpawn, 'name' | 'length'>): { x: number; y: number; width: number; height: number } | null {
  if (length === undefined) return null;
  const sheet: FxSheet = FX_SHEETS[name];
  const x = Math.max(0, Math.round((sheet.tipX ?? sheet.pivotX) - length));
  return { x, y: 0, width: sheet.frameWidth - x, height: sheet.frameHeight };
}

/** How long the bolt from a hero to what its sprite-effect attack hit stays on screen, in game ticks. */
export const SHOT_BOLT_TICKS = 12;

/**
 * How visible that bolt is `age` ticks after the attack: full at once, then
 * fading out. It follows game ticks, so it holds still in a pause.
 */
export function shotBoltAlpha(age: number): number {
  if (age < 0 || age >= SHOT_BOLT_TICKS) return 0;
  return 1 - age / SHOT_BOLT_TICKS;
}

export function fxFrameName(name: string, index: number): string {
  return `${name} ${index}`;
}
