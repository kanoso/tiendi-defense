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
  isBossLike,
  isRaisedType,
  shieldBroke,
  spiderLegs,
  SPIDER_LEGS_PER_SIDE,
  trackShield,
  isInView,
  wormTrail,
  WORM_SEGMENTS,
  drumBeat,
  DRUM_BEAT_TICKS,
} from './enemyLooks';
import { ENEMY_STYLE } from './styles';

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

describe('the looks of the heart of the abyss enemies', () => {
  const abyss = findMap('abyss_heart').level;

  it('give the shield bearer, the brood mother, her spiderlings and the Lord of the Portal colours of their own', () => {
    const types = ['shield_bearer', 'brood_mother', 'spiderling', 'portal_lord'];
    const colors = types.map((type) => enemyTint(type)?.color);
    for (const [index, color] of colors.entries()) expect(color, types[index]).toBeDefined();
    const citadel = ['necromancer', 'raised_skeleton', 'saboteur'].map((type) => enemyTint(type)!.color);
    expect(new Set([...colors, ...citadel]).size).toBe(7);
  });

  it('draws the Lord of the Portal larger than any boss', () => {
    expect(ENEMY_STYLE.portal_lord.scale).toBeGreaterThan(ENEMY_STYLE.boss.scale);
    expect(ENEMY_STYLE.portal_lord.radius).toBeGreaterThan(ENEMY_STYLE.boss.radius);
    // A spiderling is the smallest thing on the road.
    for (const [type, style] of Object.entries(ENEMY_STYLE)) {
      if (type !== 'spiderling') expect(ENEMY_STYLE.spiderling.radius, type).toBeLessThan(style.radius);
    }
  });

  it('walks the brood mother and her spiderlings on spider legs, and no other enemy', () => {
    const legged = Object.entries(ENEMY_STYLE).flatMap(([type, style]) => (style.legs === 'spider' ? [type] : []));
    expect(legged.sort()).toEqual(['brood_mother', 'spiderling']);
  });

  it('announces the Lord of the Portal with a line of his own, and every other boss with the usual one', () => {
    const notices = Object.entries(ENEMY_STYLE).flatMap(([type, style]) => (style.notice ? [type] : []));
    expect(notices).toEqual(['portal_lord']);
    expect(ENEMY_STYLE.portal_lord.notice!.length).toBeLessThanOrEqual(70);
  });

  it('treats the Lord of the Portal as a boss wherever bosses look different', () => {
    expect(isBossLike('boss')).toBe(true);
    expect(isBossLike('portal_lord')).toBe(true);
    for (const type of ['ogre', 'shield_bearer', 'brood_mother', 'big_zombie']) expect(isBossLike(type), type).toBe(false);
  });

  it('tells a skeleton a necromancer raised from a spiderling a brood mother laid', () => {
    expect(isRaisedType(abyss, 'raised_skeleton')).toBe(true);
    expect(isRaisedType(abyss, 'spiderling')).toBe(false);
    expect(isRaisedType(abyss, 'soldier')).toBe(false);
  });

  it('flashes a shield when a hit breaks it, but not when it runs out or another takes its place', () => {
    // Broken: it had ticks left to last.
    expect(shieldBroke({ shield: 30, ticks: 200 }, 0, 1)).toBe(true);
    expect(shieldBroke({ shield: 30, ticks: 200 }, 0, 4)).toBe(true);
    // Run out: its last ticks went by between the two frames.
    expect(shieldBroke({ shield: 30, ticks: 1 }, 0, 1)).toBe(false);
    expect(shieldBroke({ shield: 30, ticks: 3 }, 0, 4)).toBe(false);
    // Still up, or never there.
    expect(shieldBroke({ shield: 30, ticks: 200 }, 10, 1)).toBe(false);
    expect(shieldBroke({ shield: 0, ticks: 0 }, 0, 1)).toBe(false);
  });

  it('moves the legs of a spider with game time while it walks, and holds them still when it stops', () => {
    const walking = Array.from({ length: 12 }, (_, tick) => spiderLegs(tick, 7, true));
    for (const legs of walking) expect(legs).toHaveLength(SPIDER_LEGS_PER_SIDE);
    expect(new Set(walking.map((legs) => legs.map((leg) => leg.toFixed(3)).join())).size).toBeGreaterThan(1);
    expect(spiderLegs(5, 7, true)).toEqual(spiderLegs(5, 7, true));
    expect(spiderLegs(3, 7, false)).toEqual(spiderLegs(9, 7, false));
    // Spiders side by side do not step in time.
    expect(spiderLegs(5, 7, true)).not.toEqual(spiderLegs(5, 8, true));
  });
});

describe('the looks of the dunes and woods monsters', () => {
  it('give each a colour no other enemy has', () => {
    const types = ['sand_worm', 'drummer', 'forest_troll', 'swamp_witch'];
    const others = ['necromancer', 'raised_skeleton', 'saboteur', 'shield_bearer', 'brood_mother', 'spiderling', 'portal_lord'];
    const colors = [...types, ...others].map((type) => enemyTint(type)?.color);
    for (const color of colors) expect(color).toBeDefined();
    expect(new Set(colors).size).toBe(types.length + others.length);
  });

  it('trails a worm\'s body behind its head, wriggling with game time and never ahead of the start of the road', () => {
    const body = wormTrail(300, 40, 7);
    expect(body).toHaveLength(WORM_SEGMENTS);
    for (let index = 1; index < body.length; index++) expect(body[index].distance).toBeLessThan(body[index - 1].distance);
    expect(body[0].distance).toBeLessThan(300);
    expect(wormTrail(300, 40, 7)).toEqual(body);
    expect(wormTrail(300, 48, 7)).not.toEqual(body);
    for (const { distance } of wormTrail(5, 40, 7)) expect(distance).toBeGreaterThanOrEqual(0);
  });

  it('beats a drum with game time, still in a pause and not all drummers at once', () => {
    const beats = Array.from({ length: DRUM_BEAT_TICKS }, (_, tick) => drumBeat(tick, 1));
    for (const beat of beats) {
      expect(beat).toBeGreaterThanOrEqual(0);
      expect(beat).toBeLessThan(1);
    }
    expect(drumBeat(5, 1)).toBe(drumBeat(5 + DRUM_BEAT_TICKS, 1));
    expect(drumBeat(5, 1)).not.toBe(drumBeat(5, 2));
  });
});

describe('drawing only what is on screen, without new garbage every frame', () => {
  it('writes a spider\'s legs into the buffer it is given', () => {
    const buffer = [9, 9, 9, 9];
    expect(spiderLegs(5, 7, true, buffer)).toBe(buffer);
    expect(buffer).toEqual(spiderLegs(5, 7, true));
    spiderLegs(5, 7, false, buffer);
    expect(buffer).toEqual([0, 0, 0, 0]);
  });

  it('remembers a shield in place, and says when a hit broke it', () => {
    const memory = { shield: 30, ticks: 200 };
    expect(trackShield(memory, 20, 199, 1)).toBe(false);
    expect(memory).toEqual({ shield: 20, ticks: 199 });
    expect(trackShield(memory, 0, 0, 1)).toBe(true);
    expect(memory).toEqual({ shield: 0, ticks: 0 });
    // Ran out on time: no flash.
    const fading = { shield: 30, ticks: 1 };
    expect(trackShield(fading, 0, 0, 1)).toBe(false);
  });

  it('tells what is in view, give or take a margin', () => {
    const view = { x: 100, y: 50, width: 960, height: 540 };
    expect(isInView(view, 500, 300, 40)).toBe(true);
    expect(isInView(view, 70, 300, 40)).toBe(true);
    expect(isInView(view, 50, 300, 40)).toBe(false);
    expect(isInView(view, 500, 50 + 540 + 39, 40)).toBe(true);
    expect(isInView(view, 500, 50 + 540 + 41, 40)).toBe(false);
  });
});
