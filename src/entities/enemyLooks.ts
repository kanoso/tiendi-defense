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
