import { clamp, enemyPace, isAlive, type Enemy, type GameState, type Level } from '../core/simulation';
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

const OWN_TINTS: Readonly<Record<string, Tint>> = {
  necromancer: { fill: false, color: 0xc49cff },
  raised_skeleton: { fill: false, color: 0xa8ffa0 },
  saboteur: { fill: false, color: 0x9c8c7c },
};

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
