import { isNestStanding, nestsOf, type GameState, type Level, type Nest } from '../core/simulation';

// What the buildings of a map, and the fire on its enemies, look like at each
// moment: worked out from the game state and its tick alone, so it holds still
// in a pause and is the same for every player. Drawn by `structures.ts`.

/** How far into its beat a shrine that heals every `intervalTicks` is, from 0 as it heals up to 1. */
export function shrinePulse(tick: number, intervalTicks: number): number {
  return (tick % intervalTicks) / intervalTicks;
}

export interface NestLook {
  standing: boolean;
  /** Whether it already sends its enemies (see `Nest.fromWave`). */
  awake: boolean;
  /** Share of its health left, or null when there is no bar to show: whole, or destroyed. */
  health: number | null;
}

export function nestLook(game: GameState, nest: Nest, index: number): NestLook {
  if (!isNestStanding(game, index)) return { standing: false, awake: false, health: null };
  const hp = game.nests![index].hp;
  return {
    standing: true,
    awake: game.waveIndex + 1 >= (nest.fromWave ?? 1),
    health: hp < nest.maxHp ? hp / nest.maxHp : null,
  };
}

/** The nests already destroyed, by their place in the level's list. */
export function fallenNests(game: GameState, level: Level): number[] {
  return nestsOf(level).flatMap((_, index) => (isNestStanding(game, index) ? [] : [index]));
}

/** What to tell the players about the nests destroyed since only those in `before` were. Null for nothing new. */
export function fallenNestNotice(before: readonly number[], game: GameState, level: Level): string | null {
  const nests = nestsOf(level);
  const fresh = fallenNests(game, level).filter((index) => !before.includes(index));
  if (fresh.length === 0) return null;
  const gold = fresh.reduce((sum, index) => sum + nests[index].bounty, 0);
  return `${fresh.length === 1 ? '¡Nido destruido!' : `¡${fresh.length} nidos destruidos!`} +${gold} de oro`;
}

export interface FlameTongue {
  dx: number;
  height: number;
}

/** How many tongues of fire lick up a burning enemy, and how long each one's flicker takes. */
const FLAME_TONGUES = 3;
const FLAME_FLICKER_TICKS = 14;

/** The tongues of fire on enemy `enemyId`, `radius` px from its middle to its side. */
export function flameTongues(tick: number, enemyId: number, radius: number): FlameTongue[] {
  return Array.from({ length: FLAME_TONGUES }, (_, index) => {
    const phase = ((tick + enemyId * 5 + index * 4.7) / FLAME_FLICKER_TICKS) * Math.PI * 2;
    return {
      dx: (index - (FLAME_TONGUES - 1) / 2) * radius * 0.7 + Math.sin(phase) * radius * 0.15,
      height: radius * (0.9 + 0.35 * Math.sin(phase * 1.3 + index)),
    };
  });
}
