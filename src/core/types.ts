import type { Path, Point } from './path';
import type { Rng } from './rng';
import type { EndlessRules, PendingSpawn, Wave } from './waves';

export const TICKS_PER_SECOND = 60;
export const STEP_MS = 1000 / TICKS_PER_SECOND;

// --- level definition: what a map and its units are, never changes in play ---

export interface EnemyType {
  maxHp: number;
  /** Pixels per second. */
  speed: number;
  /** Gold awarded when killed. */
  bounty: number;
  /** Lives lost when it reaches the exit. */
  livesCost: number;
  /** Damage per hit against the hero that blocks it. */
  damage: number;
  attackIntervalTicks: number;
  /** Experience shared with the heroes near it when it dies. */
  xp: number;
  /** Fraction of physical damage it shrugs off (0.4 = takes 60 %). Magic ignores it. */
  armor: number;
  /** Flying enemies cannot be blocked and are out of reach of ground-only attacks. */
  flying: boolean;
  /** Fraction by which stuns and freezes on it are shortened (0.5 = half as long). Zero if missing. */
  stunResist?: number;
  // The traits below belong to a few enemies only; missing means off.
  /** Fraction of magic damage it shrugs off: the mirror of `armor`, which only stops physical. */
  magicResist?: number;
  /** Heals the other enemies around it, never itself. */
  healAura?: HealAura;
  /** The first time it is killed it gets back up where it fell. */
  revive?: Revive;
  /** When killed it falls apart into several smaller enemies. */
  splitInto?: Split;
  /**
   * Towers cannot pick it as a target unless something that reveals is near it.
   * Heroes always can, and splash still lands on it.
   */
  hidden?: Hidden;
  /** Walks faster the more health it has lost. */
  enrage?: Enrage;
  /** When another enemy dies for good near it, raises a summoned one where it fell. */
  raise?: Raise;
  /** Puts the nearest tower in its reach out of action for a while. */
  sabotage?: Sabotage;
  /** Wraps the other enemies around it in shields that soak up damage. */
  shield?: ShieldAura;
  /** Lays small enemies behind it on the road as it walks. */
  brood?: Brood;
  /** Goes under the ground on a cycle, out of everyone's reach while it is there. */
  burrow?: Burrow;
  /** Quickens the other enemies around it. */
  drums?: Drums;
  /** Heals itself once nothing has hurt it for a while. */
  regen?: Regen;
  /** Keeps the nearest hero in its reach from using abilities for a while. */
  curse?: Curse;
  /**
   * Brought onto the road by another enemy or a nest rather than sent by a wave. Nothing
   * is raised from its death. Missing means no.
   */
  summoned?: boolean;
  /**
   * A boss: necromancers never raise one, and it arrives, shows and dies as a
   * boss does on screen. Missing means no.
   */
  bossLike?: boolean;
}

/**
 * When an enemy dies for good within `radius` of a living necromancer that is
 * not stunned and whose spell is ready, the necromancer raises one `type`
 * where it fell, on the same road, and waits `cooldownTicks` before it can
 * again. Never from boss-like enemies, the kinds in `except`, summoned
 * enemies or another raiser. With several ready in reach, the first on the road raises.
 * Its wait is kept in `Enemy.healCooldownTicks`.
 */
/** The traits that keep their wait in `Enemy.healCooldownTicks`: an enemy type has at most one. */
export const TIMED_TRAITS = ['healAura', 'raise', 'sabotage', 'shield', 'brood', 'burrow', 'regen', 'curse'] as const;

export interface Raise {
  radius: number;
  /** Key into the level's enemy types: what it raises. */
  type: string;
  cooldownTicks: number;
  /** Enemy types whose deaths it never raises from, such as bosses. */
  except: readonly string[];
}

/**
 * A saboteur that is neither stunned nor held by a hero, and whose tools are
 * ready, puts the nearest working tower within `radius` out of action for
 * `disableTicks` (the lower slot when two are as near), then waits
 * `cooldownTicks`. Its wait is kept in `Enemy.healCooldownTicks`.
 */
export interface Sabotage {
  radius: number;
  disableTicks: number;
  cooldownTicks: number;
}

/**
 * A bearer that is alive, not stunned and whose shields are ready gives every
 * other living enemy within `radius` (edge included) that has no shield one
 * that soaks up `amount` damage, grown by the wave like health, then waits
 * `intervalTicks`. With nobody to shield it keeps them ready. A shield never
 * stacks or refreshes: one with some left is passed over. It soaks up damage of
 * both kinds after armor or magic resistance, before any health is lost, and
 * fades after `durationTicks` if nothing breaks it first. The bearer's wait is
 * kept in `Enemy.healCooldownTicks`; each shield in `Enemy.shield`.
 */
export interface ShieldAura {
  radius: number;
  amount: number;
  intervalTicks: number;
  durationTicks: number;
}

/**
 * A mother that is alive, neither stunned nor held by a hero, and whose next
 * egg is ready lays one `type` `behind` px back on her road (never off its
 * start), then waits `intervalTicks`. She keeps at most `max` of her own alive:
 * at the cap she waits, ready, until one dies. Each one laid remembers her in
 * `Enemy.mother`. A wave sends her with a whole wait ahead, kept in
 * `Enemy.healCooldownTicks`.
 */
export interface Brood {
  /** Key into the level's enemy types: what she lays. */
  type: string;
  intervalTicks: number;
  max: number;
  behind: number;
}

/**
 * Walks `surfaceTicks` in the open, then `undergroundTicks` under it, over and
 * over. Underground nothing can pick, hit, slow, stun or block it, but it keeps
 * walking; going under frees it from the hero that held it. A stun stops the
 * wait. What is left of the stretch it is on is kept in
 * `Enemy.healCooldownTicks`, and where it is in `Enemy.burrowed`.
 */
export interface Burrow {
  surfaceTicks: number;
  undergroundTicks: number;
}

/**
 * While it lives and is not stunned, every other enemy within `radius` (edge
 * included) walks `boost` faster, as a fraction. Boosts never add up: the best
 * one in reach counts. Slows apply on top. Nothing is kept in the state.
 */
export interface Drums {
  radius: number;
  boost: number;
}

/**
 * Gives itself back `hpFraction` of its full health every `intervalTicks`, the
 * first time `delayTicks` after the last hit that did any damage. Its wait is
 * kept in `Enemy.healCooldownTicks`.
 */
export interface Regen {
  delayTicks: number;
  intervalTicks: number;
  hpFraction: number;
}

/**
 * A witch that is neither stunned nor held by a hero, and whose spell is ready,
 * curses the nearest living hero within `radius` that is not cursed yet (the
 * first in the list when two are as near): it cannot use abilities for
 * `durationTicks`. She then waits `cooldownTicks`, kept in
 * `Enemy.healCooldownTicks`; the curse is kept in `Hero.cursedTicks`.
 */
export interface Curse {
  radius: number;
  durationTicks: number;
  cooldownTicks: number;
}

export interface Hidden {
  /**
   * How close a revealing tower (see `TowerType.reveals`) or a living revealing
   * hero (see `HeroType.reveals`) has to stand for every tower to see it.
   */
  revealRadius: number;
}

export interface Enrage {
  /**
   * Extra speed near death, as a fraction of its own: its speed is multiplied by
   * 1 + maxBoost × the share of health lost. Slows apply on top.
   */
  maxBoost: number;
}

export interface HealAura {
  radius: number;
  /** Health given back to each wounded enemy in the radius on every heal. */
  amount: number;
  /** Ticks between two heals. It only heals when someone near is wounded. */
  intervalTicks: number;
}

export interface Revive {
  /** Health it gets back up with, as a fraction of its maximum. */
  hpFraction: number;
  /** Ticks it lies on the road before it stands. Nothing can touch it meanwhile. */
  delayTicks: number;
}

export interface Split {
  /** Key into the level's enemy types. */
  type: string;
  count: number;
  /** Pixels along the road between two of them, spread around where it fell. */
  spacing: number;
}

export type DamageType = 'physical' | 'magic';

export interface AbilityZone {
  durationTicks: number;
  /** Ticks between two pulses. Healing and damage happen on each pulse. */
  intervalTicks: number;
  /** Speed multiplier for the enemies inside. One means no slow. */
  slowFactor: number;
  /** Health restored to each hero inside on every pulse. */
  healAmount: number;
  /** Damage to each enemy inside on every pulse, of the ability's damage type. */
  damage: number;
  /** The ground burns: every pulse sets each enemy inside on fire. Missing for no fire. */
  burn?: Burn;
}

export interface Ability {
  cooldownTicks: number;
  /** True when the player picks where it lands; false when it centers on the hero. */
  targeted: boolean;
  /** Furthest a targeted ability may land from the hero. */
  castRange: number;
  radius: number;
  damage: number;
  stunTicks: number;
  /** A lasting area left behind, if any. */
  zone: AbilityZone | null;
  damageType: DamageType;
  /** False for ground effects, which leave flying enemies untouched. */
  hitsFlying: boolean;
  /** Hero level from which it can be used. */
  unlockLevel: number;
}

export interface HeroType {
  /** Pixels per second. */
  moveSpeed: number;
  range: number;
  damage: number;
  attackIntervalTicks: number;
  maxHp: number;
  /** Enemies it can hold in place at once. Zero for heroes that do not block. */
  blockCount: number;
  /** Attacks also hit enemies this close to the target. Zero for single target. */
  splashRadius: number;
  /** Speed multiplier applied to enemies it hits. One means no slow. */
  slowFactor: number;
  slowTicks: number;
  /** Health restored to the most wounded ally in `healRange`. Zero for no healing. */
  healAmount: number;
  healIntervalTicks: number;
  healRange: number;
  /** In the order the player triggers them. May be empty. */
  abilities: readonly Ability[];
  damageType: DamageType;
  /** False for heroes whose attacks cannot reach flying enemies. */
  hitsFlying: boolean;
  /** While alive, shows hidden enemies near it to every tower. Missing means no. */
  reveals?: boolean;
  // The traits below are given by talents (see `data/talents.ts`); missing means off.
  /** Fraction of the target's armor its basic attack ignores, from 0 to 1. */
  armorPierce?: number;
  /** Extra enemies its basic attack jumps to, each the nearest one not hit yet within `chainRange` px. */
  chainJumps?: number;
  chainRange?: number;
  /** Share of every blow it takes that goes back to the enemy that dealt it, as magic damage: armor does not stop it, magic resistance and shields do. */
  thorns?: number;
  /** Quickens the towers around it. */
  blessing?: Blessing;
  /**
   * With it in the team, standing or not, every fallen hero waits this share
   * less to return. Shares never add up: the best counts.
   */
  fasterReturn?: number;
}

/**
 * While the hero lives, every tower within `radius` (edge included) fires
 * `haste` more often, as a fraction. Blessings never add up: the best one in
 * reach counts, as the tower fires. Nothing is kept in the state.
 */
export interface Blessing {
  radius: number;
  haste: number;
}

export interface TowerLevel {
  /** Gold to build (first level) or to upgrade into this level. */
  cost: number;
  damage: number;
  range: number;
  attackIntervalTicks: number;
  /** Attacks also hit enemies this close to the target. Zero for single target. */
  splashRadius: number;
  /** Speed multiplier applied to enemies it hits. One means no slow. */
  slowFactor: number;
  slowTicks: number;
  damageType: DamageType;
  /** False for towers whose attacks cannot reach flying enemies. */
  hitsFlying: boolean;
  // The fields below are only set by specialized levels; missing means off.
  /** Different enemies struck by each shot, each picked like the first. One if missing. */
  targets?: number;
  /** Fraction of the target's armor ignored by physical damage, from 0 to 1. */
  armorPierce?: number;
  /** Ticks the main target is frozen: it cannot move or attack. */
  stunTicks?: number;
  /** Extra enemies the shot jumps to after the first, each the nearest one not hit yet. */
  chainJumps?: number;
  /** Furthest a jump can reach from the last enemy hit. */
  chainRange?: number;
  /** Sets everything it hits on fire, splash included. */
  burn?: Burn;
  /**
   * It aims at nobody: it shakes the ground, hitting and stunning (`stunTicks`)
   * everything on it within `range`, a buried worm included, which it throws up
   * to the surface. It takes someone it can see, or a buried worm, to set it off.
   */
  quake?: boolean;
}

/**
 * Fire on an enemy: `damage`, magic, on every beat (see
 * `BURN_PULSE_TICKS`) for `durationTicks`. Two fires never add up: one as strong
 * or stronger takes over, with its own time, and a weaker one changes nothing.
 * While it burns, a troll does not heal itself. Going under the ground, or lying
 * down to rise again, puts it out. Kept in `Enemy.burnTicks` and `burnDamage`.
 */
export interface Burn {
  damage: number;
  durationTicks: number;
}

/**
 * A specialization a tower can take once it reaches its last base level. The
 * two levels come after the base ones: a tower picks a branch instead of a plain
 * upgrade, and then upgrades within it.
 */
export interface TowerBranch {
  id: string;
  /** Shown to the player. */
  name: string;
  /** One line about what it does, shown to the player. */
  blurb: string;
  levels: readonly [TowerLevel, TowerLevel];
}

export interface TowerType {
  levels: readonly TowerLevel[];
  /** What it may specialize into after its last level. Missing for none. */
  branches?: readonly TowerBranch[];
  /** At any level or branch, shows hidden enemies near it to every tower. Missing means no. */
  reveals?: boolean;
  /** Only maps that name it in `Level.specialTowers` offer it. Missing for a tower every map has. */
  special?: boolean;
}

/** A place where a tower may be built. */
export interface BuildSlot extends Point {
  /**
   * Gold to clear the rocks that block it before anything can be built there.
   * Missing for a slot that is open from the start.
   */
  clearCost?: number;
}

/**
 * A holy place: every `intervalTicks` it gives `healAmount` health back to each
 * living hero within `radius` (edge included). Always on; nothing destroys it.
 */
export interface Shrine extends Point {
  kind: 'shrine';
  /** How it is drawn: an oasis among ruins, or a circle of old standing stones. The rules never read it. */
  look: 'oasis' | 'stones';
  radius: number;
  healAmount: number;
  intervalTicks: number;
}

/**
 * An enemy nest. During a wave it sends one `enemy` every `intervalTicks` onto
 * the nearest point of the nearest road, never with more than `maxAlive` of its
 * own on the map, only from wave `fromWave` (counted from 1, the first when
 * missing) and only while the wave has enemies of its own left. Heroes
 * in reach attack it when they have no enemy to fight; towers and abilities
 * never do. Destroyed, it pays `bounty` gold and stays down for the rest of the
 * game. Its health is kept in `GameState.nests`.
 */
export interface Nest extends Point {
  kind: 'nest';
  maxHp: number;
  bounty: number;
  /** Key into the level's enemy types: what it sends. */
  enemy: string;
  intervalTicks: number;
  maxAlive: number;
  fromWave?: number;
}

/** A building that is part of the map, with an effect of its own. */
export type Structure = Shrine | Nest;

export interface HeroSpawn {
  type: string;
  x: number;
  y: number;
}

export interface Level {
  width: number;
  height: number;
  /** Roads the enemies walk. Most maps have one; a wave group picks its own. */
  paths: readonly Path[];
  /** Scripted waves, in order. Empty in endless mode. */
  waves: readonly Wave[];
  /** How to keep making waves once the scripted ones run out. Null ends the game there. */
  endless: EndlessRules | null;
  /** Points for every wave survived. Kills score their bounty. */
  scorePerWave: number;
  startingGold: number;
  startingLives: number;
  /** Random speed variation per enemy, as a fraction (0.1 = ±10 %). */
  speedJitter: number;
  /** Extra enemy health per wave after the first, as a fraction of the base. */
  waveHpGrowth: number;
  enemyTypes: Readonly<Record<string, EnemyType>>;
  heroTypes: Readonly<Record<string, HeroType>>;
  /** Ticks a fallen hero waits before returning at its spawn point. */
  heroRespawnTicks: number;
  heroes: readonly HeroSpawn[];
  /** Heroes this close to a kill share its experience. */
  xpRange: number;
  /** Total experience needed for each level, starting with level 1 at zero. */
  xpThresholds: readonly number[];
  /** Extra health and damage per level above the first, as a fraction. */
  levelBonus: number;
  towerTypes: Readonly<Record<string, TowerType>>;
  /**
   * Places where a tower may be built. A slot is identified by its index, so
   * new ones only ever go at the end: saved games and bots refer to the others.
   */
  buildSlots: readonly BuildSlot[];
  /** Buildings that stand on the map from the start. Missing for none. */
  structures?: readonly Structure[];
  /** Fraction of the gold invested in a tower that selling it gives back. */
  sellRefund: number;
  /**
   * Whether towers at their last base level may take one of their branches here.
   * Missing means no: a map opts in. Towers that took a branch before (an old
   * save) keep it, and keep upgrading within it, either way.
   */
  towerBranches?: boolean;
  /**
   * The special towers (see `TowerType.special`) that may be built here. Missing
   * for none: an order to build one is refused, wherever it comes from.
   */
  specialTowers?: readonly string[];
}

// --- game state: everything that changes while playing ---

export interface Enemy {
  id: number;
  type: string;
  /** Index of the level path it walks. */
  path: number;
  /** Distance travelled along its path, in pixels. */
  distance: number;
  hp: number;
  /** Health it spawned with: its type's, grown by the wave it belongs to. */
  maxHp: number;
  speed: number;
  /** Id of the hero holding it in place, if any. */
  blockedBy: number | null;
  attackCooldownTicks: number;
  /** Ticks of slow left. While positive, it moves at `slowFactor` of its speed. */
  slowTicks: number;
  slowFactor: number;
  /** Ticks left unable to move or attack. */
  stunTicks: number;
  /**
   * Ticks until its trait can act again: a heal aura's next heal, a
   * necromancer's next raise, a saboteur's next sabotage, a bearer's next
   * shields, a brood mother's next egg, a worm's next dive or return, a
   * troll's next healing, a witch's next curse. Unused by the others.
   *
   * One counter for all of them, so an enemy type may have at most one of
   * these timed traits (`TIMED_TRAITS`): two would share and reset each
   * other's wait. A rules test checks every map. Kept as one field, under its
   * old name, so saved and shared states hash as they always did.
   */
  healCooldownTicks: number;
  /** Whether it already got back up once: the next death is for good. */
  revived: boolean;
  // The fields below only exist on enemies that have them; missing means none.
  // States from before shields and broods lack them, and hash as they did.
  /** Damage its shield still soaks up before health is lost (see `ShieldAura`). */
  shield?: number;
  /** Ticks until its shield fades. */
  shieldTicks?: number;
  /** Id of the brood mother that laid it (see `Brood`), kept after she dies. */
  mother?: number;
  /** Whether it is under the ground right now (see `Burrow`). */
  burrowed?: boolean;
  /** Ticks of fire left on it, and what each beat of it takes (see `Burn`). */
  burnTicks?: number;
  burnDamage?: number;
  /** Which nest sent it, by its place in `GameState.nests`. */
  nest?: number;
}

/** A killed enemy that will get back up. Off the road meanwhile: nothing can touch it. */
export interface RisingEnemy {
  /** As it was killed; it stands up with the same id, at the same spot. */
  enemy: Enemy;
  ticksLeft: number;
}

/** Where and when something landed. Kept only so the renderer can draw it. */
export interface Shot {
  tick: number;
  x: number;
  y: number;
  /**
   * Every enemy struck directly (not by splash), in the order it was hit. Only
   * shots that hit several enemies, or freeze them, record it.
   */
  struck?: readonly StruckEnemy[];
}

export interface StruckEnemy {
  id: number;
  x: number;
  y: number;
}

export interface Hero {
  id: number;
  type: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hp: number;
  /** Ticks left until it returns. Zero while the hero is alive. */
  respawnTicks: number;
  xp: number;
  /** Starts at 1. */
  level: number;
  cooldownTicks: number;
  healCooldownTicks: number;
  /** Ticks until each ability is ready again, in the order of the hero type's abilities. */
  abilityCooldowns: number[];
  /**
   * Ticks left cursed by a witch, unable to use abilities. Zero or missing
   * while it is not. Always zero between waves.
   */
  cursedTicks?: number;
  lastShot: Shot | null;
  lastHeal: Shot | null;
  lastCast: Cast | null;
}

/** A shot that came from an ability: which one, by its index on the hero. */
export interface Cast extends Shot {
  ability: number;
}

export interface Tower {
  id: number;
  slot: number;
  type: string;
  /**
   * Counts the base levels first, then those of its branch: past the base
   * levels it always has one.
   */
  level: number;
  /** Id of the branch it specialized into, or null before it does. */
  branch: string | null;
  /** Total gold spent on it, used to compute the sale price. */
  invested: number;
  cooldownTicks: number;
  /**
   * Ticks left out of action, put there by a saboteur: it does not fire. Zero
   * or missing (towers built before saboteurs existed) while it works. Always
   * zero between waves.
   */
  disabledTicks?: number;
  lastShot: Shot | null;
}

/** A lasting area left by an ability. */
export interface Zone extends AbilityZone {
  x: number;
  y: number;
  radius: number;
  ticksLeft: number;
  /** Ticks until the next pulse. */
  pulseCooldownTicks: number;
  damageType: DamageType;
  hitsFlying: boolean;
}

/** How a nest of the level is doing. */
export interface NestState {
  /** Zero once destroyed. Kept between waves. */
  hp: number;
  /** Ticks until it can send its next enemy. A wave starts with a whole wait ahead. */
  cooldownTicks: number;
}

export type Phase = 'preparing' | 'wave' | 'won' | 'lost';

export interface GameState {
  tick: number;
  phase: Phase;
  /** Wave being fought, or the next one to start while preparing. */
  waveIndex: number;
  /** Ticks since the current wave started. */
  waveTick: number;
  spawnQueue: PendingSpawn[];
  nextEnemyId: number;
  enemies: Enemy[];
  /** Killed enemies lying on the road until they get back up, in the order they fell. */
  rising: RisingEnemy[];
  heroes: Hero[];
  nextTowerId: number;
  towers: Tower[];
  /** Slots that started blocked and were cleared, by index, in increasing order. */
  clearedSlots: number[];
  zones: Zone[];
  /** One for each nest among the level's structures, in order. Missing on a map without nests. */
  nests?: NestState[];
  lives: number;
  gold: number;
  score: number;
  rng: Rng;
}

/**
 * Everything a player can do. Input never touches the state directly: it is
 * queued as commands and applied by `step`, so the same command stream replays
 * identically on another machine.
 */
export type Command =
  | { type: 'startWave' }
  | { type: 'moveHero'; heroId: number; x: number; y: number }
  /**
   * `ability` is its index on the hero. `x` and `y` are where a targeted ability
   * lands; otherwise they are ignored.
   */
  | { type: 'useAbility'; heroId: number; ability: number; x: number; y: number }
  | { type: 'buildTower'; slot: number; tower: string }
  | { type: 'upgradeTower'; slot: number }
  /** Takes a tower at its last base level into one of its branches. */
  | { type: 'specializeTower'; slot: number; branch: string }
  | { type: 'sellTower'; slot: number }
  /** Pays to clear a blocked slot, which stays open for the rest of the game. */
  | { type: 'clearSlot'; slot: number };
