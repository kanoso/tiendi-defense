import { describe, expect, it } from 'vitest';
import { findMap, MAPS } from '../data/maps';
import { sharedRules } from '../data/rules';
import { createPath } from './path';
import {
  createGame,
  isTowerWorking,
  step,
  type Command,
  type Enemy,
  type EnemyType,
  type GameState,
  type HeroType,
  type Level,
  type TowerLevel,
} from './simulation';
import { hashState } from './stateHash';
import { withStateDefaults } from './stateDefaults';

// The enemies of the Ciudadela Caída: a necromancer that raises a skeleton
// where an enemy dies near it, and a saboteur that puts a tower near it out of
// action for a while.

const RAISE_RADIUS = 100;
const RAISE_COOLDOWN = 240;
const SABOTAGE_RADIUS = 70;
const DISABLE_TICKS = 180;
const SABOTAGE_COOLDOWN = 480;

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

const towerBase: TowerLevel = {
  cost: 10,
  damage: 10,
  range: 1000,
  attackIntervalTicks: 30,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  damageType: 'physical',
  hitsFlying: true,
};

const heroBase: HeroType = {
  moveSpeed: 100,
  range: 30,
  damage: 0,
  attackIntervalTicks: 30,
  maxHp: 1000,
  blockCount: 2,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  healAmount: 0,
  healIntervalTicks: 0,
  healRange: 0,
  abilities: [],
  damageType: 'physical',
  hitsFlying: false,
};

/** A straight 600 px road along y = 0, with slots beside it. */
function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    width: 600,
    height: 400,
    paths: [
      createPath([
        { x: 0, y: 0 },
        { x: 600, y: 0 },
      ]),
    ],
    waves: [[{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }], [{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }]],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: {
      dummy: { ...enemyBase },
      big: { ...enemyBase },
      necro: {
        ...enemyBase,
        raise: { radius: RAISE_RADIUS, type: 'raised', cooldownTicks: RAISE_COOLDOWN, except: ['big'] },
      },
      raised: { ...enemyBase, maxHp: 50, bounty: 0, summoned: true },
      saboteur: {
        ...enemyBase,
        sabotage: { radius: SABOTAGE_RADIUS, disableTicks: DISABLE_TICKS, cooldownTicks: SABOTAGE_COOLDOWN },
      },
      bones: { ...enemyBase, revive: { hpFraction: 0.5, delayTicks: 60 } },
    },
    heroTypes: { knight: { ...heroBase } },
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0, 1000],
    levelBonus: 0,
    towerTypes: {
      bow: { levels: [{ ...towerBase }] },
      // Never fires at anything: only there to be sabotaged.
      post: { levels: [{ ...towerBase, damage: 0, range: 0 }] },
    },
    buildSlots: [
      // 0 and 1 stand 40 px off the road on either side of x = 300; 2 is 60 px off it at x = 340.
      { x: 300, y: 40 },
      { x: 300, y: -40 },
      { x: 340, y: 60 },
      // Far off the road.
      { x: 300, y: 380 },
    ],
    sellRefund: 0.6,
    ...overrides,
  };
}

function fighting(level: Level): GameState {
  const game = createGame(level, 1);
  game.phase = 'wave';
  // An enemy still to come keeps the wave going while a test watches.
  game.spawnQueue = [{ atTick: 1_000_000, enemy: 'dummy', path: 0 }];
  return game;
}

function place(game: GameState, level: Level, distance: number, type: string, extra: Partial<Enemy> = {}): Enemy {
  const maxHp = level.enemyTypes[type].maxHp;
  const enemy: Enemy = {
    id: game.nextEnemyId++,
    type,
    path: 0,
    distance,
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
  game.enemies.push(enemy);
  return enemy;
}

function run(game: GameState, level: Level, ticks: number, commands: Command[] = []): void {
  for (let i = 0; i < ticks; i++) step(game, level, i === 0 ? commands : []);
}

/** Kills an enemy as if a blow had just landed: it is counted on the next tick. */
function kill(enemy: Enemy): void {
  enemy.hp = 0;
}

const raisedOn = (game: GameState) => game.enemies.filter((enemy) => enemy.type === 'raised');
const build = (slot: number, tower: string): Command => ({ type: 'buildTower', slot, tower });

describe('a necromancer', () => {
  const level = makeLevel();

  it('raises a skeleton where an enemy dies near it, on the same road', () => {
    const game = fighting(level);
    place(game, level, 100, 'necro');
    const victim = place(game, level, 180, 'dummy');
    kill(victim);
    step(game, level);
    const raised = raisedOn(game);
    expect(raised).toHaveLength(1);
    expect(raised[0]).toMatchObject({ path: 0, distance: 180, hp: 50, maxHp: 50 });
  });

  it('still pays for the enemy that died', () => {
    const game = fighting(level);
    place(game, level, 100, 'necro');
    kill(place(game, level, 150, 'dummy'));
    const gold = game.gold;
    step(game, level);
    expect(game.gold).toBe(gold + 10);
  });

  it('reaches as far as its radius, edge included, and no further', () => {
    const atEdge = fighting(level);
    place(atEdge, level, 100, 'necro');
    kill(place(atEdge, level, 100 + RAISE_RADIUS, 'dummy'));
    step(atEdge, level);
    expect(raisedOn(atEdge)).toHaveLength(1);

    const beyond = fighting(level);
    place(beyond, level, 100, 'necro');
    kill(place(beyond, level, 100 + RAISE_RADIUS + 1, 'dummy'));
    step(beyond, level);
    expect(raisedOn(beyond)).toHaveLength(0);
  });

  it('raises at most one skeleton per cooldown, then again once it is over', () => {
    const game = fighting(level);
    place(game, level, 100, 'necro');
    const first = place(game, level, 120, 'dummy');
    const second = place(game, level, 130, 'dummy');
    const late = place(game, level, 140, 'dummy');
    kill(first);
    kill(second);
    step(game, level);
    expect(raisedOn(game)).toHaveLength(1);
    run(game, level, RAISE_COOLDOWN - 1);
    kill(late);
    step(game, level);
    expect(raisedOn(game)).toHaveLength(2);
  });

  it('cannot raise anything while stunned', () => {
    const game = fighting(level);
    place(game, level, 100, 'necro', { stunTicks: 60 });
    kill(place(game, level, 150, 'dummy'));
    step(game, level);
    expect(raisedOn(game)).toHaveLength(0);
  });

  it('raises nothing when it dies itself, or dies in the same blow', () => {
    const game = fighting(level);
    const necro = place(game, level, 100, 'necro');
    kill(necro);
    kill(place(game, level, 150, 'dummy'));
    step(game, level);
    expect(raisedOn(game)).toHaveLength(0);
  });

  it('never raises from the kinds it spares, from summoned enemies or from another necromancer', () => {
    for (const type of ['big', 'raised', 'necro']) {
      const game = fighting(level);
      place(game, level, 100, 'necro');
      kill(place(game, level, 150, type));
      step(game, level);
      expect(raisedOn(game), type).toHaveLength(0);
    }
  });

  it('waits for a death for good: one lying down to rise is not dead yet', () => {
    const game = fighting(level);
    place(game, level, 100, 'necro');
    kill(place(game, level, 150, 'bones'));
    step(game, level);
    expect(game.rising).toHaveLength(1);
    expect(raisedOn(game)).toHaveLength(0);
  });

  it('with two in reach, only the first on the road raises, and the other keeps its spell ready', () => {
    const game = fighting(level);
    const first = place(game, level, 100, 'necro');
    const second = place(game, level, 200, 'necro');
    kill(place(game, level, 150, 'dummy'));
    step(game, level);
    expect(raisedOn(game)).toHaveLength(1);
    expect(first.healCooldownTicks).toBe(RAISE_COOLDOWN);
    expect(second.healCooldownTicks).toBe(0);
  });
});

describe('a saboteur', () => {
  const level = makeLevel();

  it('puts the nearest tower in its reach out of action, and that tower does not fire', () => {
    const game = fighting(level);
    const target = place(game, level, 500, 'dummy');
    // 40 px from slot 0; slot 2 is just out of its reach, about 72 px away.
    place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(2, 'bow'), build(0, 'bow')]);
    const [farther, nearest] = game.towers;
    expect(nearest.slot).toBe(0);
    expect(nearest.disabledTicks).toBe(DISABLE_TICKS);
    expect(nearest.lastShot).toBeNull();
    expect(farther.disabledTicks ?? 0).toBe(0);
    expect(farther.lastShot).not.toBeNull();
    expect(target.hp).toBe(90);
  });

  it('leaves towers beyond its radius alone', () => {
    const game = fighting(level);
    place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(3, 'bow')]);
    expect(game.towers[0].disabledTicks ?? 0).toBe(0);
  });

  it('picks the tower on the lower slot between two just as near', () => {
    const game = fighting(level);
    place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(1, 'post'), build(0, 'post')]);
    const disabled = game.towers.filter((tower) => (tower.disabledTicks ?? 0) > 0).map((tower) => tower.slot);
    expect(disabled).toEqual([0]);
  });

  it('works for its duration, then the tower fires again', () => {
    const game = fighting(level);
    place(game, level, 500, 'dummy', { maxHp: 100000, hp: 100000 });
    const saboteur = place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(0, 'bow')]);
    // Out of the way, so it cannot sabotage again.
    saboteur.distance = 0;
    const tower = game.towers[0];
    run(game, level, DISABLE_TICKS - 1);
    expect(tower.lastShot).toBeNull();
    step(game, level);
    expect(tower.disabledTicks).toBe(0);
    expect(tower.lastShot).not.toBeNull();
  });

  it('waits its cooldown before sabotaging again, and skips a tower already out of action', () => {
    const game = fighting(level);
    place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(0, 'post'), build(1, 'post')]);
    const [zero, one] = game.towers;
    expect(zero.disabledTicks).toBe(DISABLE_TICKS);
    expect(one.disabledTicks ?? 0).toBe(0);
    run(game, level, SABOTAGE_COOLDOWN - 1);
    expect(one.disabledTicks ?? 0).toBe(0);
    // Slot 0 works again by now, so the nearest working tower is slot 0 once more.
    step(game, level);
    expect(zero.disabledTicks).toBe(DISABLE_TICKS);

    const crowd = fighting(level);
    place(crowd, level, 300, 'saboteur');
    place(crowd, level, 300, 'saboteur');
    run(crowd, level, 1, [build(0, 'post'), build(1, 'post')]);
    expect(crowd.towers.map((tower) => tower.disabledTicks)).toEqual([DISABLE_TICKS, DISABLE_TICKS]);
  });

  it('does nothing while stunned or held by a hero', () => {
    const stunned = fighting(level);
    place(stunned, level, 300, 'saboteur', { stunTicks: 30 });
    run(stunned, level, 1, [build(0, 'post')]);
    expect(stunned.towers[0].disabledTicks ?? 0).toBe(0);

    const heldLevel = makeLevel({ heroes: [{ type: 'knight', x: 300, y: 0 }] });
    const held = fighting(heldLevel);
    place(held, heldLevel, 300, 'saboteur');
    run(held, heldLevel, 1, [build(0, 'post')]);
    expect(held.enemies[0].blockedBy).not.toBeNull();
    expect(held.towers[0].disabledTicks ?? 0).toBe(0);
  });

  it('keeps its time counting down while stunned or held, so it sabotages as soon as it is free', () => {
    const game = fighting(level);
    const saboteur = place(game, level, 300, 'saboteur', { healCooldownTicks: 100, stunTicks: 150 });
    run(game, level, 1, [build(0, 'post')]);
    run(game, level, 99);
    expect(saboteur.healCooldownTicks).toBe(0);
    expect(game.towers[0].disabledTicks ?? 0).toBe(0);
    // Still stunned for a while: nothing until the stun wears off, then at once.
    run(game, level, 49);
    expect(game.towers[0].disabledTicks ?? 0).toBe(0);
    run(game, level, 2);
    expect(game.towers[0].disabledTicks).toBeGreaterThan(0);
  });

  it('leaves a tower out of action for its whole time even when killed straight after', () => {
    const game = fighting(level);
    const saboteur = place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(0, 'post')]);
    kill(saboteur);
    run(game, level, 10);
    expect(game.enemies).not.toContain(saboteur);
    expect(game.towers[0].disabledTicks).toBe(DISABLE_TICKS - 10);
    run(game, level, DISABLE_TICKS - 10);
    expect(isTowerWorking(game.towers[0])).toBe(true);
  });

  describe('against what the player does to the tower', () => {
    const rich = makeLevel({ towerTypes: sharedRules.towerTypes, towerBranches: true, startingGold: 100_000 });

    function sabotagedArchery(): GameState {
      const game = fighting(rich);
      const saboteur = place(game, rich, 300, 'saboteur');
      run(game, rich, 1, [build(0, 'archery')]);
      // Out of reach of every slot, so it cannot sabotage again.
      saboteur.distance = 0;
      expect(isTowerWorking(game.towers[0])).toBe(false);
      return game;
    }

    it('stays out of action when upgraded or specialized: it is the same tower', () => {
      const game = sabotagedArchery();
      const tower = game.towers[0];
      run(game, rich, 1, [{ type: 'upgradeTower', slot: 0 }]);
      run(game, rich, 1, [{ type: 'upgradeTower', slot: 0 }]);
      run(game, rich, 1, [{ type: 'specializeTower', slot: 0, branch: 'lluvia' }]);
      expect(game.towers).toEqual([tower]);
      expect(tower.branch).toBe('lluvia');
      expect(tower.disabledTicks).toBe(DISABLE_TICKS - 3);
    });

    // The counterplay, at the price of what selling loses: a new tower works at once.
    it('gives a working tower when sold and built again', () => {
      const game = sabotagedArchery();
      run(game, rich, 1, [{ type: 'sellTower', slot: 0 }]);
      run(game, rich, 1, [build(0, 'archery')]);
      expect(game.towers).toHaveLength(1);
      expect(isTowerWorking(game.towers[0])).toBe(true);
    });
  });

  it('leaves every tower working once the wave is over, so a game saved between waves needs nothing of it', () => {
    const game = fighting(level);
    game.spawnQueue = [];
    const saboteur = place(game, level, 300, 'saboteur');
    run(game, level, 1, [build(0, 'post')]);
    expect(game.towers[0].disabledTicks).toBe(DISABLE_TICKS);
    kill(saboteur);
    step(game, level);
    expect(game.phase).toBe('preparing');
    expect(game.towers[0].disabledTicks ?? 0).toBe(0);
  });

  it('counts in the fingerprint shared games compare', () => {
    const game = fighting(level);
    run(game, level, 1, [build(0, 'post')]);
    const before = hashState(game);
    game.towers[0].disabledTicks = 30;
    expect(hashState(game)).not.toBe(before);
  });

  it('takes a tower from a state before saboteurs for a working one', () => {
    const game = fighting(level);
    place(game, level, 500, 'dummy');
    run(game, level, 1, [build(0, 'bow')]);
    const old = withStateDefaults(structuredClone(game));
    delete old.towers[0].disabledTicks;
    expect(isTowerWorking(old.towers[0])).toBe(true);
    old.towers[0].cooldownTicks = 0;
    step(old, level);
    expect(old.towers[0].lastShot?.tick).toBe(old.tick);
  });
});

describe('the necromancer and the saboteur on the real rules', () => {
  const { enemyTypes } = sharedRules;

  it('give the necromancer its raise: about 100 px, a cooldown, never from bosses', () => {
    const raise = enemyTypes.necromancer.raise!;
    expect(raise.radius).toBeGreaterThanOrEqual(90);
    expect(raise.radius).toBeLessThanOrEqual(110);
    expect(raise.cooldownTicks).toBeGreaterThan(0);
    expect(enemyTypes.boss.bossLike).toBe(true);
    expect(enemyTypes.necromancer.flying).toBe(false);
    // Slow and fragile next to the crowd it follows.
    expect(enemyTypes.necromancer.speed).toBeLessThan(enemyTypes.soldier.speed);
    expect(enemyTypes.necromancer.maxHp).toBeLessThan(enemyTypes.armored.maxHp);
  });

  it('raise skeletons that pay nothing, never get up again and raise nothing themselves', () => {
    const raised = enemyTypes[enemyTypes.necromancer.raise!.type];
    expect(raised.summoned).toBe(true);
    expect(raised.bounty).toBe(0);
    expect(raised.revive).toBeUndefined();
    expect(raised.raise).toBeUndefined();
  });

  it('give the saboteur its sabotage: a few seconds out of action, a longer cooldown, a short reach', () => {
    const sabotage = enemyTypes.saboteur.sabotage!;
    expect(sabotage.radius).toBeGreaterThanOrEqual(50);
    expect(sabotage.radius).toBeLessThanOrEqual(80);
    expect(sabotage.disableTicks).toBe(3 * 60);
    expect(sabotage.cooldownTicks).toBe(8 * 60);
    // Fast and fragile.
    expect(enemyTypes.saboteur.speed).toBeGreaterThan(enemyTypes.soldier.speed);
    expect(enemyTypes.saboteur.maxHp).toBeLessThan(enemyTypes.soldier.maxHp);
    expect(enemyTypes.saboteur.flying).toBe(false);
  });

  it('stay out of the first six maps, in their campaigns', () => {
    for (const map of MAPS.filter((candidate) => candidate.id !== 'fallen_citadel' && candidate.id !== 'abyss_heart')) {
      const sent = new Set(map.level.waves.flatMap((wave) => wave.map((group) => group.enemy)));
      for (const enemy of ['necromancer', 'saboteur', 'raised_skeleton']) expect(sent.has(enemy), `${map.id} ${enemy}`).toBe(false);
    }
    expect(findMap('meadow').id).toBe('meadow');
  });
});
