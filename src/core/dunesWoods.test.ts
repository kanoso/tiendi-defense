import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import { dealDamage } from './combat';
import { createPath } from './path';
import {
  canUseAbility,
  createGame,
  isUnderground,
  marchBoosts,
  step,
  type Ability,
  type Enemy,
  type EnemyType,
  type GameState,
  type HeroType,
  type Level,
} from './simulation';
import { hashState } from './stateHash';

// The enemies of the Dunas Malditas and the Bosque Marchito: a sand worm that
// burrows on a cycle, a drummer that quickens the others, a troll that heals
// itself when left alone, and a witch that keeps heroes from their abilities.

const SURFACE = 120;
const UNDERGROUND = 90;
const DRUM_RADIUS = 100;
const DRUM_BOOST = 0.5;
const REGEN_DELAY = 60;
const REGEN_INTERVAL = 30;
const CURSE_RADIUS = 140;
const CURSE_TICKS = 120;
const CURSE_COOLDOWN = 300;

const enemyBase: EnemyType = {
  maxHp: 100,
  // Standing still unless a test lets it walk: positions stay where they were put.
  speed: 0,
  bounty: 10,
  livesCost: 1,
  damage: 0,
  attackIntervalTicks: 30,
  xp: 0,
  armor: 0,
  flying: false,
};

const blast: Ability = {
  cooldownTicks: 60,
  targeted: true,
  castRange: 1000,
  radius: 50,
  damage: 40,
  stunTicks: 30,
  zone: null,
  damageType: 'magic',
  hitsFlying: true,
  unlockLevel: 1,
};

const heroBase: HeroType = {
  moveSpeed: 100,
  range: 30,
  damage: 0,
  attackIntervalTicks: 30,
  maxHp: 1000,
  blockCount: 0,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  healAmount: 0,
  healIntervalTicks: 0,
  healRange: 0,
  abilities: [blast],
  damageType: 'physical',
  hitsFlying: true,
};

/** A straight 800 px road along y = 0. */
function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    width: 800,
    height: 400,
    paths: [createPath([{ x: 0, y: 0 }, { x: 800, y: 0 }])],
    waves: [[{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }], [{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }]],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: {
      dummy: { ...enemyBase },
      walker: { ...enemyBase, speed: 60 },
      worm: { ...enemyBase, speed: 60, burrow: { surfaceTicks: SURFACE, undergroundTicks: UNDERGROUND } },
      drummer: { ...enemyBase, drums: { radius: DRUM_RADIUS, boost: DRUM_BOOST } },
      walkingDrummer: { ...enemyBase, speed: 60, drums: { radius: DRUM_RADIUS, boost: DRUM_BOOST } },
      troll: { ...enemyBase, maxHp: 1000, regen: { delayTicks: REGEN_DELAY, intervalTicks: REGEN_INTERVAL, hpFraction: 0.05 } },
      witch: { ...enemyBase, curse: { radius: CURSE_RADIUS, durationTicks: CURSE_TICKS, cooldownTicks: CURSE_COOLDOWN } },
    },
    heroTypes: {
      knight: { ...heroBase, blockCount: 2 },
      archer: { ...heroBase, range: 200, damage: 10, splashRadius: 40 },
      idle: { ...heroBase },
    },
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0, 1000],
    levelBonus: 0,
    towerTypes: {
      bow: {
        levels: [
          {
            cost: 10,
            damage: 10,
            range: 200,
            attackIntervalTicks: 10,
            splashRadius: 0,
            slowFactor: 1,
            slowTicks: 0,
            damageType: 'physical',
            hitsFlying: true,
          },
        ],
      },
    },
    buildSlots: [{ x: 100, y: 50 }],
    sellRefund: 0.6,
    ...overrides,
  };
}

function fighting(level: Level): GameState {
  const game = createGame(level, 1);
  game.phase = 'wave';
  return game;
}

function put(game: GameState, level: Level, type: string, distance: number, extra: Partial<Enemy> = {}): Enemy {
  const { maxHp, speed, burrow } = level.enemyTypes[type];
  const enemy: Enemy = {
    id: game.nextEnemyId++,
    type,
    path: 0,
    distance,
    hp: maxHp,
    maxHp,
    speed,
    blockedBy: null,
    attackCooldownTicks: 0,
    slowTicks: 0,
    slowFactor: 1,
    stunTicks: 0,
    healCooldownTicks: burrow?.surfaceTicks ?? 0,
    revived: false,
    ...extra,
  };
  game.enemies.push(enemy);
  return enemy;
}

function run(game: GameState, level: Level, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game, level);
}

describe('a sand worm', () => {
  it('walks in the open, goes under for a while, comes back up, and does it again', () => {
    const level = makeLevel();
    const game = fighting(level);
    const worm = put(game, level, 'worm', 0);
    run(game, level, SURFACE - 1);
    expect(isUnderground(worm)).toBe(false);
    run(game, level, 1);
    expect(isUnderground(worm)).toBe(true);
    run(game, level, UNDERGROUND - 1);
    expect(isUnderground(worm)).toBe(true);
    run(game, level, 1);
    expect(isUnderground(worm)).toBe(false);
    run(game, level, SURFACE);
    expect(isUnderground(worm)).toBe(true);
  });

  it('comes onto the road in the open, a whole stretch ahead of its first dive', () => {
    const level = makeLevel({ waves: [[{ enemy: 'worm', count: 1, intervalTicks: 0, delayTicks: 0 }]] });
    const game = createGame(level, 1);
    step(game, level, [{ type: 'startWave' }]);
    expect(game.enemies[0].type).toBe('worm');
    run(game, level, SURFACE - 2);
    expect(isUnderground(game.enemies[0])).toBe(false);
    run(game, level, 1);
    expect(isUnderground(game.enemies[0])).toBe(true);
  });

  it('keeps walking underground, as fast as in the open', () => {
    const level = makeLevel();
    const game = fighting(level);
    const worm = put(game, level, 'worm', 0);
    run(game, level, SURFACE + 30);
    expect(isUnderground(worm)).toBe(true);
    expect(worm.distance).toBeCloseTo(SURFACE + 30, 5);
  });

  it('costs its lives if it gets out underground', () => {
    const level = makeLevel();
    const game = fighting(level);
    put(game, level, 'worm', 799.5, { burrowed: true, healCooldownTicks: 50 });
    run(game, level, 1);
    expect(game.lives).toBe(19);
  });

  it('cannot be picked by towers or heroes underground, nor hurt by splash, abilities or zones', () => {
    const level = makeLevel({ heroes: [{ type: 'archer', x: 100, y: 20 }] });
    const game = createGame(level, 1);
    step(game, level, [{ type: 'buildTower', slot: 0, tower: 'bow' }]);
    game.phase = 'wave';
    const worm = put(game, level, 'worm', 100, { speed: 0, burrowed: true, healCooldownTicks: 10_000 });
    const bystander = put(game, level, 'dummy', 105, { hp: 1000, maxHp: 1000 });
    game.zones.push({
      x: 100,
      y: 0,
      radius: 80,
      ticksLeft: 60,
      pulseCooldownTicks: 0,
      damageType: 'magic',
      hitsFlying: true,
      durationTicks: 60,
      intervalTicks: 10,
      slowFactor: 0.5,
      healAmount: 0,
      damage: 5,
    });
    step(game, level, [{ type: 'useAbility', heroId: 1, ability: 0, x: 100, y: 0 }]);
    run(game, level, 40);
    expect(bystander.hp).toBeLessThan(1000);
    expect(worm).toMatchObject({ hp: 100, slowTicks: 0, stunTicks: 0 });
  });

  it('is hit as any other in the open', () => {
    const level = makeLevel({ heroes: [{ type: 'archer', x: 100, y: 20 }] });
    const game = fighting(level);
    const worm = put(game, level, 'worm', 100, { speed: 0 });
    run(game, level, 1);
    expect(worm.hp).toBe(90);
  });

  it('is not held by a hero while underground, and slips from one that held it when it dives', () => {
    const level = makeLevel({ heroes: [{ type: 'knight', x: 100, y: 0 }] });
    const game = fighting(level);
    const worm = put(game, level, 'worm', 95, { healCooldownTicks: 40 });
    run(game, level, 10);
    expect(worm.blockedBy).toBe(1);
    run(game, level, 31);
    expect(isUnderground(worm)).toBe(true);
    expect(worm.blockedBy).toBeNull();
    const before = worm.distance;
    run(game, level, 5);
    expect(worm.blockedBy).toBeNull();
    expect(worm.distance).toBeGreaterThan(before);
  });

  it('cannot dive while stunned: the wait stops until it can move again', () => {
    const level = makeLevel();
    const game = fighting(level);
    const worm = put(game, level, 'worm', 100, { healCooldownTicks: 10, stunTicks: 40 });
    run(game, level, 40);
    expect(isUnderground(worm)).toBe(false);
    run(game, level, 11);
    expect(isUnderground(worm)).toBe(true);
  });
});

describe('a drummer', () => {
  const walked = (extra: (game: GameState, level: Level) => void, ticks = 60, at = 100): number => {
    const level = makeLevel();
    const game = fighting(level);
    const walker = put(game, level, 'walker', at);
    extra(game, level);
    run(game, level, ticks);
    return walker.distance - at;
  };

  it('quickens the others near him, edge included, and nobody further off', () => {
    expect(walked(() => {})).toBeCloseTo(60, 5);
    expect(walked((game, level) => put(game, level, 'drummer', 130))).toBeCloseTo(90, 5);
    expect(walked((game, level) => put(game, level, 'drummer', 100 + DRUM_RADIUS), 1)).toBeCloseTo(1.5, 5);
    expect(walked((game, level) => put(game, level, 'drummer', 101 + DRUM_RADIUS), 1)).toBeCloseTo(1, 5);
  });

  it('does not add up with another drummer', () => {
    const two = walked((game, level) => {
      put(game, level, 'drummer', 120);
      put(game, level, 'drummer', 140);
    });
    expect(two).toBeCloseTo(90, 5);
  });

  it('never quickens himself', () => {
    const level = makeLevel();
    const game = fighting(level);
    const drummer = put(game, level, 'walkingDrummer', 100);
    put(game, level, 'dummy', 120);
    run(game, level, 60);
    expect(drummer.distance).toBeCloseTo(160, 5);
    expect(marchBoosts(game, level).has(drummer.id)).toBe(false);
  });

  it('stops while stunned, and for good once dead', () => {
    expect(walked((game, level) => put(game, level, 'drummer', 130, { stunTicks: 1000 }))).toBeCloseTo(60, 5);
    expect(walked((game, level) => put(game, level, 'drummer', 130, { hp: 0 }), 1)).toBeCloseTo(1, 5);
  });

  it('keeps drumming while a hero holds him', () => {
    const level = makeLevel({ heroes: [{ type: 'knight', x: 130, y: 0 }] });
    const game = fighting(level);
    const walker = put(game, level, 'walker', 40);
    const drummer = put(game, level, 'drummer', 130);
    run(game, level, 2);
    expect(drummer.blockedBy).toBe(1);
    expect(walker.distance).toBeCloseTo(43, 5);
  });

  it('leaves slows to work on the quickened pace', () => {
    const level = makeLevel();
    const game = fighting(level);
    const walker = put(game, level, 'walker', 100, { slowTicks: 1000, slowFactor: 0.5 });
    put(game, level, 'drummer', 130);
    run(game, level, 60);
    expect(walker.distance).toBeCloseTo(145, 5);
  });

  it('is settled before anyone moves, so the order on the road does not matter', () => {
    const distances = [true, false].map((drummerFirst) => {
      const level = makeLevel();
      const game = fighting(level);
      if (drummerFirst) put(game, level, 'walkingDrummer', 100);
      const walker = put(game, level, 'walker', 100 + DRUM_RADIUS);
      if (!drummerFirst) put(game, level, 'walkingDrummer', 100);
      run(game, level, 1);
      return walker.distance;
    });
    expect(distances[0]).toBe(distances[1]);
  });
});

describe('a forest troll', () => {
  it('heals a share of its health at a time once nothing has hurt it for a while', () => {
    const level = makeLevel();
    const game = fighting(level);
    const troll = put(game, level, 'troll', 100);
    dealDamage(level, troll, 500, 'physical');
    run(game, level, REGEN_DELAY - 1);
    expect(troll.hp).toBe(500);
    run(game, level, 1);
    expect(troll.hp).toBe(550);
    run(game, level, REGEN_INTERVAL);
    expect(troll.hp).toBe(600);
  });

  it('starts its wait over with every hit, and not with one that does no damage', () => {
    const level = makeLevel();
    const game = fighting(level);
    const troll = put(game, level, 'troll', 100);
    dealDamage(level, troll, 500, 'physical');
    run(game, level, REGEN_DELAY - 1);
    dealDamage(level, troll, 1, 'magic');
    run(game, level, REGEN_DELAY - 1);
    expect(troll.hp).toBe(499);
    dealDamage(level, troll, 0, 'magic');
    run(game, level, 1);
    expect(troll.hp).toBe(549);
  });

  it('never heals past its full health, and never comes back from a killing blow', () => {
    const level = makeLevel();
    const game = fighting(level);
    const troll = put(game, level, 'troll', 100, { hp: 990 });
    const dying = put(game, level, 'troll', 200, { hp: 0 });
    run(game, level, 1);
    expect(troll.hp).toBe(1000);
    expect(game.enemies).not.toContain(dying);
  });
});

describe('a swamp witch', () => {
  const withHeroes = (...xs: number[]) => makeLevel({ heroes: xs.map((x) => ({ type: 'idle', x, y: 0 })) });

  it('curses the nearest hero in range, who cannot use abilities until it wears off', () => {
    const level = withHeroes(300, 180);
    const game = fighting(level);
    put(game, level, 'witch', 100);
    run(game, level, 1);
    expect(game.heroes.map((hero) => hero.cursedTicks ?? 0)).toEqual([0, CURSE_TICKS]);
    expect(canUseAbility(game, level, game.heroes[1], 0)).toBe(false);
    expect(canUseAbility(game, level, game.heroes[0], 0)).toBe(true);
    step(game, level, [{ type: 'useAbility', heroId: 2, ability: 0, x: 180, y: 0 }]);
    expect(game.heroes[1].lastCast).toBeNull();
    run(game, level, CURSE_TICKS - 1);
    expect(game.heroes[1].cursedTicks).toBe(0);
    expect(canUseAbility(game, level, game.heroes[1], 0)).toBe(true);
  });

  it('waits before the next curse, and passes over a hero already cursed', () => {
    const level = withHeroes(120, 200);
    const game = fighting(level);
    put(game, level, 'witch', 100);
    put(game, level, 'witch', 101);
    run(game, level, 1);
    expect(game.heroes.map((hero) => hero.cursedTicks)).toEqual([CURSE_TICKS, CURSE_TICKS]);
    run(game, level, CURSE_COOLDOWN - 1);
    expect(game.heroes.map((hero) => hero.cursedTicks)).toEqual([0, 0]);
    run(game, level, 1);
    expect(game.heroes.map((hero) => hero.cursedTicks)).toEqual([CURSE_TICKS, CURSE_TICKS]);
  });

  it('reaches as far as its radius, edge included, and picks the first hero between two as near', () => {
    const edge = withHeroes(100 + CURSE_RADIUS);
    const atEdge = fighting(edge);
    put(atEdge, edge, 'witch', 100);
    run(atEdge, edge, 1);
    expect(atEdge.heroes[0].cursedTicks).toBe(CURSE_TICKS);

    const past = withHeroes(101 + CURSE_RADIUS);
    const outside = fighting(past);
    const witch = put(outside, past, 'witch', 100);
    run(outside, past, 1);
    expect(outside.heroes[0].cursedTicks ?? 0).toBe(0);
    // With nobody to curse she keeps it ready.
    expect(witch.healCooldownTicks).toBe(0);

    const tied = withHeroes(140, 60);
    const both = fighting(tied);
    put(both, tied, 'witch', 100);
    run(both, tied, 1);
    expect(both.heroes.map((hero) => hero.cursedTicks ?? 0)).toEqual([CURSE_TICKS, 0]);
  });

  it('does nothing while stunned or held by a hero, nor to a fallen one', () => {
    const level = withHeroes(120);
    const stunned = fighting(level);
    put(stunned, level, 'witch', 100, { stunTicks: 10 });
    run(stunned, level, 5);
    expect(stunned.heroes[0].cursedTicks ?? 0).toBe(0);

    const guarded = makeLevel({ heroes: [{ type: 'knight', x: 100, y: 0 }] });
    const held = fighting(guarded);
    const witch = put(held, guarded, 'witch', 100);
    run(held, guarded, 5);
    expect(witch.blockedBy).toBe(1);
    expect(held.heroes[0].cursedTicks ?? 0).toBe(0);

    const fallen = fighting(level);
    fallen.heroes[0].respawnTicks = 100;
    put(fallen, level, 'witch', 100);
    run(fallen, level, 5);
    expect(fallen.heroes[0].cursedTicks ?? 0).toBe(0);
  });

  it('lets heroes walk, fight and recover their abilities meanwhile', () => {
    const level = makeLevel({ heroes: [{ type: 'archer', x: 120, y: 0 }] });
    const game = fighting(level);
    game.heroes[0].abilityCooldowns = [50];
    const witch = put(game, level, 'witch', 100, { hp: 1000, maxHp: 1000 });
    run(game, level, 10);
    expect(game.heroes[0].cursedTicks).toBeGreaterThan(0);
    expect(witch.hp).toBeLessThan(1000);
    expect(game.heroes[0].abilityCooldowns[0]).toBe(40);
  });

  it('leaves no curse once the wave ends, nor on a hero that falls', () => {
    const level = withHeroes(120);
    const game = fighting(level);
    const witch = put(game, level, 'witch', 100);
    run(game, level, 1);
    witch.hp = 0;
    run(game, level, 1);
    expect(game.phase).toBe('preparing');
    expect(game.heroes[0].cursedTicks).toBe(0);

    const deadly = makeLevel({ heroes: [{ type: 'knight', x: 100, y: 0 }] });
    const falling = fighting(deadly);
    falling.heroes[0].hp = 1;
    falling.heroes[0].cursedTicks = 100;
    put(falling, { ...deadly }, 'dummy', 100, { blockedBy: 1, attackCooldownTicks: 1 });
    const hitting: Level = { ...deadly, enemyTypes: { ...deadly.enemyTypes, dummy: { ...enemyBase, damage: 5 } } };
    run(falling, hitting, 1);
    expect(falling.heroes[0].respawnTicks).toBeGreaterThan(0);
    expect(falling.heroes[0].cursedTicks).toBe(0);
  });
});

describe('the state hash', () => {
  it('tells a worm underground and a cursed hero apart, and is the same as ever without them', () => {
    const level = makeLevel({ heroes: [{ type: 'idle', x: 700, y: 0 }] });
    const game = fighting(level);
    const worm = put(game, level, 'worm', 100);
    const plain = hashState(game);
    worm.burrowed = false;
    game.heroes[0].cursedTicks = 0;
    expect(hashState(game)).toBe(plain);
    worm.burrowed = true;
    const under = hashState(game);
    expect(under).not.toBe(plain);
    worm.burrowed = false;
    game.heroes[0].cursedTicks = 30;
    expect(hashState(game)).not.toBe(plain);
    expect(hashState(game)).not.toBe(under);
  });
});

describe('the four of them in the real game', () => {
  const { sand_worm, drummer, forest_troll, swamp_witch } = sharedRules.enemyTypes;

  it('have their traits', () => {
    expect(sand_worm.burrow!.undergroundTicks).toBeGreaterThan(0);
    // In the open at least as long as under it: there is always a time to hit it.
    expect(sand_worm.burrow!.surfaceTicks).toBeGreaterThanOrEqual(sand_worm.burrow!.undergroundTicks);
    expect(drummer.drums!.boost).toBeGreaterThan(0);
    expect(forest_troll.regen!.hpFraction).toBeGreaterThan(0);
    // A curse always wears off before the same witch can cast the next one.
    expect(swamp_witch.curse!.cooldownTicks).toBeGreaterThan(swamp_witch.curse!.durationTicks);
  });
});
