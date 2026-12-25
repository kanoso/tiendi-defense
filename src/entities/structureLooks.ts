import { isNestStanding, type GameState, type Nest } from '../core/simulation';

// What the buildings of a map, and the fire on its enemies, look like at each
// moment: worked out from the game state and its tick alone, so it holds still
// in a pause and is the same for every player. Drawn by `structures.ts`.

/** An oasis among ruins in the sand, or a circle of old standing stones in the forest. */
export type ShrineLook = 'oasis' | 'stones';

export function shrineLook(mapId: string): ShrineLook {
  return mapId === 'cursed_dunes' ? 'oasis' : 'stones';
}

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
