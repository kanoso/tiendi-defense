import { describe, expect, it } from 'vitest';
import { createGame, type Enemy, type GameState, type Level } from '../core/simulation';
import { findMap } from '../data/maps';
import {
  GHOST_HIDDEN_ALPHA,
  GHOST_REVEALED_ALPHA,
  ghostAlpha,
  rage,
  rageTint,
  RAGE_FLARE_AT,
  RAGE_TINT_SHADES,
  rageFlared,
  revealRings,
  enemyTint,
  disabledTint,
  sabotageSparks,
} from './enemyLooks';

const level: Level = findMap('frozen_pass').level;

function enemy(game: GameState, type: string, extra: Partial<Enemy> = {}): Enemy {
  const maxHp = level.enemyTypes[type].maxHp;
  const placed: Enemy = {
    id: game.nextEnemyId++,
    type,
    path: 0,
    distance: 100,
    hp: maxHp,
    maxHp,
    speed: level.enemyTypes[type].speed,
    blockedBy: null,
    attackCooldownTicks: 0,
    slowTicks: 0,
    slowFactor: 1,
    stunTicks: 0,
    healCooldownTicks: 0,
    revived: false,
    ...extra,
  };
  game.enemies.push(placed);
  return placed;
}

describe('a ghost on screen', () => {
  it('is faint while the towers cannot see it, and much clearer once revealed', () => {
    expect(ghostAlpha(false)).toBe(GHOST_HIDDEN_ALPHA);
    expect(ghostAlpha(true)).toBe(GHOST_REVEALED_ALPHA);
    expect(GHOST_HIDDEN_ALPHA).toBeLessThan(0.5);
    expect(GHOST_REVEALED_ALPHA).toBeGreaterThanOrEqual(GHOST_HIDDEN_ALPHA * 2);
    expect(GHOST_REVEALED_ALPHA).toBeLessThan(1);
  });
});

describe('the reveal rings', () => {
  it('are drawn only while a ghost is on the road', () => {
    const game = createGame(level, 1);
    game.towers.push({ id: 1, slot: 0, type: 'arcane', level: 0, branch: null, invested: 140, cooldownTicks: 0, lastShot: null });
    expect(revealRings(game, level)).toEqual([]);
    enemy(game, 'soldier');
    expect(revealRings(game, level)).toEqual([]);
    enemy(game, 'ghost');
    expect(revealRings(game, level).length).toBeGreaterThan(0);
  });

  it('circle every arcane tower and the living mage, at the ghost reveal radius', () => {
    const game = createGame(level, 1);
    const radius = level.enemyTypes.ghost.hidden!.revealRadius;
    game.towers.push(
      { id: 1, slot: 0, type: 'arcane', level: 4, branch: 'rayo', invested: 0, cooldownTicks: 0, lastShot: null },
      { id: 2, slot: 1, type: 'archery', level: 0, branch: null, invested: 0, cooldownTicks: 0, lastShot: null },
    );
    enemy(game, 'ghost');
    const mage = game.heroes.find((hero) => hero.type === 'mage')!;
    expect(revealRings(game, level)).toEqual([
      { x: level.buildSlots[0].x, y: level.buildSlots[0].y, radius },
      { x: mage.x, y: mage.y, radius },
    ]);
    mage.respawnTicks = 100;
    expect(revealRings(game, level)).toEqual([{ x: level.buildSlots[0].x, y: level.buildSlots[0].y, radius }]);
  });
});

describe('a berserker on screen', () => {
  it('measures its rage from none at full health to full near death', () => {
    const game = createGame(level, 1);
    expect(rage(level, enemy(game, 'berserker'))).toBe(0);
    expect(rage(level, enemy(game, 'berserker', { hp: level.enemyTypes.berserker.maxHp / 2 }))).toBeCloseTo(0.5, 10);
    expect(rage(level, enemy(game, 'berserker', { hp: 0 }))).toBe(1);
    expect(rage(level, enemy(game, 'soldier', { hp: 1 }))).toBe(0);
  });

  it('flushes redder as its rage grows', () => {
    const red = (color: number) => (color >> 16) & 0xff;
    const green = (color: number) => (color >> 8) & 0xff;
    expect(rageTint(0)).toBeNull();
    const mild = rageTint(0.3)!;
    const wild = rageTint(1)!;
    expect(mild.fill).toBe(false);
    expect(red(wild.color)).toBe(0xff);
    expect(green(wild.color)).toBeLessThan(green(mild.color));
  });

  it('hands out one tint per shade of rage instead of a new one every frame', () => {
    expect(rageTint(0.5)).toBe(rageTint(0.5));
    expect(rageTint(0.5)).toBe(rageTint(0.501));
    const shades = new Set(Array.from({ length: 1001 }, (_, i) => rageTint(i / 1000)));
    shades.delete(null);
    expect(shades.size).toBeLessThanOrEqual(RAGE_TINT_SHADES);
    // Even the faintest rage shows.
    expect(rageTint(0.001)).not.toBeNull();
  });

  it('flares once, when its rage first crosses the mark', () => {
    expect(rageFlared(0, RAGE_FLARE_AT - 0.01)).toBe(false);
    expect(rageFlared(RAGE_FLARE_AT - 0.01, RAGE_FLARE_AT)).toBe(true);
    expect(rageFlared(RAGE_FLARE_AT, 0.9)).toBe(false);
    // Healed back below the mark and hurt again: it flares again.
    expect(rageFlared(0.2, 0.8)).toBe(true);
  });
});

describe('the looks of the fallen citadel enemies', () => {
  it('give the necromancer, the raised skeleton and the saboteur a colour of their own, and no other enemy one', () => {
    const tints = ['necromancer', 'raised_skeleton', 'saboteur'].map((type) => enemyTint(type));
    for (const tint of tints) expect(tint).not.toBeNull();
    expect(new Set(tints.map((tint) => tint!.color)).size).toBe(3);
    for (const type of ['soldier', 'skeleton', 'shaman', 'runner', 'ghost', 'berserker']) expect(enemyTint(type), type).toBeNull();
  });

  it('gives the same tint object every time, so drawing it every frame makes nothing new', () => {
    expect(enemyTint('saboteur')).toBe(enemyTint('saboteur'));
  });
});

describe('a tower out of action', () => {
  it('is drawn dimmed while a saboteur keeps it out, and as it was otherwise', () => {
    expect(disabledTint(true)).not.toBeNull();
    expect(disabledTint(false)).toBeNull();
  });

  it('throws sparks that flicker with game time, the same for every player', () => {
    const sparks = Array.from({ length: 12 }, (_, tick) => sabotageSparks(tick, 3));
    for (const spark of sparks) {
      expect(spark.length).toBeGreaterThanOrEqual(1);
      for (const { dx, dy } of spark) {
        expect(Math.abs(dx)).toBeLessThanOrEqual(16);
        expect(dy).toBeLessThanOrEqual(0);
      }
    }
    expect(sabotageSparks(5, 3)).toEqual(sabotageSparks(5, 3));
    expect(JSON.stringify(sparks[0])).not.toBe(JSON.stringify(sparks[6]));
  });
});
