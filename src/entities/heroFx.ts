import type { Shot } from '../core/simulation';
import { isBossLike } from './enemyLooks';
import { TOWER_FOOT } from './styles';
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
  'plasma-shot': { frames: 24, frameWidth: 144, frameHeight: 60, pivotX: 108, pivotY: 30 },
  poof: { frames: 49, frameWidth: 112, frameHeight: 92, pivotX: 56, pivotY: 80 },
  'dark-explosion': { frames: 58, frameWidth: 280, frameHeight: 248, pivotX: 140, pivotY: 206 },
  'frost-nova': { frames: 52, frameWidth: 288, frameHeight: 192, pivotX: 144, pivotY: 150 },
  'zap-hit': { frames: 28, frameWidth: 144, frameHeight: 112, pivotX: 76, pivotY: 56 },
  // Exported with a longer beam than pixelfx draws (216 px), so it reaches as far as Desintegrar shoots.
  'arcane-beam': { frames: 18, frameWidth: 312, frameHeight: 100, pivotX: 26, pivotY: 84, tipX: 252, tipY: 60 },
  // The iron ball of pixelfx's cannon shot, drawn alone and twice as big (tools/fx-ball.py):
  // its own sheet comes with the muzzle and smoke, and its 7 px ball is a speck next to the units.
  cannonball: { frames: 1, frameWidth: 16, frameHeight: 16, pivotX: 8, pivotY: 8 },
  // The first 0.73 s of pixelfx's small explosion (flash, fireball, first smoke), faded out at the end.
  'cannon-blast': { frames: 22, frameWidth: 100, frameHeight: 100, pivotX: 50, pivotY: 62 },
  // The first 0.47 s of pixelfx's collect burst in a healing green, faded out at 28 px: its point is
  // the feet of the ally healed, its flash 30 px up, round the middle of the body.
  // The portal at each gate the Horde comes through: pixelfx's portal, smaller (radii 13 × 22) and
  // in the void palette of its shadow effects, looping, cut to 64 × 68 px round the rift (its point
  // is the floor under it). Small enough to stay under the status lines over the top roads.
  'horde-portal': { frames: 36, frameWidth: 64, frameHeight: 68, pivotX: 32, pivotY: 62 },
  // A boss coming through: pixelfx's spawn portal, faded out at 88 px round the rift.
  'spawn-portal': { frames: 58, frameWidth: 208, frameHeight: 150, pivotX: 104, pivotY: 122 },
  'heal-burst': { frames: 14, frameWidth: 60, frameHeight: 64, pivotX: 30, pivotY: 60 },
  'upgrade-burst': { frames: 15, frameWidth: 72, frameHeight: 72, pivotX: 36, pivotY: 60 },
  // Status overlays, looping on an enemy while the status lasts (see `statusFx.ts`).
  // Frost on the floor and a few flakes round a slowed or frozen enemy: pixelfx's frozen status
  // with its frozen figure cut out (tools/fx-mask.py). Its point is the feet.
  chill: { frames: 30, frameWidth: 60, frameHeight: 58, pivotX: 28, pivotY: 54 },
  // Stars and birds circling the head of an enemy stunned by anything but ice. Its point is
  // where pixelfx's figure has its feet, well below the frame: see `statusAnchor`.
  daze: { frames: 30, frameWidth: 48, frameHeight: 32, pivotX: 24, pivotY: 56 },
  // Deaths by kind of enemy (see `enemyDeathFx`), each point at the feet. The shards and
  // dust of pixelfx's shatter death, from the moment its ice figure bursts, faded out at 32 px;
  // and the same in steel greys for the armored enemy.
  shatter: { frames: 22, frameWidth: 72, frameHeight: 72, pivotX: 36, pivotY: 64 },
  'shatter-steel': { frames: 22, frameWidth: 72, frameHeight: 72, pivotX: 36, pivotY: 64 },
  // A ghost rising out of a skeleton that falls for good, without the dark corpse pixelfx leaves.
  'soul-rise': { frames: 34, frameWidth: 64, frameHeight: 122, pivotX: 32, pivotY: 112 },
  // The fireball and first smoke of pixelfx's dissolve-burn, from when its figure is gone.
  burn: { frames: 22, frameWidth: 56, frameHeight: 100, pivotX: 28, pivotY: 94 },
  // A spinning coin, hopping from a killed enemy to the gold in the status bar.
  coin: { frames: 24, frameWidth: 28, frameHeight: 28, pivotX: 14, pivotY: 30 },
  // Heroes. A column of light where a fallen hero comes back, cut before pixelfx's figure shows in it.
  'respawn-beam': { frames: 12, frameWidth: 64, frameHeight: 118, pivotX: 32, pivotY: 106 },
  // Feathers bursting round a hero who goes up a level, faded out at 40 px. Its point is the middle.
  'feather-burst': { frames: 36, frameWidth: 80, frameHeight: 80, pivotX: 40, pivotY: 40 },
  // A shield of light in front of Bruno as a blow lands on him while he holds enemies back.
  // Its point is his feet; the shield stands just in front of him, facing right.
  'shield-block': { frames: 17, frameWidth: 96, frameHeight: 72, pivotX: 8, pivotY: 64 },
  // Creatures crossing the map (see `critters.ts`): pixelfx's critters, which fly loops in place,
  // each frame cut round the creature (tools/fx-center.py) so the game moves it instead.
  butterfly: { frames: 48, frameWidth: 44, frameHeight: 34, pivotX: 22, pivotY: 17 },
  bird: { frames: 36, frameWidth: 40, frameHeight: 32, pivotX: 20, pivotY: 16 },
  bat: { frames: 36, frameWidth: 68, frameHeight: 40, pivotX: 34, pivotY: 20 },
  // Fireworks beside the title of a won game (see `victoryCelebration.ts`). Its point is where it bursts.
  firework: { frames: 46, frameWidth: 184, frameHeight: 196, pivotX: 96, pivotY: 60 },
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
 * - `lob`: from the shooter to the spot along an arc, unturned (see `lobHeight`), with a shadow on the floor.
 * - `guard`: at the hero's feet, upright, facing the spot: mirrored left to right when it is to the left.
 */
export interface FxUse {
  name: FxName;
  /** How long it plays, in game ticks (60 per second): the whole sheet, or the whole flight. */
  ticks: number;
  at: 'spot' | 'hero' | 'swing' | 'fly' | 'fan' | 'chain' | 'beam' | 'lob' | 'guard';
  /** Ticks it takes to fade in at the start and out at the end: for looping sheets, which have neither. */
  fadeTicks?: number;
  delayTicks?: number;
  overshoot?: number;
  count?: number;
  /** For a lob: how far it rises above its straight path halfway there, in px. */
  arc?: number;
  /** For a lob: how high above the floor it sets off (a tower's muzzle), in px. */
  lift?: number;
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

/** The support's heal on an ally: a short green burst, over before the next heal (every 45 ticks). */
const HEAL_FX: Partial<Record<string, FxUse[]>> = {
  support: [{ name: 'heal-burst', ticks: 28, at: 'spot' }],
};

export function heroHealFx(heroType: string): readonly FxUse[] {
  return HEAL_FX[heroType] ?? NONE;
}

/** The heal placed on the ally it reached (`heal` is the ally's map point): at its feet. */
export function heroHealSpawns(heroType: string, heal: { x: number; y: number }): FxSpawn[] {
  const y = heal.y + FOOT_DROP;
  return fxSpawns(heroHealFx(heroType), { fromX: heal.x, fromY: y, x: heal.x, y, radius: 0 });
}

/** How far the cannon's blast sheet reaches: it was faded out there when exported. */
export const CANNON_BLAST_RADIUS = 50;

/**
 * A cannon shot: the ball lobbed from the top of the tower, then the blast
 * where it lands. The damage is dealt when the tower fires (the simulation has
 * no shells in flight), so the flight is kept short not to lag behind it, and
 * it all ends before the tower fires again (Bombarda: every 36 ticks).
 */
function cannonShot(ticks: number, arc: number): FxUse[] {
  return [
    { name: 'cannonball', ticks, at: 'lob', arc, lift: CANNON_MUZZLE_LIFT },
    { name: 'cannon-blast', ticks: CANNON_BLAST_TICKS, at: 'spot', delayTicks: ticks },
  ];
}
/** How high the muzzle sits above the tower's point: about the top of its icon. */
const CANNON_MUZZLE_LIFT = 10;
const CANNON_BLAST_TICKS = 24;

/**
 * Towers by type, and the branches that look different from their type. A
 * branch set to `null` is left to the drawn effects.
 */
const TOWER_FX: Partial<Record<string, { shot: FxUse[]; branches?: Record<string, FxUse[] | null> }>> = {
  archery: { shot: [{ name: 'arrow', ticks: 8, at: 'fly' }] },
  // A mortar's splash is wider than the blast, which only shows where the shell
  // came down; the ring shows how far it reaches. The mortar lobs highest.
  cannon: {
    shot: cannonShot(12, 24),
    branches: { mortero: cannonShot(14, 48), bombarda: cannonShot(9, 12) },
  },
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

/**
 * Towers whose shot the game draws whole, in every branch: a jet of flame that
 * reaches as far as its target, and a shake of the ground as wide as its range.
 * No fixed sheet can follow either.
 */
const TOWER_DRAWN: Partial<Record<string, 'flames' | 'quake'>> = { fire: 'flames', seismic: 'quake' };

export function towerShotDrawn(towerType: string): 'flames' | 'quake' | null {
  return TOWER_DRAWN[towerType] ?? null;
}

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
/** A frozen enemy shatters like ice; the armored one like the steel it wears. */
const SHATTER_DEATH_FX: FxUse[] = [{ name: 'shatter', ticks: 44, at: 'spot' }];
const STEEL_DEATH_FX: FxUse[] = [{ name: 'shatter-steel', ticks: 44, at: 'spot' }];
/** A skeleton falling for good gives up its ghost. */
const SOUL_DEATH_FX: FxUse[] = [{ name: 'soul-rise', ticks: 80, at: 'spot' }];
/** One killed by fire (a meteor, a cannon's blast) goes up in flames. */
const BURN_DEATH_FX: FxUse[] = [{ name: 'burn', ticks: 44, at: 'spot' }];

const ENEMY_KIND_DEATH_FX: Partial<Record<string, FxUse[]>> = {
  armored: STEEL_DEATH_FX,
  skeleton: SOUL_DEATH_FX,
  // A ghost leaves no body: it rises away like a soul.
  ghost: SOUL_DEATH_FX,
};

/** What killed an enemy, when it shows: frozen when it died, or burnt by fire. */
export type DeathCause = 'frozen' | 'burn' | null;

/**
 * Deaths other than the everyday puff playing at once, at most. Past it the next
 * one puffs, so a wave cleared in one blast stays as light as before.
 */
export const MAX_SHOWY_DEATHS = 12;

/** Whether a sheet is one of the deaths counted by `MAX_SHOWY_DEATHS`. */
export function isShowyDeath(name: FxName): boolean {
  return name === 'shatter' || name === 'shatter-steel' || name === 'soul-rise' || name === 'burn';
}

/**
 * Where the rock of the meteor sheet hits the ground, in game ticks after the cast
 * (frame 12 of 76, played in 150 ticks): a kill by it burns from then on.
 */
export const METEOR_IMPACT_TICKS = 24;
/** Sheets that set what they kill on fire, and when after they start they hit. */
const FIRE_IMPACT: Partial<Record<FxName, number>> = { meteor: METEOR_IMPACT_TICKS, 'cannon-blast': 0 };

/**
 * When a shot or ability shown by `uses` hits with fire, in ticks after it was
 * fired, or null when it has no fire. A cannon's blast plays when its ball lands.
 */
export function fireImpactTicks(uses: readonly FxUse[]): number | null {
  for (const use of uses) {
    const impact = FIRE_IMPACT[use.name];
    if (impact !== undefined) return (use.delayTicks ?? 0) + impact;
  }
  return null;
}

/** How long a coin takes to hop to the gold counter, and how many may be on their way at once. */
export const COIN_HOP_TICKS = 45;
export const MAX_COINS = 6;
const COIN_ARC = 40;
const COIN_FADE_TICKS = 8;

/**
 * A coin hopping from a killed enemy's feet (`from`) up to the gold counter
 * (`to`): thrown up over its straight path like a lobbed ball, spinning, and
 * fading out as it reaches the counter. Drawn only: the gold is already counted.
 */
export function coinHopSpawns(from: { x: number; y: number }, to: { x: number; y: number }): FxSpawn[] {
  const use: FxUse = { name: 'coin', ticks: COIN_HOP_TICKS, at: 'lob', arc: COIN_ARC, fadeTicks: COIN_FADE_TICKS };
  return fxSpawns([use], { fromX: from.x, fromY: from.y, x: to.x, y: to.y, radius: 0 });
}

/** How long the faint ring showing a blast's real area stays on the ground. */
export const SPLASH_RING_TICKS = 26;
const SPLASH_RING_ALPHA = 0.22;
/** Towers whose shot does not show their splash: a ring shows the real area (of ice, only Ventisca has one). */
const SPLASH_RING_TOWERS: ReadonlySet<string> = new Set(['cannon', 'ice']);

/** Ticks after the shot that its blast plays: when a lobbed ball lands, at once for the rest. */
export function towerShotLanding(towerType: string, branch: string | null): number {
  return Math.max(0, ...towerShotFx(towerType, branch).map((use) => use.delayTicks ?? 0));
}

/**
 * The ring under a tower's blast `age` ticks after the shot, or null when there
 * is none. It opens with the blast (see `towerShotLanding`).
 */
export function towerSplashRing(
  towerType: string,
  branch: string | null,
  splashRadius: number,
  age: number,
): { radius: number; alpha: number } | null {
  if (!SPLASH_RING_TOWERS.has(towerType) || splashRadius <= 0) return null;
  const since = age - towerShotLanding(towerType, branch);
  if (since < 0 || since >= SPLASH_RING_TICKS) return null;
  return { radius: splashRadius, alpha: SPLASH_RING_ALPHA * (1 - since / SPLASH_RING_TICKS) };
}

/**
 * How high a lobbed effect is above the floor at `t` (0 when it sets off, 1 when
 * it lands): it sets off `lift` px up and rises `arc` px above that straight
 * slope halfway, a parabola like a thrown ball's, seen from above.
 */
export function lobHeight({ arc, lift }: { arc: number; lift: number }, t: number): number {
  const at = Math.min(1, Math.max(0, t));
  return lift * (1 - at) + 4 * arc * at * (1 - at);
}

const SHADOW_MIN_WIDTH = 5;
const SHADOW_MAX_WIDTH = 12;
const SHADOW_MIN_ALPHA = 0.18;
const SHADOW_MAX_ALPHA = 0.45;

/**
 * The shadow of a lob on the floor `age` ticks after it set off, or null when
 * it is not flying: small and faint high up, as wide as the ball and darker as it comes down.
 * Its size is in whole pixels, like the art.
 */
export function lobShadow(
  { ticks, lob }: Pick<FxSpawn, 'ticks' | 'lob'>,
  age: number,
): { width: number; height: number; alpha: number } | null {
  if (!lob || age < 0 || age >= ticks) return null;
  const top = lob.lift + lob.arc;
  const low = top > 0 ? 1 - lobHeight(lob, age / ticks) / top : 1;
  const width = Math.round(SHADOW_MIN_WIDTH + (SHADOW_MAX_WIDTH - SHADOW_MIN_WIDTH) * low);
  return {
    width,
    height: Math.max(1, Math.round(width / 2)),
    alpha: SHADOW_MIN_ALPHA + (SHADOW_MAX_ALPHA - SHADOW_MIN_ALPHA) * low,
  };
}

/** The shadows of a tower's lobbed shot `age` ticks after it, on the floor under each ball. */
export function towerShotShadows(
  uses: readonly FxUse[],
  origin: { x: number; y: number },
  shot: Pick<Shot, 'x' | 'y' | 'struck'>,
  age: number,
): { x: number; y: number; width: number; height: number; alpha: number }[] {
  return towerShotSpawns(uses, origin, shot).flatMap((spawn) => {
    const shadow = lobShadow(spawn, age - spawn.delayTicks);
    return shadow ? [{ ...floorPosition(spawn, age - spawn.delayTicks), ...shadow }] : [];
  });
}

/** A rift tears open where a boss comes onto the map, belches smoke and twists shut. */
const BOSS_ARRIVAL_FX: FxUse[] = [{ name: 'spawn-portal', ticks: 180, at: 'spot' }];

export function bossArrivalFx(): readonly FxUse[] {
  return BOSS_ARRIVAL_FX;
}

/** A fallen hero coming back: a column of light at its feet as it appears. */
const HERO_RESPAWN_FX: FxUse[] = [{ name: 'respawn-beam', ticks: 48, at: 'hero' }];

export function heroRespawnFx(): readonly FxUse[] {
  return HERO_RESPAWN_FX;
}

/** A hero going up a level: feathers bursting round its body, over before the notice fades. */
const HERO_LEVEL_UP_FX: FxUse[] = [{ name: 'feather-burst', ticks: 72, at: 'spot' }];

export function heroLevelUpFx(): readonly FxUse[] {
  return HERO_LEVEL_UP_FX;
}

/**
 * A blow landing on a hero who holds enemies back, by hero type: Bruno, the only
 * one who blocks, raises a shield of light towards whoever struck. Quick, so a
 * crowd hitting him in turn shows one at a time (see `HERO_BLOCK_GAP_TICKS`).
 */
const HERO_BLOCK_FX: Partial<Record<string, FxUse[]>> = {
  warrior: [{ name: 'shield-block', ticks: 34, at: 'guard' }],
};

/** At least this long between two shields on one hero: the one before has finished. */
export const HERO_BLOCK_GAP_TICKS = 34;

export function heroBlockFx(heroType: string): readonly FxUse[] {
  return HERO_BLOCK_FX[heroType] ?? NONE;
}

/** A tower upgraded or specialized: a pillar of gold light rising from its foot, about a second long. */
const TOWER_UPGRADE_FX: FxUse[] = [{ name: 'upgrade-burst', ticks: 60, at: 'spot' }];

export function towerUpgradeFx(): readonly FxUse[] {
  return TOWER_UPGRADE_FX;
}

/** The upgrade burst for the tower standing on `spot` (the middle of its build spot). */
export function towerUpgradeSpawns(spot: { x: number; y: number }): FxSpawn[] {
  const y = spot.y + TOWER_FOOT;
  return fxSpawns(TOWER_UPGRADE_FX, { fromX: spot.x, fromY: y, x: spot.x, y, radius: 0 });
}

/**
 * How an enemy goes when killed: the boss in its dark blast, whatever killed it;
 * any other frozen one shatters, one killed by fire burns, and the rest go as
 * their kind does (a puff for most).
 */
export function enemyDeathFx(enemyType: string, cause: DeathCause = null): readonly FxUse[] {
  if (isBossLike(enemyType)) return BOSS_DEATH_FX;
  if (cause === 'frozen') return SHATTER_DEATH_FX;
  if (cause === 'burn') return BURN_DEATH_FX;
  return ENEMY_KIND_DEATH_FX[enemyType] ?? ENEMY_DEATH_FX;
}

/** The everyday puff, for a death past `MAX_SHOWY_DEATHS`. */
export function plainDeathFx(): readonly FxUse[] {
  return ENEMY_DEATH_FX;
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
  /** For a lob: see `FxUse.arc` and `FxUse.lift`. */
  lob?: { arc: number; lift: number };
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
    case 'lob':
      return [{ ...base, x: fromX, y: fromY, toX: x, toY: y, lob: { arc: use.arc ?? 0, lift: use.lift ?? 0 } }];
    case 'guard': {
      // Half a turn and mirrored top to bottom: mirrored left to right, still upright.
      const left = x < fromX;
      const feetY = fromY + FOOT_DROP;
      return [{ ...base, x: fromX, y: feetY, toX: fromX, toY: feetY, angle: left ? Math.PI : 0, mirror: left }];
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

/**
 * Where an effect is `age` ticks after it started (its delay already counted
 * out). A lob is drawn up off the floor by its height.
 */
export function fxPosition(spawn: FxSpawn, age: number): { x: number; y: number } {
  const floor = floorPosition(spawn, age);
  if (!spawn.lob) return floor;
  return { x: floor.x, y: floor.y - lobHeight(spawn.lob, age / spawn.ticks) };
}

/** The point on the floor under an effect `age` ticks after it started: straight from where it set off to where it goes. */
function floorPosition(spawn: Pick<FxSpawn, 'x' | 'y' | 'toX' | 'toY' | 'ticks'>, age: number): { x: number; y: number } {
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
