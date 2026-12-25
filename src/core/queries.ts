import { length, nearestOnPath, pointAt, type Point } from './path';
import type { AbilityZone, Enemy, GameState, Hero, Level, Nest, Shrine, Tower, TowerBranch, TowerLevel } from './types';
import { buildEndlessWave, type Wave } from './waves';

// Read-only questions about the state. Safe to call from the renderer.

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Where an enemy stands on the map. */
export function enemyPosition(level: Level, enemy: Enemy): Point {
  return pointAt(level.paths[enemy.path], enemy.distance);
}

/** How far an enemy still has to walk to reach the exit of its path. */
export function distanceToExit(level: Level, enemy: Enemy): number {
  return level.paths[enemy.path].length - enemy.distance;
}

/** Whether it is under the ground, where nothing can touch or hold it (see `Burrow`). */
export function isUnderground(enemy: Enemy): boolean {
  return enemy.burrowed === true;
}

/** Whether it is on fire (see `Burn`). */
export function isBurning(enemy: Enemy): boolean {
  return (enemy.burnTicks ?? 0) > 0;
}

/**
 * Whether towers can pick this enemy as a target. Always, unless it hides: then
 * only while a revealing tower, or a living revealing hero, stands within its
 * reveal radius (edge included).
 */
export function isRevealed(game: GameState, level: Level, enemy: Enemy): boolean {
  const hidden = level.enemyTypes[enemy.type].hidden;
  if (!hidden) return true;
  const at = enemyPosition(level, enemy);
  const near = (point: Point) => length(point.x - at.x, point.y - at.y) <= hidden.revealRadius;
  for (const tower of game.towers) {
    if (level.towerTypes[tower.type].reveals === true && near(level.buildSlots[tower.slot])) return true;
  }
  for (const hero of game.heroes) {
    if (level.heroTypes[hero.type].reveals === true && isAlive(hero) && near(hero)) return true;
  }
  return false;
}

/**
 * How much faster than its own speed an enemy walks before any slow: one, unless
 * it enrages, and then more the more health it has lost.
 */
export function enemyPace(level: Level, enemy: Enemy): number {
  const enrage = level.enemyTypes[enemy.type].enrage;
  if (!enrage || enemy.maxHp <= 0) return 1;
  const lost = 1 - clamp(enemy.hp / enemy.maxHp, 0, 1);
  return 1 + enrage.maxBoost * lost;
}

/**
 * How much faster each enemy walks to the drums it hears, by its id: the best
 * boost among the living, unstunned drummers around it, never its own. Those
 * that hear none are missing.
 */
export function marchBoosts(game: GameState, level: Level): Map<number, number> {
  const boosts = new Map<number, number>();
  for (const drummer of game.enemies) {
    const drums = level.enemyTypes[drummer.type].drums;
    if (!drums || drummer.stunTicks > 0 || drummer.hp <= 0) continue;
    const center = enemyPosition(level, drummer);
    for (const other of game.enemies) {
      if (other === drummer || (boosts.get(other.id) ?? 0) >= drums.boost) continue;
      const at = enemyPosition(level, other);
      if (length(at.x - center.x, at.y - center.y) <= drums.radius) boosts.set(other.id, drums.boost);
    }
  }
  return boosts;
}

/** How much faster than its own speed an enemy walks before any slow, with the boost of the drums it hears (see `marchBoosts`). */
export function marchPace(level: Level, enemy: Enemy, boosts: ReadonlyMap<number, number>): number {
  return enemyPace(level, enemy) * (1 + (boosts.get(enemy.id) ?? 0));
}

/**
 * The fastest an enemy can walk, in px a second: its own speed, or for one that
 * enrages the speed it reaches near death, quickened by the boost of the drums
 * it may hear.
 */
export function topSpeed(level: Level, enemy: Enemy, drumBoost = 0): number {
  return enemy.speed * (1 + (level.enemyTypes[enemy.type].enrage?.maxBoost ?? 0)) * (1 + drumBoost);
}

/** The wave with that number: scripted while they last, generated afterwards. */
export function waveAt(level: Level, index: number): Wave {
  if (index < level.waves.length) return level.waves[index];
  if (level.endless === null) return [];
  return buildEndlessWave(level.endless, index - level.waves.length, level.paths.length);
}

/** Whether clearing this wave wins the game. Never, in endless mode. */
export function isLastWave(level: Level, index: number): boolean {
  return level.endless === null && index >= level.waves.length - 1;
}

export function isOver(game: GameState): boolean {
  return game.phase === 'won' || game.phase === 'lost';
}

export function isAlive(hero: Hero): boolean {
  return hero.respawnTicks === 0;
}

/** Whether a witch's curse keeps it from using abilities. */
export function isCursed(hero: Hero): boolean {
  return (hero.cursedTicks ?? 0) > 0;
}

export function isMoving(hero: Hero): boolean {
  return hero.x !== hero.targetX || hero.y !== hero.targetY;
}

export function levelForXp(level: Level, xp: number): number {
  return level.xpThresholds.filter((needed) => xp >= needed).length;
}

function powerAt(level: Level, heroLevel: number): number {
  return 1 + level.levelBonus * (heroLevel - 1);
}

export function maxHpAt(level: Level, heroType: string, heroLevel: number): number {
  return Math.round(level.heroTypes[heroType].maxHp * powerAt(level, heroLevel));
}

/** Multiplier that the hero's level applies to its damage. */
export function heroPower(level: Level, hero: Hero): number {
  return powerAt(level, hero.level);
}

export function heroMaxHp(level: Level, hero: Hero): number {
  return maxHpAt(level, hero.type, hero.level);
}

/** `index` is the ability's position on the hero. An index it lacks is never usable. */
export function canUseAbility(game: GameState, level: Level, hero: Hero, index: number): boolean {
  const abilities = level.heroTypes[hero.type].abilities;
  if (!Object.hasOwn(abilities, index)) return false;
  return (
    game.phase === 'wave' &&
    isAlive(hero) &&
    !isCursed(hero) &&
    hero.level >= abilities[index].unlockLevel &&
    hero.abilityCooldowns[index] === 0
  );
}

/** Whether rocks still keep anything from being built on that slot. False for a slot the map lacks. */
export function isSlotBlocked(game: GameState, level: Level, slot: number): boolean {
  return slotClearCost(game, level, slot) !== null;
}

/** Gold it takes to clear that slot now, or null when there is nothing to clear on it. */
export function slotClearCost(game: GameState, level: Level, slot: number): number | null {
  if (!Object.hasOwn(level.buildSlots, slot)) return null;
  const cost = level.buildSlots[slot].clearCost;
  if (cost === undefined || game.clearedSlots.includes(slot)) return null;
  return cost;
}

/** The nests of a level, in the order `GameState.nests` keeps them. */
export function nestsOf(level: Level): Nest[] {
  return (level.structures ?? []).filter((structure): structure is Nest => structure.kind === 'nest');
}

export function shrinesOf(level: Level): Shrine[] {
  return (level.structures ?? []).filter((structure): structure is Shrine => structure.kind === 'shrine');
}

/** Whether a living hero stands within that shrine's reach, its edge included. */
export function isAtShrine(shrine: Shrine, hero: Hero): boolean {
  return isAlive(hero) && length(hero.x - shrine.x, hero.y - shrine.y) <= shrine.radius;
}

/** Whether that nest has not been destroyed yet. */
export function isNestStanding(game: GameState, index: number): boolean {
  return (game.nests?.[index]?.hp ?? 0) > 0;
}

/** Where the enemies of each nest step onto a road: the nearest point of the nearest one, the first between two as near. */
export function nestSpots(level: Level): { path: number; distance: number; away: number }[] {
  return nestsOf(level).map((nest) => {
    let best = { path: 0, distance: 0, away: Number.POSITIVE_INFINITY };
    level.paths.forEach((road, path) => {
      const near = nearestOnPath(road, nest);
      if (near.away < best.away) best = { path, ...near };
    });
    return best;
  });
}

/** A zone that does `times` the damage, its fire's included. The one passed in is left untouched. */
export function strongerZone(zone: AbilityZone, times: number): AbilityZone {
  const stronger = { ...zone, damage: zone.damage * times };
  return zone.burn ? { ...stronger, burn: { ...zone.burn, damage: zone.burn.damage * times } } : stronger;
}

/** How much more often the tower on that slot fires, as a fraction: the best blessing it is under (see `Blessing`), or zero. */
export function towerHaste(game: GameState, level: Level, slot: number): number {
  let best = 0;
  for (const hero of game.heroes) {
    const blessing = level.heroTypes[hero.type].blessing;
    if (!blessing || blessing.haste <= best || !isAlive(hero)) continue;
    const at = level.buildSlots[slot];
    if (length(hero.x - at.x, hero.y - at.y) <= blessing.radius) best = blessing.haste;
  }
  return best;
}

/** How long a hero that falls waits before returning, with whoever in the team shortens it. */
export function respawnTicksOf(level: Level): number {
  const share = Math.max(0, ...level.heroes.map(({ type }) => level.heroTypes[type].fasterReturn ?? 0));
  return share > 0 ? Math.round(level.heroRespawnTicks * (1 - share)) : level.heroRespawnTicks;
}

/** Whether a tower can fire: not put out of action by a saboteur. */
export function isTowerWorking(tower: Tower): boolean {
  return (tower.disabledTicks ?? 0) <= 0;
}

/** Whether that kind of tower may be built on this map. Never one the game does not know. */
export function isTowerOffered(level: Level, towerType: string): boolean {
  if (!Object.hasOwn(level.towerTypes, towerType)) return false;
  return level.towerTypes[towerType].special !== true || (level.specialTowers?.includes(towerType) ?? false);
}

export function towerAt(game: GameState, slot: number): Tower | undefined {
  return game.towers.find((tower) => tower.slot === slot);
}

/** The branch a tower specialized into, if any. */
export function towerBranch(level: Level, tower: Tower): TowerBranch | null {
  if (tower.branch === null) return null;
  return level.towerTypes[tower.type].branches?.find((branch) => branch.id === tower.branch) ?? null;
}

/** The level at that index: a base one, or past them one of the branch's. Undefined if there is none. */
function levelAt(level: Level, tower: Tower, index: number): TowerLevel | undefined {
  const base = level.towerTypes[tower.type].levels;
  if (index < base.length) return base[index];
  return towerBranch(level, tower)?.levels[index - base.length];
}

/** What the tower fights with at its current level. */
export function towerStats(level: Level, tower: Tower): TowerLevel {
  const stats = levelAt(level, tower, tower.level);
  if (!stats) throw new Error(`Tower ${tower.id} has no level ${tower.level}`);
  return stats;
}

/**
 * Cost of the tower's next level, or null when there is none to upgrade to:
 * at the top, or at the last base level, where a branch has to be chosen (or,
 * on a map without branches, where the tower is done).
 */
export function upgradeCost(level: Level, tower: Tower): number | null {
  return levelAt(level, tower, tower.level + 1)?.cost ?? null;
}

/**
 * Cost of specializing the tower into a branch, or null when it cannot: the map
 * offers no branches, the tower is not at its last base level, it already has a
 * branch, or its type has no such branch.
 */
export function branchCost(level: Level, tower: Tower, branchId: string): number | null {
  if (level.towerBranches !== true) return null;
  const type = level.towerTypes[tower.type];
  if (tower.branch !== null || tower.level !== type.levels.length - 1) return null;
  return type.branches?.find((branch) => branch.id === branchId)?.levels[0].cost ?? null;
}

export function sellValue(level: Level, tower: Tower): number {
  return Math.floor(tower.invested * level.sellRefund);
}
