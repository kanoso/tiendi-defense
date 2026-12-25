import { describe, expect, it } from 'vitest';
import { createPath, nearestOnPath } from './path';
import {
  createGame,
  isNestStanding,
  nestSpots,
  step,
  type EnemyType,
  type GameState,
  type HeroType,
  type Level,
  type Nest,
  type Shrine,
} from './simulation';
import { hashState } from './stateHash';

// The fixed buildings of a map: shrines that heal the heroes near them, and
// nests that send small enemies onto the road until a hero tears them down.

const HEAL_INTERVAL = 40;
const SHRINE: Shrine = { kind: 'shrine', look: 'oasis', x: 100, y: 200, radius: 60, healAmount: 7, intervalTicks: HEAL_INTERVAL };

const NEST_INTERVAL = 50;
const NEST: Nest = { kind: 'nest', x: 300, y: 60, maxHp: 100, bounty: 80, enemy: 'grub', intervalTicks: NEST_INTERVAL, maxAlive: 2 };

const enemyBase: EnemyType = {
  maxHp: 100,
  speed: 0,
  bounty: 10,
  livesCost: 1,
  damage: 0,
  attackIntervalTicks: 30,
  xp: 0,
  armor: 0,
  flying: false,
};

const heroBase: HeroType = {
  moveSpeed: 100,
  range: 50,
  damage: 0,
  attackIntervalTicks: 10,
  maxHp: 1000,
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

/** Two straight 800 px roads, along y = 0 and y = 400. */
function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    width: 800,
    height: 400,
    paths: [
      createPath([{ x: 0, y: 0 }, { x: 800, y: 0 }]),
      createPath([{ x: 800, y: 400 }, { x: 0, y: 400 }]),
    ],
    waves: [[{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }], [{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }]],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: { dummy: { ...enemyBase }, grub: { ...enemyBase, maxHp: 10, bounty: 0, summoned: true } },
    heroTypes: { idle: { ...heroBase }, fighter: { ...heroBase, damage: 30 } },
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0],
    levelBonus: 0,
    towerTypes: {
      bow: {
        levels: [
          { cost: 10, damage: 10, range: 500, attackIntervalTicks: 10, splashRadius: 0, slowFactor: 1, slowTicks: 0, damageType: 'physical', hitsFlying: true },
        ],
      },
    },
    buildSlots: [{ x: 300, y: 100 }],
    sellRefund: 0.6,
    ...overrides,
  };
}

/** A game with its first wave under way and its one still enemy on the road. */
function fighting(level: Level): GameState {
  const game = createGame(level, 1);
  step(game, level, [{ type: 'startWave' }]);
  return game;
}

function run(game: GameState, level: Level, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game, level);
}

const grubs = (game: GameState) => game.enemies.filter((enemy) => enemy.type === 'grub');

describe('the nearest point of a road', () => {
  it('is measured along the road, on its lines, corners and ends', () => {
    const road = createPath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
    expect(nearestOnPath(road, { x: 30, y: 20 })).toEqual({ distance: 30, away: 20 });
    expect(nearestOnPath(road, { x: 130, y: 40 })).toEqual({ distance: 140, away: 30 });
    expect(nearestOnPath(road, { x: 103, y: -4 })).toEqual({ distance: 100, away: 5 });
    expect(nearestOnPath(road, { x: 100, y: 160 })).toEqual({ distance: 200, away: 60 });
  });
});

describe('a shrine', () => {
  const level = makeLevel({
    structures: [SHRINE],
    heroes: [
      { type: 'idle', x: 100, y: 140 },
      { type: 'idle', x: 100, y: 139 },
      { type: 'idle', x: 110, y: 200 },
    ],
  });

  it('heals every living hero within its radius, edge included, once an interval', () => {
    const game = fighting(level);
    for (const hero of game.heroes) hero.hp = 500;
    game.heroes[2].hp = 0;
    game.heroes[2].respawnTicks = 500;
    run(game, level, HEAL_INTERVAL);
    expect(game.heroes.map((hero) => hero.hp)).toEqual([507, 500, 0]);
    run(game, level, HEAL_INTERVAL * 2);
    expect(game.heroes[0].hp).toBe(521);
  });

  it('never heals past full health, and works between waves too', () => {
    const game = createGame(level, 1);
    game.heroes[0].hp = 998;
    run(game, level, HEAL_INTERVAL);
    expect(game.phase).toBe('preparing');
    expect(game.heroes[0].hp).toBe(1000);
  });
});

describe('an enemy nest', () => {
  const level = makeLevel({ structures: [SHRINE, NEST] });

  it('sends its enemy onto the nearest point of the nearest road, a whole wait into the wave', () => {
    const game = fighting(level);
    run(game, level, NEST_INTERVAL - 2);
    expect(grubs(game)).toHaveLength(0);
    run(game, level, 1);
    expect(grubs(game)).toHaveLength(1);
    expect(grubs(game)[0]).toMatchObject({ path: 0, distance: 300, nest: 0, hp: 10 });

    const low = makeLevel({ structures: [{ ...NEST, x: 700, y: 390 }] });
    expect(nestSpots(low)[0]).toMatchObject({ path: 1, distance: 100 });
  });

  it('keeps no more of its own alive than its cap, and sends another when one dies', () => {
    const game = fighting(level);
    run(game, level, NEST_INTERVAL * 6);
    expect(grubs(game)).toHaveLength(NEST.maxAlive);
    grubs(game)[0].hp = 0;
    run(game, level, 2);
    expect(grubs(game)).toHaveLength(NEST.maxAlive);
  });

  it('sends nothing between waves', () => {
    const game = createGame(level, 1);
    run(game, level, NEST_INTERVAL * 4);
    expect(game.enemies).toHaveLength(0);
  });

  it('sends nothing once only its own are left, so it never keeps a wave from ending', () => {
    const game = fighting(level);
    run(game, level, NEST_INTERVAL);
    game.enemies.find((enemy) => enemy.type === 'dummy')!.hp = 0;
    run(game, level, NEST_INTERVAL * 5);
    expect(grubs(game)).toHaveLength(1);
    expect(game.phase).toBe('wave');
    grubs(game)[0].hp = 0;
    run(game, level, 1);
    expect(game.phase).toBe('preparing');
    // The next wave gives a whole wait again.
    step(game, level, [{ type: 'startWave' }]);
    run(game, level, NEST_INTERVAL - 2);
    expect(grubs(game)).toHaveLength(0);
  });

  it('sends nothing before the wave it wakes on, though heroes can already attack it', () => {
    const late = makeLevel({ structures: [{ ...NEST, fromWave: 2 }], heroes: [{ type: 'fighter', x: 300, y: 110 }] });
    const game = fighting(late);
    expect(game.nests![0].hp).toBe(70);
    game.heroes[0].targetX = game.heroes[0].x = 0;
    run(game, late, NEST_INTERVAL * 3);
    expect(grubs(game)).toHaveLength(0);
    game.enemies[0].hp = 0;
    step(game, late);
    step(game, late, [{ type: 'startWave' }]);
    run(game, late, NEST_INTERVAL);
    expect(grubs(game)).toHaveLength(1);
  });

  it('is never a target for towers', () => {
    const game = createGame(level, 1);
    step(game, level, [{ type: 'buildTower', slot: 0, tower: 'bow' }]);
    step(game, level, [{ type: 'startWave' }]);
    game.enemies[0].hp = 1e9;
    run(game, level, 40);
    expect(game.nests![0].hp).toBe(NEST.maxHp);
  });

  it('is attacked by a hero in reach with no enemy to fight, and only then', () => {
    const near = makeLevel({ structures: [NEST], heroes: [{ type: 'fighter', x: 300, y: 110 }] });
    const game = fighting(near);
    expect(game.nests![0].hp).toBe(70);
    expect(game.heroes[0].lastShot).toMatchObject({ x: NEST.x, y: NEST.y });
    expect(game.heroes[0].cooldownTicks).toBe(10);

    const busy = makeLevel({ structures: [NEST], heroes: [{ type: 'fighter', x: 300, y: 40 }] });
    const other = createGame(busy, 1);
    step(other, busy, [{ type: 'startWave' }]);
    const before = other.nests![0].hp;
    other.enemies[0].distance = 300;
    other.enemies[0].hp = 1e9;
    run(other, busy, 30);
    expect(other.nests![0].hp).toBe(before);

    const far = makeLevel({ structures: [NEST], heroes: [{ type: 'fighter', x: 300, y: 111 }] });
    const idle = fighting(far);
    run(idle, far, 30);
    expect(idle.nests![0].hp).toBe(NEST.maxHp);
  });

  it('pays its gold once when destroyed, and stays destroyed for the rest of the game', () => {
    const near = makeLevel({ structures: [NEST], heroes: [{ type: 'fighter', x: 300, y: 110 }] });
    const game = fighting(near);
    expect(isNestStanding(game, 0)).toBe(true);
    run(game, near, 30);
    expect(isNestStanding(game, 0)).toBe(false);
    expect(game.nests![0].hp).toBe(0);
    expect(game.gold).toBe(1080);
    game.enemies[0].hp = 1e9;
    run(game, near, NEST_INTERVAL * 4);
    expect(grubs(game)).toHaveLength(0);
    expect(game.gold).toBe(1080);
    for (const enemy of game.enemies) enemy.hp = 0;
    step(game, near);
    step(game, near, [{ type: 'startWave' }]);
    run(game, near, NEST_INTERVAL * 3);
    expect(isNestStanding(game, 0)).toBe(false);
    expect(grubs(game)).toHaveLength(0);
  });

  it('keeps the damage done to it from one wave to the next', () => {
    const near = makeLevel({ structures: [NEST], heroes: [{ type: 'fighter', x: 300, y: 110 }] });
    const game = fighting(near);
    game.enemies[0].hp = 0;
    step(game, near);
    expect(game.phase).toBe('preparing');
    expect(game.nests![0].hp).toBe(70);
  });
});

describe('the state of a map with buildings', () => {
  it('lists its nests in order, and a map without them has no such list', () => {
    expect(createGame(makeLevel({ structures: [NEST, SHRINE, { ...NEST, maxHp: 50 }] }), 1).nests?.map((nest) => nest.hp)).toEqual([100, 50]);
    expect('nests' in createGame(makeLevel(), 1)).toBe(false);
    expect('nests' in createGame(makeLevel({ structures: [SHRINE] }), 1)).toBe(false);
  });

  it('hashes the health of a nest and whose enemy is whose', () => {
    const level = makeLevel({ structures: [NEST] });
    const game = fighting(level);
    run(game, level, NEST_INTERVAL);
    const plain = hashState(game);
    game.nests![0].hp--;
    expect(hashState(game)).not.toBe(plain);
    game.nests![0].hp++;
    expect(hashState(game)).toBe(plain);
    delete grubs(game)[0].nest;
    expect(hashState(game)).not.toBe(plain);
  });

  it('stands its nests up again for a state that lacks them', () => {
    const level = makeLevel({ structures: [NEST] });
    const game = createGame(level, 1);
    delete game.nests;
    step(game, level);
    expect(game.nests).toEqual(createGame(level, 1).nests);
  });

  it('plays the same with the same seed and commands', () => {
    const level = makeLevel({ structures: [SHRINE, NEST], heroes: [{ type: 'fighter', x: 100, y: 200 }] });
    const play = () => {
      const game = fighting(level);
      step(game, level, [{ type: 'moveHero', heroId: 1, x: 290, y: 70 }]);
      run(game, level, 400);
      return hashState(game);
    };
    expect(play()).toBe(play());
  });
});
