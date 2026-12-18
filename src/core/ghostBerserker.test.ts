import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { escapedEnemies } from '../entities/remains';
import { createPath } from './path';
import {
  createGame,
  distanceToExit,
  enemyPace,
  isRevealed,
  step,
  TICKS_PER_SECOND,
  topSpeed,
  type Command,
  type Enemy,
  type EnemyType,
  type GameState,
  type HeroType,
  type Level,
  type TowerLevel,
} from './simulation';
import { hashState } from './stateHash';

// The enemies of Paso Helado: a ghost that towers cannot see unless an arcane
// tower or the mage is near it, and a berserker that runs faster the more it is hurt.

const REVEAL = 100;
const BOOST = 1;

const enemyBase: EnemyType = {
  maxHp: 1000,
  // Standing still unless a test lets it walk: positions stay where they were put.
  speed: 0,
  bounty: 0,
  livesCost: 1,
  damage: 10,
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
  range: 1000,
  damage: 10,
  attackIntervalTicks: 30,
  maxHp: 100,
  blockCount: 0,
  splashRadius: 0,
  slowFactor: 1,
  slowTicks: 0,
  healAmount: 0,
  healIntervalTicks: 0,
  healRange: 0,
  abilities: [],
  damageType: 'magic',
  hitsFlying: true,
};

// Slots: 0 sits beside the middle of the road, 1 beside its start, and 2 far off it.
const SLOT_MIDDLE = 0;
const SLOT_START = 1;

/** A straight 600 px road along y = 0. */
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
    waves: [[{ enemy: 'dummy', count: 1, intervalTicks: 0, delayTicks: 0 }]],
    startingGold: 1000,
    startingLives: 20,
    speedJitter: 0,
    waveHpGrowth: 0,
    endless: null,
    scorePerWave: 0,
    enemyTypes: {
      dummy: { ...enemyBase },
      ghost: { ...enemyBase, hidden: { revealRadius: REVEAL } },
      berserker: { ...enemyBase, speed: 60, enrage: { maxBoost: BOOST } },
      healer: { ...enemyBase, healAura: { radius: 50, amount: 1000, intervalTicks: 60 } },
    },
    heroTypes: {
      seer: { ...heroBase, reveals: true },
      fighter: { ...heroBase },
      knight: { ...heroBase, range: 30, damage: 0, blockCount: 2, damageType: 'physical', hitsFlying: false },
    },
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0, 1000],
    levelBonus: 0,
    towerTypes: {
      bow: { levels: [{ ...towerBase }] },
      // Reveals but cannot reach anything itself: only the others shoot.
      lantern: { levels: [{ ...towerBase, damage: 0, range: 1 }], reveals: true },
      bomb: { levels: [{ ...towerBase, splashRadius: 60 }] },
      chain: { levels: [{ ...towerBase, chainJumps: 2, chainRange: 200 }] },
      frost: { levels: [{ ...towerBase, damage: 0, slowFactor: 0.5, slowTicks: 600 }] },
    },
    buildSlots: [
      { x: 300, y: 40 },
      { x: 50, y: 60 },
      { x: 300, y: 380 },
    ],
    sellRefund: 0.6,
    ...overrides,
  };
}

function fighting(level: Level): GameState {
  const game = createGame(level, 1);
  game.phase = 'wave';
  return game;
}

/** Puts an enemy on the road, `distance` px from the start, as if it had walked there. */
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

const build = (slot: number, tower: string): Command => ({ type: 'buildTower', slot, tower });

describe('a ghost', () => {
  const level = makeLevel();

  it('cannot be picked by a tower while nothing reveals it', () => {
    const game = fighting(level);
    const ghost = place(game, level, 300, 'ghost');
    run(game, level, 40, [build(SLOT_MIDDLE, 'bow')]);
    expect(ghost.hp).toBe(1000);
    expect(game.towers[0].lastShot).toBeNull();
    expect(isRevealed(game, level, ghost)).toBe(false);
  });

  it('is skipped for an enemy behind it, even though it is closer to the exit', () => {
    const game = fighting(level);
    const ghost = place(game, level, 400, 'ghost');
    const dummy = place(game, level, 200, 'dummy');
    step(game, level, [build(SLOT_MIDDLE, 'bow')]);
    expect(ghost.hp).toBe(1000);
    expect(dummy.hp).toBe(990);
  });

  it('is shot by every tower once an arcane-like tower stands within its reveal radius', () => {
    const game = fighting(level);
    // About 67 px from the slot at the start.
    const ghost = place(game, level, 50 + 30, 'ghost');
    step(game, level, [build(SLOT_START, 'lantern'), build(SLOT_MIDDLE, 'bow')]);
    expect(isRevealed(game, level, ghost)).toBe(true);
    expect(ghost.hp).toBe(990);
  });

  it('stays hidden from towers while the revealing tower is too far', () => {
    const game = fighting(level);
    const ghost = place(game, level, 300, 'ghost');
    step(game, level, [build(SLOT_START, 'lantern'), build(SLOT_MIDDLE, 'bow')]);
    expect(isRevealed(game, level, ghost)).toBe(false);
    expect(ghost.hp).toBe(1000);
  });

  it('counts the radius from the revealing tower, edge included', () => {
    const game = fighting(level);
    // (130, 0) is exactly REVEAL px from the slot at (50, 60): 80 across, 60 down.
    const edge = 130;
    const ghost = place(game, level, edge, 'ghost');
    const beyond = place(game, level, edge + 1, 'ghost');
    step(game, level, [build(SLOT_START, 'lantern')]);
    expect(isRevealed(game, level, ghost)).toBe(true);
    expect(isRevealed(game, level, beyond)).toBe(false);
  });

  it('is revealed by a living mage near it, and the towers shoot it', () => {
    const withSeer = makeLevel({ heroes: [{ type: 'seer', x: 300, y: 380 }] });
    const game = fighting(withSeer);
    const ghost = place(game, withSeer, 300, 'ghost');
    // The seer stands far away: nothing reveals the ghost yet.
    step(game, withSeer, [build(SLOT_MIDDLE, 'bow')]);
    expect(isRevealed(game, withSeer, ghost)).toBe(false);
    const hpWhileHidden = ghost.hp;
    // The seer's own shots hurt it: heroes always see it.
    expect(hpWhileHidden).toBe(990);

    game.heroes[0].x = game.heroes[0].targetX = 300;
    game.heroes[0].y = game.heroes[0].targetY = 60;
    game.heroes[0].cooldownTicks = 1000;
    game.towers[0].cooldownTicks = 0;
    step(game, withSeer);
    expect(isRevealed(game, withSeer, ghost)).toBe(true);
    expect(ghost.hp).toBe(hpWhileHidden - 10);
  });

  it('is not revealed by a fallen mage waiting to return', () => {
    const withSeer = makeLevel({ heroes: [{ type: 'seer', x: 300, y: 60 }] });
    const game = fighting(withSeer);
    const ghost = place(game, withSeer, 300, 'ghost');
    game.heroes[0].respawnTicks = 500;
    step(game, withSeer, [build(SLOT_MIDDLE, 'bow')]);
    expect(isRevealed(game, withSeer, ghost)).toBe(false);
    expect(ghost.hp).toBe(1000);
  });

  it('is fought by heroes that reveal nothing: only towers are blind to it', () => {
    const withFighter = makeLevel({ heroes: [{ type: 'fighter', x: 300, y: 380 }] });
    const game = fighting(withFighter);
    const ghost = place(game, withFighter, 300, 'ghost');
    step(game, withFighter);
    expect(isRevealed(game, withFighter, ghost)).toBe(false);
    expect(ghost.hp).toBe(990);
  });

  it('can be blocked by a hero, like any walking enemy', () => {
    const withKnight = makeLevel({ heroes: [{ type: 'knight', x: 300, y: 0 }] });
    const game = fighting(withKnight);
    const ghost = place(game, withKnight, 300, 'ghost');
    step(game, withKnight);
    expect(ghost.blockedBy).toBe(1);
  });

  it('still takes splash from a shot at an enemy beside it', () => {
    const game = fighting(level);
    const ghost = place(game, level, 300, 'ghost');
    const dummy = place(game, level, 260, 'dummy');
    step(game, level, [build(SLOT_MIDDLE, 'bomb')]);
    expect(dummy.hp).toBe(990);
    expect(ghost.hp).toBe(990);
  });

  it('is never jumped to by a chain while hidden', () => {
    const game = fighting(level);
    const ghost = place(game, level, 320, 'ghost');
    const first = place(game, level, 300, 'dummy');
    const second = place(game, level, 200, 'dummy');
    step(game, level, [build(SLOT_MIDDLE, 'chain')]);
    expect([first.hp, second.hp, ghost.hp]).toEqual([990, 990, 1000]);
  });

  it('only hides from towers: an enemy without the trait is always revealed', () => {
    const game = fighting(level);
    const dummy = place(game, level, 300, 'dummy');
    expect(isRevealed(game, level, dummy)).toBe(true);
  });
});

describe('a berserker', () => {
  const level = makeLevel();

  it('walks at its own speed while unhurt', () => {
    const game = fighting(level);
    const berserker = place(game, level, 100, 'berserker');
    expect(enemyPace(level, berserker)).toBe(1);
    run(game, level, 60);
    expect(berserker.distance).toBeCloseTo(160, 6);
  });

  it('speeds up as it loses health, up to twice as fast near death', () => {
    const game = fighting(level);
    const half = place(game, level, 100, 'berserker', { hp: 500 });
    const nearDeath = place(game, level, 100, 'berserker', { hp: 100 });
    expect(enemyPace(level, half)).toBeCloseTo(1.5, 10);
    expect(enemyPace(level, nearDeath)).toBeCloseTo(1.9, 10);
    step(game, level);
    expect(half.distance).toBeCloseTo(100 + 1.5, 10);
    expect(nearDeath.distance).toBeCloseTo(100 + 1.9, 10);
  });

  it('applies a slow to its boosted speed', () => {
    const game = fighting(level);
    const berserker = place(game, level, 100, 'berserker', { hp: 500, slowTicks: 100, slowFactor: 0.5 });
    step(game, level);
    expect(berserker.distance).toBeCloseTo(100 + 1.5 * 0.5, 10);
  });

  it('stands still while stunned or held, however hurt it is', () => {
    const withKnight = makeLevel({ heroes: [{ type: 'knight', x: 400, y: 0 }] });
    const game = fighting(withKnight);
    const stunned = place(game, withKnight, 100, 'berserker', { hp: 100, stunTicks: 30 });
    const held = place(game, withKnight, 400, 'berserker', { hp: 100 });
    run(game, withKnight, 10);
    expect(stunned.distance).toBe(100);
    expect(held.blockedBy).toBe(1);
    expect(held.distance).toBe(400);
  });

  it('calms down when it is healed back to full health', () => {
    const game = fighting(level);
    place(game, level, 100, 'healer');
    const berserker = place(game, level, 100, 'berserker', { hp: 200 });
    step(game, level);
    expect(berserker.hp).toBe(1000);
    expect(enemyPace(level, berserker)).toBe(1);
  });

  it('leaves the pace of enemies without the trait alone', () => {
    const game = fighting(level);
    const dummy = place(game, level, 100, 'dummy', { hp: 10 });
    expect(enemyPace(level, dummy)).toBe(1);
    expect(topSpeed(level, dummy)).toBe(dummy.speed);
  });

  it('has a top speed it never walks past, however hurt it is', () => {
    const game = fighting(level);
    const unhurt = place(game, level, 100, 'berserker');
    expect(topSpeed(level, unhurt)).toBe(unhurt.speed * (1 + BOOST));
    const nearDeath = place(game, level, 100, 'berserker', { hp: 1 });
    step(game, level);
    expect(nearDeath.distance - 100).toBeLessThanOrEqual(topSpeed(level, nearDeath) / TICKS_PER_SECOND);
  });

  it('walking out near death is told apart from a kill, so it leaves no body', () => {
    const game = fighting(level);
    // 1 px a tick unhurt, almost 2 near death: 3 px from the exit, out in two ticks.
    const berserker = place(game, level, 597, 'berserker', { hp: 10 });
    const seen = { id: berserker.id, distanceLeft: distanceToExit(level, berserker), livesCost: 1, speed: topSpeed(level, berserker) };
    const lives = game.lives;
    run(game, level, 2);
    expect(game.enemies).not.toContain(berserker);
    const losses = { livesLost: lives - game.lives, ticks: 2, outOfLives: false };
    expect(escapedEnemies([seen], losses)).toEqual(new Set([berserker.id]));
  });
});

describe('the ghost and the berserker on the real rules', () => {
  const rules = MAPS[0].level;

  it('are tuned as designed: a fairly fast ghost of moderate health, a tough berserker that hits hard', () => {
    const { ghost, berserker, soldier, runner, ogre } = rules.enemyTypes;
    expect(ghost.hidden?.revealRadius).toBeGreaterThanOrEqual(90);
    expect(ghost.hidden?.revealRadius).toBeLessThanOrEqual(160);
    expect(ghost.speed).toBeGreaterThan(soldier.speed);
    expect(ghost.speed).toBeLessThan(runner.speed);
    expect(ghost.flying).toBe(false);
    expect(berserker.enrage?.maxBoost).toBeGreaterThanOrEqual(0.8);
    expect(berserker.enrage?.maxBoost).toBeLessThanOrEqual(1.2);
    expect(berserker.maxHp).toBeGreaterThan(soldier.maxHp * 2);
    expect(berserker.maxHp).toBeLessThan(ogre.maxHp);
    expect(berserker.damage).toBeGreaterThan(soldier.damage * 3);
  });

  it('let the arcane tower and the mage reveal ghosts, and nothing else', () => {
    const revealing = Object.entries(rules.towerTypes).flatMap(([id, type]) => (type.reveals ? [id] : []));
    expect(revealing).toEqual(['arcane']);
    const seers = Object.entries(rules.heroTypes).flatMap(([id, type]) => (type.reveals ? [id] : []));
    expect(seers).toEqual(['mage']);
  });

  /** A wave of both on the first map, with towers built and the same orders: what it saw on the way. */
  function play(seed: number) {
    const level: Level = {
      ...rules,
      waves: [
        [
          { enemy: 'ghost', count: 8, intervalTicks: 50, delayTicks: 0 },
          { enemy: 'berserker', count: 4, intervalTicks: 120, delayTicks: 60 },
          { enemy: 'soldier', count: 6, intervalTicks: 40, delayTicks: 30 },
        ],
      ],
      startingGold: 3000,
    };
    const game = createGame(level, seed);
    const seen = { hiddenGhost: false, revealedGhost: false, enraged: false };
    const towers: Command[] = [0, 1, 2, 3, 4, 5].map((slot) => build(slot, slot % 3 === 0 ? 'arcane' : 'archery'));
    step(game, level, [{ type: 'startWave' }, ...towers]);
    for (let tick = 0; tick < 60 * 150 && game.phase === 'wave'; tick++) {
      step(game, level);
      for (const enemy of game.enemies) {
        if (enemy.type === 'ghost') {
          if (isRevealed(game, level, enemy)) seen.revealedGhost = true;
          else seen.hiddenGhost = true;
        }
        if (enemy.type === 'berserker' && enemyPace(level, enemy) > 1.2) seen.enraged = true;
      }
    }
    return { game, seen };
  }

  it('play the same on every machine given the same seed and orders', () => {
    const a = play(6);
    const b = play(6);
    expect(a.seen).toEqual({ hiddenGhost: true, revealedGhost: true, enraged: true });
    expect(hashState(a.game)).toBe(hashState(b.game));
    expect(a.game).toEqual(b.game);
  });
});
