import { clamp, enemyPace, isAlive, type Enemy, type GameState, type Level } from '../core/simulation';
import { sharedRules } from '../data/rules';
import { SHIELD_COLOR } from './enemyEffects';
import type { Tint } from './unitMotion';

// How the frozen pass's enemies show what they do: a ghost is faint until
// something reveals it to the towers, and a berserker turns red as it enrages.
// Drawing only: read from the game state, never written back.

/** A ghost the towers cannot see: barely there. */
export const GHOST_HIDDEN_ALPHA = 0.3;
/** A ghost revealed to the towers: still a little see-through, but clear. */
export const GHOST_REVEALED_ALPHA = 0.85;
/** The pale blue a ghost is tinted when nothing else colours it. */
export const GHOST_TINT: Tint = { fill: false, color: 0xbfe6ff };

export function ghostAlpha(revealed: boolean): number {
  return revealed ? GHOST_REVEALED_ALPHA : GHOST_HIDDEN_ALPHA;
}

export interface RevealRing {
  x: number;
  y: number;
  radius: number;
}

/**
 * The areas where ghosts show to the towers, around every revealing tower and
 * living revealing hero. None while no ghost is on the road: they would only
 * clutter the map.
 */
export function revealRings(game: GameState, level: Level): RevealRing[] {
  let radius = 0;
  for (const enemy of game.enemies) {
    radius = Math.max(radius, level.enemyTypes[enemy.type].hidden?.revealRadius ?? 0);
  }
  if (radius <= 0) return [];
  const rings: RevealRing[] = [];
  for (const tower of game.towers) {
    if (level.towerTypes[tower.type].reveals !== true) continue;
    const slot = level.buildSlots[tower.slot];
    rings.push({ x: slot.x, y: slot.y, radius });
  }
  for (const hero of game.heroes) {
    if (level.heroTypes[hero.type].reveals === true && isAlive(hero)) rings.push({ x: hero.x, y: hero.y, radius });
  }
  return rings;
}

/** How enraged an enemy is, from 0 (unhurt, or it never enrages) to 1 (at its fastest). */
export function rage(level: Level, enemy: Enemy): number {
  const enrage = level.enemyTypes[enemy.type].enrage;
  if (!enrage || enrage.maxBoost <= 0) return 0;
  return clamp((enemyPace(level, enemy) - 1) / enrage.maxBoost, 0, 1);
}

/** How many shades of red rage goes through: more would not show. */
export const RAGE_TINT_SHADES = 32;

/** One tint per shade, made once: berserkers ask for theirs every frame. */
const RAGE_TINTS: readonly Tint[] = Array.from({ length: RAGE_TINT_SHADES }, (_, index) => {
  const t = (index + 1) / RAGE_TINT_SHADES;
  // Green and blue fall together from a pale pink towards pure red.
  const fade = Math.round(0xd0 - (0xd0 - 0x30) * t);
  return { fill: false, color: (0xff << 16) | (fade << 8) | fade };
});

/** From a faint flush to full red, as its rage grows. None while it is calm. */
export function rageTint(amount: number): Tint | null {
  if (amount <= 0) return null;
  const shade = Math.round(clamp(amount, 0, 1) * RAGE_TINT_SHADES);
  return RAGE_TINTS[Math.max(1, shade) - 1];
}

/** Rage past which a berserker flares up with a burst of red. */
export const RAGE_FLARE_AT = 0.5;

/** Whether its rage crossed the mark between two frames, going up. */
export function rageFlared(before: number, now: number): boolean {
  return before < RAGE_FLARE_AT && now >= RAGE_FLARE_AT;
}

// The fallen citadel's enemies reuse other enemies' sprites (see `ENEMY_STYLE`),
// tinted so they read as their own: the necromancer is the shaman in purple,
// the raised skeleton is the skeleton with a green glow, and the saboteur is
// the runner blackened with soot.

// The heart of the abyss's in the same way: the shield bearer is the armored
// warrior in gold, the brood mother the big zombie in dark violet, her
// spiderlings tiny zombies in a paler violet, and the Lord of the Portal the
// boss in crimson.

const OWN_TINTS: Readonly<Record<string, Tint>> = {
  necromancer: { fill: false, color: 0xc49cff },
  raised_skeleton: { fill: false, color: 0xa8ffa0 },
  saboteur: { fill: false, color: 0x9c8c7c },
  shield_bearer: { fill: false, color: SHIELD_COLOR },
  brood_mother: { fill: false, color: 0x8a5cc8 },
  spiderling: { fill: false, color: 0xd2a8ff },
  portal_lord: { fill: false, color: 0xff5a6a },
  // The dunes' and the woods': a drummer is a soldier in orange, a forest troll
  // an ogre gone green, a swamp witch a shaman in teal, a hatchling a small
  // sickly zombie. A sand worm is drawn whole (see `drawWorm`), in this colour.
  sand_worm: { fill: false, color: 0xb8484e },
  drummer: { fill: false, color: 0xffa04d },
  forest_troll: { fill: false, color: 0x8fd46a },
  swamp_witch: { fill: false, color: 0x5fd8bc },
  hatchling: { fill: false, color: 0xc9c65a },
};

/** How many rings a sand worm has behind its head, and how far apart they follow it, in px of road. */
export const WORM_SEGMENTS = 5;
const WORM_SPACING = 11;
const WORM_WRIGGLE_TICKS = 36;
const WORM_SWAY = 5;

/** Where a ring of a worm's body is: how far along the road, and how far to the side of it. */
export interface WormSegment {
  distance: number;
  side: number;
}

/** The body of a worm whose head is at `distance`, from the ring behind the head to its tail. */
export function wormTrail(distance: number, tick: number, enemyId: number): WormSegment[] {
  return Array.from({ length: WORM_SEGMENTS }, (_, index) => {
    const phase = ((tick + enemyId * 7) / WORM_WRIGGLE_TICKS) * Math.PI * 2 - index * 1.1;
    return { distance: Math.max(0, distance - WORM_SPACING * (index + 1)), side: Math.sin(phase) * WORM_SWAY };
  });
}

/** How many ticks apart a drummer's beats are: what he quickens is seen in the ring each one sends out. */
export const DRUM_BEAT_TICKS = 45;

/** How far into a beat a drummer is, from 0 to 1. */
export function drumBeat(tick: number, enemyId: number): number {
  return ((tick + enemyId * 13) % DRUM_BEAT_TICKS) / DRUM_BEAT_TICKS;
}

/** Enemies that arrive, show up and die as bosses do: those the rules mark boss-like (see `EnemyType.bossLike`). */
export function isBossLike(type: string): boolean {
  return sharedRules.enemyTypes[type]?.bossLike === true;
}

/** Whether enemies of this type are raised by a necromancer, rather than laid or split off. */
export function isRaisedType(level: Level, type: string): boolean {
  return Object.values(level.enemyTypes).some((other) => other.raise?.type === type);
}

/** What an enemy's view remembers of its shield last frame. */
export interface ShieldMemory {
  shield: number;
  ticks: number;
}

/**
 * Whether a shield seen last frame was broken by a hit since, `elapsed` ticks
 * later: it is gone while it still had ticks left to last. One that ran out of
 * time goes quietly.
 */
export function shieldBroke(before: ShieldMemory, now: number, elapsed: number): boolean {
  return before.shield > 0 && now <= 0 && before.ticks > elapsed;
}

/**
 * Brings `memory` up to the shield seen now, in place so it makes nothing new
 * every frame, and says whether a hit broke the one it remembered (see `shieldBroke`).
 */
export function trackShield(memory: ShieldMemory, shield: number, ticks: number, elapsed: number): boolean {
  const broke = shieldBroke(memory, shield, elapsed);
  memory.shield = shield;
  memory.ticks = ticks;
  return broke;
}

/** Whether (`x`, `y`) is within `margin` px of the part of the world in `view`. */
export function isInView(
  view: { x: number; y: number; width: number; height: number },
  x: number,
  y: number,
  margin: number,
): boolean {
  return x >= view.x - margin && x <= view.x + view.width + margin && y >= view.y - margin && y <= view.y + view.height + margin;
}

/** How many legs a spider has on each side of its body. */
export const SPIDER_LEGS_PER_SIDE = 4;
/** How many ticks a spider's legs take to step back and forth. */
const SPIDER_STEP_TICKS = 10;
const SPIDER_LEG_SWING = 0.35;
/**
 * How many ticks apart in their step two spiders with ids one apart are: a
 * third of a step, so a brood laid in a row does not scuttle in time.
 */
const SPIDER_STEP_OFFSET_TICKS = 3;

/**
 * How far each of a spider's legs on one side swings from where it rests, in
 * radians, on `tick`: neighbouring legs step against each other while it walks,
 * still while it stands. From game time and its id alone, so it freezes in a
 * pause. Written into `out`, which a caller drawing every frame keeps, and returned.
 */
export function spiderLegs(
  tick: number,
  enemyId: number,
  moving: boolean,
  out: number[] = new Array<number>(SPIDER_LEGS_PER_SIDE),
): number[] {
  const step = ((tick + enemyId * SPIDER_STEP_OFFSET_TICKS) / SPIDER_STEP_TICKS) * Math.PI * 2;
  for (let leg = 0; leg < SPIDER_LEGS_PER_SIDE; leg++) {
    out[leg] = moving ? Math.sin(step + (leg % 2) * Math.PI) * SPIDER_LEG_SWING : 0;
  }
  return out;
}

/** The colour an enemy is always drawn in when nothing else colours it, or null for its own art. */
export function enemyTint(type: string): Tint | null {
  return Object.hasOwn(OWN_TINTS, type) ? OWN_TINTS[type] : null;
}

/** A tower out of action is drawn grey and dark. */
const DISABLED_TINT: Tint = { fill: false, color: 0x6c6c6c };

export function disabledTint(disabled: boolean): Tint | null {
  return disabled ? DISABLED_TINT : null;
}

/** Where the sparks over a tower out of action are this tick, from its top, in px. */
export interface Spark {
  dx: number;
  dy: number;
}

/** Sparks change every few ticks, from game time alone: still in a pause, the same for every player. */
const SPARK_TICKS = 4;
const SPARK_PATTERNS: readonly (readonly Spark[])[] = [
  [{ dx: -9, dy: -4 }, { dx: 6, dy: -12 }],
  [{ dx: 3, dy: -2 }, { dx: -5, dy: -14 }, { dx: 12, dy: -7 }],
  [{ dx: -13, dy: -10 }, { dx: 8, dy: -3 }],
  [{ dx: 0, dy: -16 }, { dx: -7, dy: -6 }, { dx: 10, dy: -11 }],
];

/** The sparks over tower `towerId` on `tick`. Towers out of action together do not spark in step. */
export function sabotageSparks(tick: number, towerId: number): readonly Spark[] {
  const step = Math.floor(tick / SPARK_TICKS) + towerId;
  return SPARK_PATTERNS[((step % SPARK_PATTERNS.length) + SPARK_PATTERNS.length) % SPARK_PATTERNS.length];
}
