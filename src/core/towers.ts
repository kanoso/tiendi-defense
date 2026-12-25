import { shakeGround, strike } from './combat';
import {
  branchCost,
  isRevealed,
  isSlotBlocked,
  isTowerOffered,
  isTowerWorking,
  sellValue,
  slotClearCost,
  towerAt,
  towerHaste,
  towerStats,
  upgradeCost,
} from './queries';
import type { Enemy, GameState, Level } from './types';

// Requests that cannot be honoured (no gold, slot taken or blocked, unknown
// tower or branch, a tower the map does not offer, nothing to clear) do nothing.

export function buildTower(game: GameState, level: Level, slot: number, towerType: string): void {
  if (!Object.hasOwn(level.buildSlots, slot)) return;
  if (!isTowerOffered(level, towerType)) return;
  if (towerAt(game, slot) || isSlotBlocked(game, level, slot)) return;
  const cost = level.towerTypes[towerType].levels[0].cost;
  if (game.gold < cost) return;
  game.gold -= cost;
  game.towers.push({
    id: game.nextTowerId++,
    slot,
    type: towerType,
    level: 0,
    branch: null,
    invested: cost,
    cooldownTicks: 0,
    lastShot: null,
  });
}

export function upgradeTower(game: GameState, level: Level, slot: number): void {
  const tower = towerAt(game, slot);
  if (!tower) return;
  const cost = upgradeCost(level, tower);
  if (cost === null || game.gold < cost) return;
  game.gold -= cost;
  tower.level++;
  tower.invested += cost;
}

/** From the last base level into the first level of one of its branches. */
export function specializeTower(game: GameState, level: Level, slot: number, branchId: string): void {
  const tower = towerAt(game, slot);
  if (!tower) return;
  const cost = branchCost(level, tower, branchId);
  if (cost === null || game.gold < cost) return;
  game.gold -= cost;
  tower.branch = branchId;
  tower.level++;
  tower.invested += cost;
}

/** Pays for the rocks on a blocked slot to go. Selling a tower there later never brings them back. */
export function clearSlot(game: GameState, level: Level, slot: number): void {
  const cost = slotClearCost(game, level, slot);
  if (cost === null || game.gold < cost) return;
  game.gold -= cost;
  game.clearedSlots = [...game.clearedSlots, slot].sort((a, b) => a - b);
}

export function sellTower(game: GameState, level: Level, slot: number): void {
  const tower = towerAt(game, slot);
  if (!tower) return;
  game.gold += sellValue(level, tower);
  game.towers = game.towers.filter((candidate) => candidate !== tower);
}

export function tickTowerCooldowns(game: GameState): void {
  for (const tower of game.towers) {
    if (tower.cooldownTicks > 0) tower.cooldownTicks--;
    if (tower.disabledTicks !== undefined && tower.disabledTicks > 0) tower.disabledTicks--;
  }
}

/** Every tower back in action, as a wave ends: nothing a saboteur did lasts into the break. */
export function repairTowers(game: GameState): void {
  for (const tower of game.towers) {
    if (tower.disabledTicks !== undefined) tower.disabledTicks = 0;
  }
}

/**
 * Towers only pick enemies they can see: hidden ones need something that
 * reveals them near. A tower put out of action by a saboteur does not fire.
 */
export function attackWithTowers(game: GameState, level: Level): void {
  // Who is hidden is settled once, before any tower fires this tick.
  const unseen = new Set<Enemy>(game.enemies.filter((enemy) => !isRevealed(game, level, enemy)));
  const canTarget = (enemy: Enemy) => !unseen.has(enemy);
  for (const tower of game.towers) {
    if (tower.cooldownTicks > 0 || !isTowerWorking(tower)) continue;

    const stats = towerStats(level, tower);
    const attack = stats.quake === true ? shakeGround : strike;
    const shot = attack(game, level, level.buildSlots[tower.slot], stats, canTarget);
    if (!shot) continue;
    const haste = towerHaste(game, level, tower.slot);
    tower.cooldownTicks = haste > 0 ? Math.max(1, Math.round(stats.attackIntervalTicks / (1 + haste))) : stats.attackIntervalTicks;
    tower.lastShot = shot;
  }
}
