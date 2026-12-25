import { isTowerOffered, nestsOf, respawnTicksOf, step, type GameState, type Level } from '../core/simulation';
import { withStateDefaults } from '../core/stateDefaults';
import { applyDifficulty, DIFFICULTY_IDS, findDifficulty, type DifficultyId } from '../data/difficulty';
import { asEndless } from '../data/endless';
import { findMap, MAP_IDS } from '../data/maps';
import type { GameMode } from '../data/modes';
import { applyHeroRanks, applyHeroTalents } from './upgrades';

// A game left between two waves, to be picked up later on this device or
// another one. What comes back from storage or the server may be old, edited by
// hand or broken, so it is checked thoroughly before the game trusts it.

export const SAVED_GAME_VERSION = 1;

export interface SavedGame {
  version: number;
  /** Tells this game from any other, so finishing it only clears its own save. */
  gameId: string;
  mapId: string;
  difficulty: DifficultyId;
  mode: GameMode;
  /** When it was saved, to keep the latest one between devices. */
  savedAt: string;
  state: GameState;
}

/** The level a player meets on a map: at that difficulty, with their hero ranks and talents, in that mode. */
export function playerLevel(
  mapId: string,
  difficulty: DifficultyId,
  mode: GameMode,
  heroRanks: Readonly<Record<string, number>>,
  heroTalents: Readonly<Record<string, string>> = {},
): Level {
  const map = findMap(mapId);
  const atDifficulty = applyDifficulty(map.level, difficulty);
  const withRanks = applyHeroRanks(applyHeroTalents(atDifficulty, heroTalents), heroRanks);
  return mode === 'endless' ? asEndless(withRanks, map.endlessExtras, map.endlessHpGrowth) : withRanks;
}

/** A save of the game as it is now. A copy: the game going on does not change it. */
export function makeSavedGame(game: {
  gameId: string;
  mapId: string;
  difficulty: DifficultyId;
  mode: GameMode;
  state: GameState;
}): SavedGame {
  return {
    version: SAVED_GAME_VERSION,
    gameId: game.gameId,
    mapId: game.mapId,
    difficulty: game.difficulty,
    mode: game.mode,
    savedAt: new Date().toISOString(),
    state: structuredClone(game.state),
  };
}

/**
 * The state a saved game goes on from, on the level as the player meets it now:
 * ranks and talents changed since then count, as in a new game. A hero that was
 * down never waits longer than one falling now would. A copy: the save stays.
 */
export function resumedState(saved: SavedGame, level: Level): GameState {
  const state = structuredClone(saved.state);
  const wait = respawnTicksOf(level);
  for (const hero of state.heroes) hero.respawnTicks = Math.min(hero.respawnTicks, wait);
  return state;
}

/** For the menu: the map, how hard, and the wave it goes on from. */
export function describeSavedGame(saved: SavedGame): string {
  const map = findMap(saved.mapId);
  const parts = [map.name, findDifficulty(saved.difficulty).name];
  const wave = saved.state.waveIndex + 1;
  if (saved.mode === 'endless') parts.push('Sin fin', `oleada ${wave}`);
  else parts.push(`oleada ${wave}/${map.level.waves.length}`);
  return parts.join(' · ');
}

/** The save made last, of the two. */
export function newerSavedGame(a: SavedGame | null, b: SavedGame | null): SavedGame | null {
  if (!a || !b) return a ?? b;
  return Date.parse(b.savedAt) > Date.parse(a.savedAt) ? b : a;
}

// --- checking what comes back ----------------------------------------------------

type Data = Record<string, unknown>;

const isData = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isWhole = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
/**
 * Highest id, or next id, a save may hold: far beyond any real game, and far
 * enough below 2^53 that counting on from it never repeats an id.
 */
const MAX_ID = 1_000_000_000;
/** A count of ticks: any finite number from zero up. */
const isTicks = (value: unknown): boolean => isNumber(value) && value >= 0;
const isNullOr = (value: unknown, check: (value: unknown) => boolean): boolean => value === null || check(value);
const isPoint = (value: unknown): boolean => isData(value) && isNumber(value.x) && isNumber(value.y);

/** A saved game that can be played, or null if anything about it is off. */
export function parseSavedGame(raw: unknown): SavedGame | null {
  if (!isData(raw) || raw.version !== SAVED_GAME_VERSION) return null;
  const { gameId, mapId, difficulty, mode, savedAt, state } = raw;
  if (typeof gameId !== 'string' || gameId === '' || gameId.length > 64) return null;
  if (typeof mapId !== 'string' || !MAP_IDS.includes(mapId)) return null;
  if (!DIFFICULTY_IDS.includes(difficulty as DifficultyId)) return null;
  if (mode !== 'campaign' && mode !== 'endless') return null;
  if (typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt))) return null;

  // Checked against the map as anyone would play it; ranks and talents do not change its shape.
  const level = playerLevel(mapId, difficulty as DifficultyId, mode, {});
  if (!isPlayableState(state, level)) return null;

  const saved = {
    version: SAVED_GAME_VERSION,
    gameId,
    mapId,
    difficulty: difficulty as DifficultyId,
    mode,
    savedAt,
    state: withStateDefaults(state as unknown as GameState),
  } satisfies SavedGame;
  return playsOn(saved.state, level) ? saved : null;
}

function isPlayableState(state: unknown, level: Level): boolean {
  if (!isData(state)) return false;
  // Saved only between waves of a game still going on.
  if (state.phase !== 'preparing') return false;
  const lastWave = level.endless ? Number.MAX_SAFE_INTEGER : level.waves.length - 1;
  if (!isWhole(state.tick, 0) || !isWhole(state.waveIndex, 1, lastWave) || !isNumber(state.waveTick)) return false;
  if (!isWhole(state.lives, 1, 10_000) || !isNumber(state.gold) || state.gold < 0) return false;
  if (!isNumber(state.score) || state.score < 0) return false;
  if (!isWhole(state.nextEnemyId, 1, MAX_ID) || !isWhole(state.nextTowerId, 1, MAX_ID)) return false;
  if (!isData(state.rng) || !isNumber(state.rng.state)) return false;
  // Between waves the road is empty.
  if (!Array.isArray(state.enemies) || state.enemies.length > 0) return false;
  // Nobody lies on it waiting to rise either; saves from before that could happen have no list.
  if (state.rising !== undefined && (!Array.isArray(state.rising) || state.rising.length > 0)) return false;
  if (!Array.isArray(state.spawnQueue) || state.spawnQueue.length > 0) return false;
  if (!Array.isArray(state.zones) || !state.zones.every(isZone)) return false;
  // Saves from before spots could be cleared have none cleared.
  const cleared = state.clearedSlots === undefined ? [] : state.clearedSlots;
  if (!areClearedSlotsOf(cleared, level)) return false;
  if (!areNestsOf(state.nests, level)) return false;
  return areHeroesOf(state.heroes, level) && areTowersOf(state.towers, level, cleared as number[]);
}

/** Each a slot of the map that starts blocked, listed once. */
function areClearedSlotsOf(cleared: unknown, level: Level): boolean {
  if (!Array.isArray(cleared)) return false;
  const clearable = level.buildSlots.filter((slot) => slot.clearCost !== undefined).length;
  if (cleared.length > clearable) return false;
  return cleared.every(
    (slot: unknown, index) =>
      isWhole(slot, 0, level.buildSlots.length - 1) &&
      Object.hasOwn(level.buildSlots, slot) &&
      level.buildSlots[slot].clearCost !== undefined &&
      cleared.indexOf(slot) === index,
  );
}

/** One for each nest of the map, in order. A save that says nothing about them finds them all standing. */
function areNestsOf(nests: unknown, level: Level): boolean {
  if (nests === undefined) return true;
  const known = nestsOf(level);
  if (!Array.isArray(nests) || nests.length !== known.length) return false;
  return nests.every(
    (nest: unknown, index) =>
      isData(nest) &&
      isNumber(nest.hp) &&
      nest.hp >= 0 &&
      nest.hp <= known[index].maxHp &&
      isWhole(nest.cooldownTicks, 0, known[index].intervalTicks),
  );
}

function areHeroesOf(heroes: unknown, level: Level): boolean {
  if (!Array.isArray(heroes) || heroes.length !== level.heroes.length) return false;
  return heroes.every((hero: unknown, index) => {
    if (!isData(hero)) return false;
    const type = level.heroTypes[level.heroes[index].type];
    return (
      hero.id === index + 1 &&
      hero.type === level.heroes[index].type &&
      [hero.x, hero.y, hero.targetX, hero.targetY, hero.hp, hero.xp].every(isNumber) &&
      isTicks(hero.respawnTicks) &&
      isWhole(hero.level, 1, level.xpThresholds.length) &&
      isTicks(hero.cooldownTicks) &&
      isTicks(hero.healCooldownTicks) &&
      Array.isArray(hero.abilityCooldowns) &&
      hero.abilityCooldowns.length === type.abilities.length &&
      hero.abilityCooldowns.every(isTicks) &&
      // Between waves nobody is cursed; saves from before witches do not say.
      (hero.cursedTicks === undefined || hero.cursedTicks === 0) &&
      isNullOr(hero.lastShot, isShot) &&
      isNullOr(hero.lastHeal, isShot) &&
      isNullOr(hero.lastCast, isData)
    );
  });
}

/** `cleared` has already been checked: the blocked slots a tower may stand on. */
function areTowersOf(towers: unknown, level: Level, cleared: readonly number[]): boolean {
  if (!Array.isArray(towers)) return false;
  const slots = new Set<number>();
  return towers.every((tower: unknown) => {
    // Own keys only (a name like "constructor" must not find something built in), and only what the map offers.
    if (!isData(tower) || typeof tower.type !== 'string' || !isTowerOffered(level, tower.type)) return false;
    const type = level.towerTypes[tower.type];
    if (!isWhole(tower.slot, 0, level.buildSlots.length - 1) || slots.has(tower.slot)) return false;
    slots.add(tower.slot);
    // Nothing is built where the rocks are still in the way.
    if (level.buildSlots[tower.slot].clearCost !== undefined && !cleared.includes(tower.slot)) return false;
    // Saves from before branches existed have none: the tower has no branch.
    // A level past the base ones needs a branch, and a branch needs one of them.
    let levels = type.levels;
    let min = 0;
    if (tower.branch !== undefined && tower.branch !== null) {
      const branch = type.branches?.find((candidate) => candidate.id === tower.branch);
      if (!branch) return false;
      levels = [...type.levels, ...branch.levels];
      min = type.levels.length;
    }
    if (!isWhole(tower.level, min, levels.length - 1)) return false;
    // Never more than every level up to this one cost, so selling cannot mint gold.
    const mostInvested = levels.slice(0, tower.level + 1).reduce((sum, stats) => sum + stats.cost, 0);
    return (
      isWhole(tower.id, 1, MAX_ID) &&
      isNumber(tower.invested) &&
      tower.invested >= 0 &&
      tower.invested <= mostInvested &&
      isTicks(tower.cooldownTicks) &&
      // Between waves every tower works; saves from before saboteurs do not say.
      (tower.disabledTicks === undefined || tower.disabledTicks === 0) &&
      isNullOr(tower.lastShot, isShot)
    );
  });
}

/** The most enemies one shot may say it struck: more than any tower hits. */
const MAX_STRUCK = 16;

/** Where and when a shot landed, and whom it struck: what drawing it reads. */
function isShot(shot: unknown): boolean {
  if (!isPoint(shot) || !isData(shot) || !isNumber(shot.tick)) return false;
  if (shot.struck === undefined) return true;
  return (
    Array.isArray(shot.struck) &&
    shot.struck.length <= MAX_STRUCK &&
    shot.struck.every((hit: unknown) => isPoint(hit) && isData(hit) && isNumber(hit.id))
  );
}

function isZone(zone: unknown): boolean {
  return (
    isPoint(zone) &&
    isData(zone) &&
    [zone.radius, zone.ticksLeft, zone.pulseCooldownTicks].every(isNumber) &&
    typeof zone.damageType === 'string' &&
    typeof zone.hitsFlying === 'boolean' &&
    (zone.burn === undefined || isBurn(zone.burn))
  );
}

function isBurn(burn: unknown): boolean {
  return isData(burn) && isNumber(burn.damage) && burn.damage >= 0 && isNumber(burn.durationTicks) && burn.durationTicks >= 0;
}

/** Whether the game survives being played on: a last guard against anything missed above. */
function playsOn(state: GameState, level: Level): boolean {
  try {
    const trial = structuredClone(state);
    step(trial, level, [{ type: 'startWave' }]);
    for (let tick = 0; tick < 30; tick++) step(trial, level);
    return isNumber(trial.gold) && trial.heroes.every((hero) => isNumber(hero.x) && isNumber(hero.hp));
  } catch {
    return false;
  }
}

/** The menu button's label: short enough to sit beside the title. */
export function continueLabel(saved: SavedGame): string {
  const map = findMap(saved.mapId);
  const wave = saved.state.waveIndex + 1;
  const of = saved.mode === 'endless' ? '' : `/${map.level.waves.length}`;
  return `Continuar · ${map.name} · ${wave}${of}`;
}
