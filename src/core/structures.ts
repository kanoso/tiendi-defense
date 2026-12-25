import { newEnemy } from './enemies';
import { length, type Point } from './path';
import { heroMaxHp, isAlive, nestsOf, nestSpots, shrinesOf } from './queries';
import type { GameState, Level, NestState, Shot } from './types';

// The buildings that are part of a map (see `Structure`). A map without them
// goes through none of this and keeps nothing about them in its state.

/** Every nest of the level standing, with a whole wait ahead. Null when it has none. */
export function freshNests(level: Level): NestState[] | null {
  const nests = nestsOf(level).map((nest) => ({ hp: nest.maxHp, cooldownTicks: nest.intervalTicks }));
  return nests.length > 0 ? nests : null;
}

/** Stands the nests up in a state that says nothing about them, such as one from an older version. */
export function ensureNests(game: GameState, level: Level): void {
  if (game.nests !== undefined || !level.structures) return;
  const nests = freshNests(level);
  if (nests) game.nests = nests;
}

/**
 * Shrines heal the living heroes around them. Their beat follows the game's
 * tick, so there is nothing to keep in the state. Runs in every phase.
 */
export function healWithShrines(game: GameState, level: Level): void {
  if (!level.structures) return;
  for (const shrine of shrinesOf(level)) {
    if (game.tick % shrine.intervalTicks !== 0) continue;
    for (const hero of game.heroes) {
      if (!isAlive(hero) || length(hero.x - shrine.x, hero.y - shrine.y) > shrine.radius) continue;
      const maxHp = heroMaxHp(level, hero);
      if (hero.hp < maxHp) hero.hp = Math.min(maxHp, hero.hp + shrine.healAmount);
    }
  }
}

/**
 * Nests still standing count down and send their enemy onto the road (see
 * `Nest`). At its cap, a nest keeps the next one ready. With nothing left of
 * the wave but their own they send no more, so the wave always ends.
 */
export function sendFromNests(game: GameState, level: Level): void {
  if (!game.nests) return;
  const waveGoesOn =
    game.spawnQueue.length > 0 || game.rising.length > 0 || game.enemies.some((enemy) => enemy.nest === undefined && enemy.hp > 0);
  if (!waveGoesOn) return;
  const nests = nestsOf(level);
  game.nests.forEach((state, index) => {
    if (state.hp <= 0 || game.waveIndex + 1 < (nests[index].fromWave ?? 1)) return;
    if (state.cooldownTicks > 0) state.cooldownTicks--;
    if (state.cooldownTicks > 0) return;
    const nest = nests[index];
    const alive = game.enemies.filter((enemy) => enemy.nest === index && enemy.hp > 0).length;
    if (alive >= nest.maxAlive) return;
    const { path, distance } = nestSpots(level)[index];
    const sent = newEnemy(game, level, nest.enemy, path, distance, level.enemyTypes[nest.enemy].speed);
    sent.nest = index;
    game.enemies.push(sent);
    state.cooldownTicks = nest.intervalTicks;
  });
}

/**
 * A hero's blow on the nearest standing nest within `range` of it (the first
 * between two as near), or null when there is none. The one that brings it down
 * collects its gold.
 */
export function strikeNest(game: GameState, level: Level, from: Point, range: number, damage: number): Shot | null {
  if (!game.nests || damage <= 0) return null;
  const nests = nestsOf(level);
  let target = -1;
  let targetDistance = range;
  game.nests.forEach((state, index) => {
    if (state.hp <= 0) return;
    const distance = length(nests[index].x - from.x, nests[index].y - from.y);
    if (distance > targetDistance || (target >= 0 && distance === targetDistance)) return;
    target = index;
    targetDistance = distance;
  });
  if (target < 0) return null;
  const state = game.nests[target];
  const nest = nests[target];
  state.hp = Math.max(0, state.hp - damage);
  if (state.hp === 0) game.gold += nest.bounty;
  return { tick: game.tick, x: nest.x, y: nest.y };
}

/** Every wave starts with a whole wait ahead. What was done to the nests stays. */
export function restNests(game: GameState, level: Level): void {
  if (!game.nests) return;
  const nests = nestsOf(level);
  game.nests.forEach((state, index) => {
    state.cooldownTicks = nests[index].intervalTicks;
  });
}
