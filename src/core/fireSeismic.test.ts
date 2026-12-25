import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import { BURN_PULSE_TICKS } from './combat';
import { createPath } from './path';
import {
  createGame,
  isBurning,
  isTowerOffered,
  isUnderground,
  step,
  type Enemy,
  type EnemyType,
  type GameState,
  type Level,
  type TowerLevel,
} from './simulation';
import { hashState } from './stateHash';

// The two towers only some maps offer: one that sets enemies on fire and one
// that shakes the ground around it.

const RANGE = 100;
const BURN = { damage: 4, durationTicks: 60 };

const enemyBase: EnemyType = {
  maxHp: 1000,
  speed: 0,
  bounty: 10,
  livesCost: 1,
  damage: 0,
  attackIntervalTicks: 30,
  xp: 0,
  armor: 0,
  flying: false,
};

const towerBase: TowerLevel = {
  cost: 10,
  damage: 10,
  range: RANGE,
  // Long enough to fire once in a test.
  attackIntervalTicks: 10_000,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  damageType: 'magic',
  hitsFlying: true,
};

const fireLevel: TowerLevel = { ...towerBase, burn: BURN };
const quakeLevel: TowerLevel = { ...towerBase, damageType: 'physical', hitsFlying: false, quake: true, stunTicks: 20 };

/** A straight 800 px road along y = 0, a slot by its middle and another far off. */
function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    width: 800,
    height: 400,
    paths: [createPath([{ x: 0, y: 0 }, { x: 800, y: 0 }])],
    waves: [[{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 5000 }], [{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 5000 }]],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: {
      dummy: { ...enemyBase },
      flyer: { ...enemyBase, flying: true },
      armored: { ...enemyBase, armor: 0.5 },
      boss: { ...enemyBase, bossLike: true, stunResist: 0.5 },
      ghost: { ...enemyBase, hidden: { revealRadius: 50 } },
      worm: { ...enemyBase, burrow: { surfaceTicks: 120, undergroundTicks: 90 } },
      troll: { ...enemyBase, regen: { delayTicks: 5, intervalTicks: 5, hpFraction: 0.1 } },
      skeleton: { ...enemyBase, revive: { hpFraction: 0.5, delayTicks: 20 } },
    },
    heroTypes: {},
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0],
    levelBonus: 0,
    towerTypes: {
      bow: { levels: [{ ...towerBase, damageType: 'physical' }] },
      fire: { special: true, levels: [fireLevel] },
      ember: { special: true, levels: [{ ...fireLevel, burn: { damage: 1, durationTicks: 600 } }] },
      blaze: { special: true, levels: [{ ...fireLevel, burn: { damage: 9, durationTicks: 30 } }] },
      flame: { special: true, levels: [{ ...fireLevel, splashRadius: 40 }] },
      seismic: { special: true, levels: [quakeLevel] },
    },
    specialTowers: ['fire', 'ember', 'blaze', 'flame', 'seismic'],
    buildSlots: [{ x: 400, y: 50 }, { x: 420, y: 50 }],
    sellRefund: 0.6,
    ...overrides,
  };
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

/** A game under way with those towers on the slots, before any of them fires. */
function withTowers(level: Level, ...towers: string[]): GameState {
  const game = createGame(level, 1);
  step(game, level, [
    ...towers.map((tower, slot) => ({ type: 'buildTower' as const, slot, tower })),
    { type: 'startWave' as const },
  ]);
  return game;
}

/** What `ticks` of burning at `damage` a pulse takes, from the tick after `from`. */
function burnt(from: number, ticks: number, damage: number): number {
  return (Math.floor((from + ticks) / BURN_PULSE_TICKS) - Math.floor(from / BURN_PULSE_TICKS)) * damage;
}

describe('a map that does not offer a tower', () => {
  const closed = makeLevel({ specialTowers: undefined });
  const some = makeLevel({ specialTowers: ['fire'] });

  it('says so, and offers every ordinary one', () => {
    expect(isTowerOffered(closed, 'bow')).toBe(true);
    expect(isTowerOffered(closed, 'fire')).toBe(false);
    expect(isTowerOffered(some, 'fire')).toBe(true);
    expect(isTowerOffered(some, 'seismic')).toBe(false);
    expect(isTowerOffered(some, 'toString')).toBe(false);
  });

  it('refuses the order to build it, whoever sends it, and keeps the gold', () => {
    const game = withTowers(closed, 'fire');
    expect(game.towers).toHaveLength(0);
    expect(game.gold).toBe(1000);
    step(game, some, [{ type: 'buildTower', slot: 0, tower: 'seismic' }]);
    expect(game.towers).toHaveLength(0);
    step(game, some, [{ type: 'buildTower', slot: 0, tower: 'fire' }]);
    expect(game.towers).toHaveLength(1);
  });
});

describe('a tower that burns', () => {
  it('hurts what it hits at once, and then a little at a time while it burns', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const enemy = put(game, level, 'dummy', 400);
    step(game, level);
    expect(enemy.hp).toBe(990);
    expect(isBurning(enemy)).toBe(true);
    const from = game.tick;
    run(game, level, BURN.durationTicks);
    expect(enemy.hp).toBe(990 - burnt(from, BURN.durationTicks, BURN.damage));
    expect(enemy.hp).toBeLessThan(990);
    expect(isBurning(enemy)).toBe(false);
    const after = enemy.hp;
    run(game, level, 100);
    expect(enemy.hp).toBe(after);
  });

  it('reaches flyers', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const flyer = put(game, level, 'flyer', 400);
    step(game, level);
    expect(isBurning(flyer)).toBe(true);
  });

  it('never adds two fires up: a stronger one takes over, a weaker one changes nothing', () => {
    const level = makeLevel();
    const strongFirst = withTowers(level, 'fire', 'ember');
    const first = put(strongFirst, level, 'dummy', 400);
    step(strongFirst, level);
    expect(first).toMatchObject({ burnDamage: 4, burnTicks: 60 });

    const weakFirst = withTowers(level, 'fire', 'blaze');
    const second = put(weakFirst, level, 'dummy', 400);
    step(weakFirst, level);
    expect(second).toMatchObject({ burnDamage: 9, burnTicks: 30 });
  });

  it('starts the time over when the same fire hits again', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const enemy = put(game, level, 'dummy', 400);
    step(game, level);
    run(game, level, 40);
    expect(enemy.burnTicks).toBe(20);
    game.towers[0].cooldownTicks = 1;
    step(game, level);
    expect(enemy.burnTicks).toBe(60);
  });

  it('keeps hurting an enemy hit so often that its fire never gets to run down', () => {
    const level = makeLevel({
      towerTypes: { fire: { special: true, levels: [{ ...fireLevel, damage: 0, attackIntervalTicks: 7 }] } },
    });
    const game = withTowers(level, 'fire');
    const enemy = put(game, level, 'dummy', 400);
    step(game, level);
    const from = game.tick;
    run(game, level, 150);
    expect(enemy.hp).toBe(1000 - burnt(from, 150, BURN.damage));
  });

  it('goes for an enemy that is not on fire yet before one that is', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire', 'fire');
    const ahead = put(game, level, 'dummy', 420);
    const behind = put(game, level, 'dummy', 390);
    step(game, level);
    expect(isBurning(ahead)).toBe(true);
    expect(isBurning(behind)).toBe(true);
  });

  it('sets fire to everything its splash lands on', () => {
    const level = makeLevel();
    const game = withTowers(level, 'flame');
    const near = put(game, level, 'dummy', 400);
    const beside = put(game, level, 'dummy', 370);
    const off = put(game, level, 'dummy', 350);
    step(game, level);
    expect([near, beside, off].map(isBurning)).toEqual([true, true, false]);
  });

  it('keeps a troll from healing for as long as it burns', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const troll = put(game, level, 'troll', 400, { hp: 500 });
    step(game, level);
    let least = troll.hp;
    while (isBurning(troll)) {
      expect(troll.hp).toBeLessThanOrEqual(least);
      least = troll.hp;
      step(game, level);
    }
    run(game, level, 10);
    expect(troll.hp).toBeGreaterThan(least);
  });

  it('kills for its bounty, and goes out when a skeleton falls to rise again', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const gold = game.gold;
    put(game, level, 'dummy', 400, { hp: 11 });
    step(game, level);
    expect(game.enemies).toHaveLength(1);
    run(game, level, BURN_PULSE_TICKS);
    expect(game.enemies).toHaveLength(0);
    expect(game.gold).toBe(gold + 10);

    const other = withTowers(level, 'fire');
    const skeleton = put(other, level, 'skeleton', 400, { hp: 11 });
    run(other, level, BURN_PULSE_TICKS + 1);
    expect(other.rising).toHaveLength(1);
    run(other, level, 20);
    expect(other.enemies).toContain(skeleton);
    expect(isBurning(skeleton)).toBe(false);
  });

  it('is put out by the sand when a worm goes under', () => {
    const level = makeLevel();
    const game = withTowers(level, 'fire');
    const worm = put(game, level, 'worm', 400, { healCooldownTicks: 10 });
    step(game, level);
    expect(isBurning(worm)).toBe(true);
    run(game, level, 10);
    expect(isUnderground(worm)).toBe(true);
    expect(isBurning(worm)).toBe(false);
    const hp = worm.hp;
    run(game, level, 30);
    expect(worm.hp).toBe(hp);
  });
});

describe('a tower that shakes the ground', () => {
  it('hurts and stuns everything on the ground in its range at once, edge included', () => {
    const level = makeLevel({ buildSlots: [{ x: 400, y: 0 }] });
    const game = withTowers(level, 'seismic');
    const hit = [300, 400, 460, 500].map((distance) => put(game, level, 'dummy', distance));
    const outside = put(game, level, 'dummy', 501);
    const armored = put(game, level, 'armored', 420);
    step(game, level);
    for (const enemy of hit) expect(enemy).toMatchObject({ hp: 990, stunTicks: 20 });
    expect(armored.hp).toBe(995);
    expect(outside).toMatchObject({ hp: 1000, stunTicks: 0 });
    expect(game.towers[0].lastShot).toMatchObject({ x: 400, y: 0 });
    expect(game.towers[0].cooldownTicks).toBe(10_000);
  });

  it('leaves flyers alone, and does not fire for them', () => {
    const level = makeLevel();
    const game = withTowers(level, 'seismic');
    const flyer = put(game, level, 'flyer', 400);
    run(game, level, 3);
    expect(game.towers[0].lastShot).toBeNull();
    put(game, level, 'dummy', 400);
    step(game, level);
    expect(game.towers[0].lastShot).not.toBeNull();
    expect(flyer).toMatchObject({ hp: 1000, stunTicks: 0 });
  });

  it('stuns a boss for less, as every stun does', () => {
    const level = makeLevel();
    const game = withTowers(level, 'seismic');
    const boss = put(game, level, 'boss', 400);
    step(game, level);
    expect(boss.stunTicks).toBe(10);
  });

  it('feels a worm under the ground, hurts it and throws it up to the surface for a whole stretch', () => {
    const level = makeLevel();
    const game = withTowers(level, 'seismic');
    const worm = put(game, level, 'worm', 400, { burrowed: true, healCooldownTicks: 50 });
    step(game, level);
    expect(isUnderground(worm)).toBe(false);
    expect(worm).toMatchObject({ hp: 990, stunTicks: 20, healCooldownTicks: 120 });
  });

  it('is not set off by a ghost it cannot see, but hits it along with the rest', () => {
    const level = makeLevel();
    const game = withTowers(level, 'seismic');
    const ghost = put(game, level, 'ghost', 400);
    step(game, level);
    expect(ghost.hp).toBe(1000);
    put(game, level, 'dummy', 410);
    step(game, level);
    expect(ghost.hp).toBe(990);
  });

  it('does nothing while a saboteur keeps it out of action', () => {
    const level = makeLevel();
    const game = withTowers(level, 'seismic');
    game.towers[0].disabledTicks = 10;
    const enemy = put(game, level, 'dummy', 400);
    run(game, level, 5);
    expect(enemy.hp).toBe(1000);
  });
});

describe('the state hash', () => {
  it('counts a fire, and is the same as ever without one', () => {
    const level = makeLevel();
    const game = withTowers(level);
    const enemy = put(game, level, 'dummy', 400);
    const plain = hashState(game);
    enemy.burnTicks = 0;
    enemy.burnDamage = 0;
    expect(hashState(game)).toBe(plain);
    enemy.burnTicks = 10;
    enemy.burnDamage = 3;
    const burning = hashState(game);
    expect(burning).not.toBe(plain);
    enemy.burnDamage = 4;
    expect(hashState(game)).not.toBe(burning);
  });
});

describe('the two towers in the real game', () => {
  const { fire, seismic, ...ordinary } = sharedRules.towerTypes;

  it('are the only ones a map has to offer by name', () => {
    expect(fire.special).toBe(true);
    expect(seismic.special).toBe(true);
    for (const [name, type] of Object.entries(ordinary)) expect(type.special, name).toBeUndefined();
  });

  it('burn or shake at every level and in both branches', () => {
    const all = (type: typeof fire) => [...type.levels, ...type.branches!.flatMap((branch) => branch.levels)];
    expect(fire.levels).toHaveLength(3);
    expect(seismic.levels).toHaveLength(3);
    for (const stats of all(fire)) {
      expect(stats.burn!.damage).toBeGreaterThan(0);
      expect(stats.hitsFlying).toBe(true);
    }
    for (const stats of all(seismic)) {
      expect(stats.quake).toBe(true);
      expect(stats.stunTicks).toBeGreaterThan(0);
      expect(stats.hitsFlying).toBe(false);
      // Never the whole time: what it holds always gets to walk on.
      expect(stats.stunTicks! * 2).toBeLessThan(stats.attackIntervalTicks);
    }
  });

  it('fire has the shortest range of the towers that aim', () => {
    for (const [name, type] of Object.entries(ordinary)) {
      type.levels.forEach((stats, index) => expect(fire.levels[index].range, name).toBeLessThan(stats.range));
    }
  });

  it('branch into a wider flame or a longer, slowing burn, and into a wider or a harder shake', () => {
    const [flames, tar] = fire.branches!;
    expect([flames.id, tar.id]).toEqual(['lanzallamas', 'brea']);
    expect(flames.levels[0].splashRadius).toBeGreaterThan(0);
    expect(tar.levels[0].burn!.durationTicks).toBeGreaterThan(flames.levels[0].burn!.durationTicks);
    expect(tar.levels[0].slowFactor).toBeLessThan(1);
    const [quake, hammer] = seismic.branches!;
    expect([quake.id, hammer.id]).toEqual(['terremoto', 'martillo']);
    expect(quake.levels[0].range).toBeGreaterThan(hammer.levels[0].range);
    expect(hammer.levels[0].damage).toBeGreaterThan(quake.levels[0].damage);
    expect(hammer.levels[0].stunTicks!).toBeGreaterThan(quake.levels[0].stunTicks!);
  });
});
