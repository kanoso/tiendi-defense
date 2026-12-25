import type { Level } from '../src/core/simulation';
import type { Bot } from './bots';

// The build orders of the strongest scripted player, shared by the reports.
// Every map has eight open build slots, so they work on all of them.

export const MIXED_TOWERS = [
  { slot: 1, tower: 'archery' },
  { slot: 2, tower: 'archery' },
  { slot: 0, tower: 'cannon' },
  { slot: 4, tower: 'arcane' },
  { slot: 5, tower: 'archery' },
  { slot: 3, tower: 'ice' },
  { slot: 6, tower: 'arcane' },
  { slot: 7, tower: 'archery' },
];

// Every map also has four blocked spots after those, slots 8 to 11, cheapest first.
const EXTRA_SPOTS = [
  { slot: 8, tower: 'archery' },
  { slot: 9, tower: 'cannon' },
  { slot: 10, tower: 'archery' },
  { slot: 11, tower: 'arcane' },
];

/** What goes on the spots past the first twelve, on the maps larger than the screen. */
const MORE_SPOT_TOWERS = ['archery', 'cannon', 'arcane', 'ice'];

export const BRANCHES = { archery: 'lluvia', cannon: 'bombarda', ice: 'escarcha', arcane: 'rayo' };

/**
 * The strongest player with only the towers every map has, who leaves the nests
 * alone. It spends the gold left over on specializations, then on clearing the
 * blocked spots and building on them. On a map without branches it only does
 * the spots (see `onLevel`).
 */
export const BEST: Bot = {
  name: 'mixed + branches + abilities',
  build: MIXED_TOWERS,
  usesAbilities: true,
  branches: BRANCHES,
  extraSpots: EXTRA_SPOTS,
};

/**
 * The bot as it plays that level: one that would specialize only takes spots
 * where the map has no branches, and one that takes spots takes every spot the
 * map has past the first twelve too, in order.
 */
export function onLevel(level: Level, given: Bot): Bot {
  const bot = given.extraSpots ? { ...given, extraSpots: [...given.extraSpots, ...moreSpots(level)] } : given;
  if (level.towerBranches === true || !bot.branches) return bot;
  return { ...bot, name: bot.name.replace('branches', 'spots'), branches: undefined };
}

function moreSpots(level: Level): { slot: number; tower: string }[] {
  return level.buildSlots
    .slice(12)
    .map((_, index) => ({ slot: 12 + index, tower: MORE_SPOT_TOWERS[index % MORE_SPOT_TOWERS.length] }));
}
