import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { createPath } from './path';
import {
  createGame,
  isBurning,
  respawnTicksOf,
  step,
  towerHaste,
  type Enemy,
  type EnemyType,
  type GameState,
  type HeroType,
  type Level,
  type TowerLevel,
} from './simulation';
import { hashState } from './stateHash';

// Traits a hero type may have on top of its values. Talents are what turns them
// on in the game (see `data/talents.ts`); the rules only ever read the trait.

const enemyBase: EnemyType = {
  maxHp: 1000,
  speed: 0,
  bounty: 0,
  livesCost: 1,
  damage: 20,
  attackIntervalTicks: 30,
  xp: 0,
  armor: 0,
  flying: false,
};

const heroBase: HeroType = {
  moveSpeed: 100,
  range: 100,
  damage: 0,
  attackIntervalTicks: 10_000,
  maxHp: 100,
  blockCount: 0,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  healAmount: 0,
  healIntervalTicks: 0,
  healRange: 0,
  abilities: [],
  damageType: 'physical',
  hitsFlying: true,
};

const bow: TowerLevel = {
  cost: 10,
  damage: 1,
  range: 1000,
  attackIntervalTicks: 40,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  damageType: 'physical',
  hitsFlying: true,
};

/** A straight 800 px road along y = 0, and the given heroes standing at x = 400. */
function makeLevel(heroes: Partial<HeroType>[], overrides: Partial<Level> = {}): Level {
  const wave = [{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 50_000 }];
  return {
    width: 800,
    height: 400,
    paths: [createPath([{ x: 0, y: 0 }, { x: 800, y: 0 }])],
    waves: [wave, wave],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: {
      dummy: enemyBase,
      armored: { ...enemyBase, armor: 0.5 },
      flyer: { ...enemyBase, flying: true },
    },
    heroTypes: Object.fromEntries(heroes.map((hero, index) => [`hero${index}`, { ...heroBase, ...hero }])),
    heroes: heroes.map((_, index) => ({ type: `hero${index}`, x: 400, y: 0 })),
    heroRespawnTicks: 600,
    xpRange: 1000,
    xpThresholds: [0],
    levelBonus: 0,
    towerTypes: { bow: { levels: [bow] } },
    buildSlots: [{ x: 400, y: 50 }, { x: 700, y: 50 }],
    sellRefund: 0.6,
    ...overrides,
  };
}

function put(game: GameState, level: Level, type: string, distance: number, extra: Partial<Enemy> = {}): Enemy {
  const { maxHp, speed } = level.enemyTypes[type];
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
    healCooldownTicks: 0,
    revived: false,
    ...extra,
  };
  game.enemies.push(enemy);
  return enemy;
}

function started(level: Level): GameState {
  const game = createGame(level, 1);
  step(game, level, [{ type: 'startWave' }]);
  return game;
}

function run(game: GameState, level: Level, ticks: number): void {
  for (let tick = 0; tick < ticks; tick++) step(game, level);
}

describe('thorns', () => {
  it('give back a share of every blow to the enemy that dealt it, and to no other', () => {
    const level = makeLevel([{ blockCount: 1, thorns: 0.5 }]);
    const game = started(level);
    const held = put(game, level, 'dummy', 400);
    const other = put(game, level, 'dummy', 410);
    run(game, level, 31);
    expect(game.heroes[0].hp).toBe(80);
    expect(held.hp).toBe(990);
    expect(other.hp).toBe(1000);
  });

  it('go through armor, and answer even the blow that kills', () => {
    const level = makeLevel([{ blockCount: 1, thorns: 0.5, maxHp: 10 }]);
    const game = started(level);
    const held = put(game, level, 'armored', 400);
    run(game, level, 31);
    expect(game.heroes[0].respawnTicks).toBeGreaterThan(0);
    expect(held.hp).toBe(990);
  });

  it('are cut down by magic resistance, and shields soak up the rest first', () => {
    const level = makeLevel([{ blockCount: 1, thorns: 0.5 }]);
    level.enemyTypes = { ...level.enemyTypes, warded: { ...enemyBase, magicResist: 0.4 } };
    const game = started(level);
    const held = put(game, level, 'warded', 400, { shield: 2, shieldTicks: 9999 });
    run(game, level, 31);
    // Ten back, six of them past the resistance, two of those into the shield.
    expect(held.hp).toBeCloseTo(996);
    expect(held.shield).toBe(0);
  });

  it('may kill, paying like any other death', () => {
    const level = makeLevel([{ blockCount: 1, thorns: 0.5 }]);
    level.enemyTypes = { ...level.enemyTypes, dummy: { ...enemyBase, bounty: 7 } } as Level['enemyTypes'];
    const game = started(level);
    put(game, level, 'dummy', 400, { hp: 5 });
    run(game, level, 31);
    expect(game.enemies).toEqual([]);
    expect(game.gold).toBe(1007);
  });
});

describe('a basic attack with traits of its own', () => {
  it('that pierces goes through all the armor', () => {
    const shoot = (armorPierce?: number): number => {
      const level = makeLevel([{ damage: 100, ...(armorPierce !== undefined && { armorPierce }) }]);
      const game = started(level);
      const enemy = put(game, level, 'armored', 420);
      run(game, level, 1);
      return enemy.hp;
    };
    expect(shoot()).toBe(950);
    expect(shoot(1)).toBe(900);
  });

  it('that jumps strikes one more enemy near the first, once', () => {
    const level = makeLevel([{ damage: 100, chainJumps: 1, chainRange: 60 }]);
    const game = started(level);
    const first = put(game, level, 'dummy', 480);
    const near = put(game, level, 'dummy', 440);
    const third = put(game, level, 'dummy', 420);
    run(game, level, 1);
    expect([first.hp, near.hp, third.hp]).toEqual([900, 900, 1000]);
    expect(game.heroes[0].lastShot!.struck!.map((hit) => hit.id)).toEqual([first.id, near.id]);
  });

  it('that jumps finds nobody past its reach', () => {
    const level = makeLevel([{ damage: 100, chainJumps: 1, chainRange: 30 }]);
    const game = started(level);
    put(game, level, 'dummy', 480);
    const far = put(game, level, 'dummy', 440);
    run(game, level, 1);
    expect(far.hp).toBe(1000);
  });
});

describe('an ability that leaves the ground burning', () => {
  const burn = { damage: 4, durationTicks: 60 };
  const ember: HeroType['abilities'][number] = {
    cooldownTicks: 1000,
    targeted: true,
    castRange: 300,
    radius: 50,
    damage: 100,
    stunTicks: 0,
    zone: { durationTicks: 120, intervalTicks: 30, slowFactor: 1, healAmount: 0, damage: 0, burn },
    damageType: 'magic',
    hitsFlying: true,
    unlockLevel: 1,
  };

  function cast(): { game: GameState; level: Level } {
    const level = makeLevel([{ abilities: [ember] }]);
    const game = started(level);
    step(game, level, [{ type: 'useAbility', heroId: 1, ability: 0, x: 500, y: 0 }]);
    return { game, level };
  }

  it('sets on fire whoever walks in later, for as long as it burns, and they go on burning outside', () => {
    const { game, level } = cast();
    const late = put(game, level, 'dummy', 500);
    const outside = put(game, level, 'dummy', 600);
    run(game, level, 50);
    expect(isBurning(late)).toBe(true);
    expect(isBurning(outside)).toBe(false);
    expect(late.hp).toBeLessThan(1000);
    late.distance = 700;
    run(game, level, 20);
    expect(isBurning(late)).toBe(true);
  });

  it('goes out when its time is up', () => {
    const { game, level } = cast();
    run(game, level, 121);
    expect(game.zones).toEqual([]);
    const enemy = put(game, level, 'dummy', 500);
    run(game, level, 40);
    expect(isBurning(enemy)).toBe(false);
  });

  it('burns harder the higher the hero, like the rest of the ability', () => {
    const level = makeLevel([{ abilities: [ember] }], { xpThresholds: [0, 10], levelBonus: 0.5 });
    const game = started(level);
    game.heroes[0].level = 2;
    step(game, level, [{ type: 'useAbility', heroId: 1, ability: 0, x: 500, y: 0 }]);
    expect(game.zones[0].burn).toEqual({ damage: 6, durationTicks: 60 });
    // The level's own values are never touched.
    expect(level.heroTypes.hero0.abilities[0].zone!.burn).toEqual(burn);
  });

  it('counts in the fingerprint of the game, and a zone without fire does not change it', () => {
    const { game } = cast();
    const withFire = hashState(game);
    game.zones[0].burn = { ...burn, damage: 5 };
    expect(hashState(game)).not.toBe(withFire);
    delete game.zones[0].burn;
    const without = hashState(game);
    game.zones[0].burn = undefined;
    expect(hashState(game)).toBe(without);
  });
});

describe('a hero that blesses the towers', () => {
  const blessing = { radius: 100, haste: 0.25 };

  /** How long the tower on `slot` waits after its first shot. */
  function waitAfterShot(level: Level, slot: number, down = false): number {
    const game = started(level);
    put(game, level, 'dummy', 400, { hp: 1e9, maxHp: 1e9 });
    if (down) for (const hero of game.heroes) hero.respawnTicks = 500;
    step(game, level, [{ type: 'buildTower', slot, tower: 'bow' }]);
    return game.towers[0].cooldownTicks;
  }

  it('makes those near it fire faster, and no others', () => {
    const level = makeLevel([{ blessing }]);
    expect(waitAfterShot(level, 0)).toBe(32);
    expect(waitAfterShot(level, 1)).toBe(40);
    expect(waitAfterShot(makeLevel([{}]), 0)).toBe(40);
  });

  it('does not add up with another: the stronger counts', () => {
    expect(waitAfterShot(makeLevel([{ blessing }, { blessing }]), 0)).toBe(32);
    expect(waitAfterShot(makeLevel([{ blessing }, { blessing: { radius: 100, haste: 1 } }]), 0)).toBe(20);
  });

  it('stops while the hero is down', () => {
    expect(waitAfterShot(makeLevel([{ blessing }]), 0, true)).toBe(40);
  });

  it('follows the hero around, its edge included', () => {
    const level = makeLevel([{ blessing }]);
    const game = createGame(level, 1);
    expect(towerHaste(game, level, 0)).toBe(0.25);
    Object.assign(game.heroes[0], { x: 500, y: 50 });
    expect(towerHaste(game, level, 0)).toBe(0.25);
    Object.assign(game.heroes[0], { x: 501, y: 50 });
    expect(towerHaste(game, level, 0)).toBe(0);
  });
});

describe('a hero that brings the fallen back sooner', () => {
  it('shortens the wait of every hero, its own too, and only once', () => {
    const level = makeLevel([{ blockCount: 1, maxHp: 10 }, { fasterReturn: 0.4 }, { fasterReturn: 0.3 }]);
    expect(respawnTicksOf(level)).toBe(360);
    const game = started(level);
    put(game, level, 'dummy', 400);
    while (game.heroes[0].respawnTicks === 0) step(game, level);
    expect(game.heroes[0].respawnTicks).toBe(360);
  });

  it('changes nothing for a team without one, even if the level knows the type', () => {
    const level = makeLevel([{}, { fasterReturn: 0.4 }]);
    expect(respawnTicksOf({ ...level, heroes: level.heroes.slice(0, 1) })).toBe(600);
    expect(respawnTicksOf(MAPS[0].level)).toBe(MAPS[0].level.heroRespawnTicks);
  });
});
