import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import { dealDamage } from './combat';
import { createPath } from './path';
import { createGame, step, type Enemy, type EnemyType, type GameState, type Level } from './simulation';
import { hashState } from './stateHash';

// The enemies of the Corazón del Abismo: a shield bearer that wraps the enemies
// around it in shields that soak up damage, and a brood mother that lays
// spiderlings behind her as she walks.

const SHIELD_RADIUS = 90;
const SHIELD_AMOUNT = 60;
const SHIELD_INTERVAL = 240;
const SHIELD_DURATION = 360;
const BROOD_INTERVAL = 180;
const BROOD_MAX = 3;
const BROOD_BEHIND = 18;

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

/** A straight 800 px road along y = 0. */
function makeLevel(overrides: Partial<Level> = {}): Level {
  return {
    width: 800,
    height: 400,
    paths: [
      createPath([
        { x: 0, y: 0 },
        { x: 800, y: 0 },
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
      plated: { ...enemyBase, armor: 0.5, magicResist: 0.25 },
      bearer: {
        ...enemyBase,
        maxHp: 400,
        shield: { radius: SHIELD_RADIUS, amount: SHIELD_AMOUNT, intervalTicks: SHIELD_INTERVAL, durationTicks: SHIELD_DURATION },
      },
      mother: {
        ...enemyBase,
        maxHp: 300,
        brood: { type: 'spider', intervalTicks: BROOD_INTERVAL, max: BROOD_MAX, behind: BROOD_BEHIND },
        splitInto: { type: 'spider', count: 2, spacing: 12 },
      },
      walkingMother: {
        ...enemyBase,
        maxHp: 300,
        speed: 60,
        brood: { type: 'spider', intervalTicks: BROOD_INTERVAL, max: BROOD_MAX, behind: BROOD_BEHIND },
      },
      spider: { ...enemyBase, maxHp: 20, bounty: 1, summoned: true },
      necro: { ...enemyBase, raise: { radius: 200, type: 'raised', cooldownTicks: 60, except: [] } },
      raised: { ...enemyBase, maxHp: 50, bounty: 0, summoned: true },
      bones: { ...enemyBase, revive: { hpFraction: 0.5, delayTicks: 60 } },
      walker: { ...enemyBase, speed: 60 },
      lord: { ...enemyBase, bossLike: true },
    },
    heroTypes: {
      knight: {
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
      },
    },
    heroRespawnTicks: 600,
    heroes: [],
    xpRange: 1000,
    xpThresholds: [0, 1000],
    levelBonus: 0,
    towerTypes: {},
    buildSlots: [],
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

function run(game: GameState, level: Level, ticks: number): void {
  for (let i = 0; i < ticks; i++) step(game, level);
}

const shieldOf = (enemy: Enemy) => enemy.shield ?? 0;
const spidersOf = (game: GameState) => game.enemies.filter((enemy) => enemy.type === 'spider');

describe('a shield bearer', () => {
  const level = makeLevel();

  it('shields every other enemy within its radius, edge included, and nobody further', () => {
    const game = fighting(level);
    const bearer = place(game, level, 300, 'bearer');
    const near = place(game, level, 300 - 40, 'dummy');
    const atEdge = place(game, level, 300 + SHIELD_RADIUS, 'dummy');
    const far = place(game, level, 300 + SHIELD_RADIUS + 1, 'dummy');
    step(game, level);
    expect(shieldOf(near)).toBe(SHIELD_AMOUNT);
    expect(shieldOf(atEdge)).toBe(SHIELD_AMOUNT);
    expect(shieldOf(far)).toBe(0);
    // Never itself.
    expect(shieldOf(bearer)).toBe(0);
    expect(near.hp).toBe(near.maxHp);
  });

  it('then waits its interval before shielding again', () => {
    const game = fighting(level);
    const bearer = place(game, level, 300, 'bearer');
    place(game, level, 320, 'dummy');
    step(game, level);
    expect(bearer.healCooldownTicks).toBe(SHIELD_INTERVAL);
    const late = place(game, level, 280, 'dummy');
    run(game, level, SHIELD_INTERVAL - 1);
    expect(shieldOf(late)).toBe(0);
    step(game, level);
    expect(shieldOf(late)).toBe(SHIELD_AMOUNT);
  });

  it('never stacks a shield on one that still has some left, nor refreshes it', () => {
    const game = fighting(level);
    place(game, level, 300, 'bearer');
    place(game, level, 340, 'bearer');
    const between = place(game, level, 320, 'dummy');
    step(game, level);
    expect(shieldOf(between)).toBe(SHIELD_AMOUNT);
    dealDamage(level, between, 25, 'physical');
    run(game, level, SHIELD_INTERVAL);
    expect(shieldOf(between)).toBe(SHIELD_AMOUNT - 25);
  });

  it('shields the other bearers around it, but not the dead', () => {
    const game = fighting(level);
    const one = place(game, level, 300, 'bearer');
    const two = place(game, level, 350, 'bearer');
    const dead = place(game, level, 320, 'dummy');
    dead.hp = 0;
    step(game, level);
    expect(shieldOf(one)).toBe(SHIELD_AMOUNT);
    expect(shieldOf(two)).toBe(SHIELD_AMOUNT);
    expect(game.enemies).not.toContain(dead);
    expect(shieldOf(dead)).toBe(0);
  });

  it('shields nobody while stunned, and does it as soon as the stun is over', () => {
    const game = fighting(level);
    place(game, level, 300, 'bearer', { stunTicks: 30 });
    const near = place(game, level, 330, 'dummy');
    run(game, level, 29);
    expect(shieldOf(near)).toBe(0);
    run(game, level, 2);
    expect(shieldOf(near)).toBe(SHIELD_AMOUNT);
  });

  it('keeps its shields ready while nobody is near', () => {
    const game = fighting(level);
    const bearer = place(game, level, 300, 'bearer');
    run(game, level, 10);
    expect(bearer.healCooldownTicks).toBe(0);
    const comer = place(game, level, 310, 'dummy');
    step(game, level);
    expect(shieldOf(comer)).toBe(SHIELD_AMOUNT);
  });

  it('gives shields that fade after their time even when nothing breaks them', () => {
    const game = fighting(level);
    const bearer = place(game, level, 300, 'bearer');
    const near = place(game, level, 330, 'dummy');
    step(game, level);
    // The bearer walks off: it no longer renews anything.
    bearer.distance = 700;
    run(game, level, SHIELD_DURATION - 1);
    expect(shieldOf(near)).toBe(SHIELD_AMOUNT);
    step(game, level);
    expect(shieldOf(near)).toBe(0);
    expect(near.shieldTicks ?? 0).toBe(0);
  });

  it('grows its shields with the wave, like health', () => {
    const growing = makeLevel({ waveHpGrowth: 0.1 });
    const game = fighting(growing);
    game.waveIndex = 3;
    place(game, growing, 300, 'bearer');
    const near = place(game, growing, 330, 'dummy');
    step(game, growing);
    expect(shieldOf(near)).toBe(Math.round(SHIELD_AMOUNT * 1.3));
  });
});

describe('a shield', () => {
  const level = makeLevel();

  function shielded(type: string, shield = SHIELD_AMOUNT): Enemy {
    const game = fighting(level);
    return place(game, level, 100, type, { shield, shieldTicks: SHIELD_DURATION });
  }

  it('soaks up physical damage after armor, before any health is lost', () => {
    const plated = shielded('plated');
    // Armor 0.5: 100 becomes 50, all of it into the shield.
    dealDamage(level, plated, 100, 'physical');
    expect(plated.hp).toBe(100);
    expect(plated.shield).toBe(10);
    // The next 50 break the last 10 and the rest comes off its health.
    dealDamage(level, plated, 100, 'physical');
    expect(plated.hp).toBe(60);
    expect(shieldOf(plated)).toBe(0);
    expect(plated.shieldTicks ?? 0).toBe(0);
  });

  it('soaks up magic damage after magic resistance, the same way', () => {
    const plated = shielded('plated');
    // Resist 0.25: 40 becomes 30.
    dealDamage(level, plated, 40, 'magic');
    expect(plated.shield).toBe(30);
    expect(plated.hp).toBe(100);
    dealDamage(level, plated, 80, 'magic');
    expect(plated.hp).toBe(70);
    expect(shieldOf(plated)).toBe(0);
  });

  it('lets armor piercing count before the shield too', () => {
    const plated = shielded('plated');
    // Half the armor ignored: 0.25 left, so 80 becomes 60, the whole shield.
    dealDamage(level, plated, 80, 'physical', 0.5);
    expect(shieldOf(plated)).toBe(0);
    expect(plated.hp).toBe(100);
  });

  it('is one more thing two shared games must agree on', () => {
    const game = fighting(level);
    const enemy = place(game, level, 100, 'dummy');
    const bare = hashState(game);
    enemy.shield = 0;
    enemy.shieldTicks = 0;
    // An empty shield is no shield: the hash of a game without them.
    expect(hashState(game)).toBe(bare);
    enemy.shield = 30;
    enemy.shieldTicks = 100;
    const one = hashState(game);
    expect(one).not.toBe(bare);
    enemy.shieldTicks = 99;
    expect(hashState(game)).not.toBe(one);
  });
});

describe('a brood mother', () => {
  const level = makeLevel();

  it('lays a spiderling just behind her on her road, then one every interval', () => {
    const game = fighting(level);
    const mother = place(game, level, 300, 'walkingMother');
    step(game, level);
    // She walked one px this tick, and laid it behind where she now stands.
    expect(spidersOf(game)).toHaveLength(1);
    expect(spidersOf(game)[0]).toMatchObject({ path: 0, distance: mother.distance - BROOD_BEHIND, mother: mother.id });
    expect(spidersOf(game)[0].hp).toBe(20);
    run(game, level, BROOD_INTERVAL - 1);
    expect(spidersOf(game)).toHaveLength(1);
    step(game, level);
    expect(spidersOf(game)).toHaveLength(2);
  });

  it('waits a whole interval before her first one when a wave sends her', () => {
    const waveLevel = makeLevel({ waves: [[{ enemy: 'walkingMother', count: 1, intervalTicks: 0, delayTicks: 0 }]] });
    const game = createGame(waveLevel, 1);
    step(game, waveLevel, [{ type: 'startWave' }]);
    step(game, waveLevel);
    expect(game.enemies.map((enemy) => enemy.type)).toEqual(['walkingMother']);
    run(game, waveLevel, BROOD_INTERVAL);
    expect(spidersOf(game)).toHaveLength(1);
  });

  it('never lays off the start of the road', () => {
    const game = fighting(level);
    place(game, level, 5, 'mother');
    step(game, level);
    expect(spidersOf(game)[0].distance).toBe(0);
  });

  it('keeps at most her cap of living spiderlings, and lays again once one dies', () => {
    const game = fighting(level);
    place(game, level, 400, 'mother');
    run(game, level, BROOD_INTERVAL * (BROOD_MAX + 3));
    expect(spidersOf(game)).toHaveLength(BROOD_MAX);
    spidersOf(game)[0].hp = 0;
    run(game, level, 2);
    expect(spidersOf(game)).toHaveLength(BROOD_MAX);
  });

  it('counts only her own: each mother has a cap of her own', () => {
    const game = fighting(level);
    const one = place(game, level, 300, 'mother');
    const two = place(game, level, 500, 'mother');
    run(game, level, BROOD_INTERVAL * (BROOD_MAX + 2));
    expect(spidersOf(game).filter((spider) => spider.mother === one.id)).toHaveLength(BROOD_MAX);
    expect(spidersOf(game).filter((spider) => spider.mother === two.id)).toHaveLength(BROOD_MAX);
  });

  it('lays nothing while stunned, and lays as soon as the stun is over', () => {
    const game = fighting(level);
    place(game, level, 300, 'mother', { stunTicks: 20 });
    run(game, level, 20);
    expect(spidersOf(game)).toHaveLength(0);
    step(game, level);
    expect(spidersOf(game)).toHaveLength(1);
  });

  it('lays nothing while held by a hero, and lays as soon as she is free', () => {
    const held = makeLevel({ heroes: [{ type: 'knight', x: 300, y: 0 }] });
    const game = fighting(held);
    const mother = place(game, held, 300, 'mother');
    run(game, held, 30);
    expect(mother.blockedBy).not.toBeNull();
    expect(spidersOf(game)).toHaveLength(0);
    game.heroes[0].hp = 0;
    game.heroes[0].respawnTicks = 1000;
    run(game, held, 3);
    expect(mother.blockedBy).toBeNull();
    expect(spidersOf(game)).toHaveLength(1);
  });

  it('bursts into two spiderlings when she dies, which nobody owns, and her brood keeps her id', () => {
    const game = fighting(level);
    const mother = place(game, level, 400, 'mother');
    step(game, level);
    const laid = spidersOf(game)[0];
    mother.hp = 0;
    step(game, level);
    const spiders = spidersOf(game);
    expect(spiders).toHaveLength(3);
    expect(laid.mother).toBe(mother.id);
    const burst = spiders.filter((spider) => spider !== laid);
    expect(burst.map((spider) => spider.distance)).toEqual([394, 406]);
    for (const spider of burst) expect(spider.mother).toBeUndefined();
    // Nothing more is ever laid.
    run(game, level, BROOD_INTERVAL * 3);
    expect(spidersOf(game)).toHaveLength(3);
  });

  it("leaves a dead mother's brood out of another mother's cap", () => {
    const game = fighting(level);
    const first = place(game, level, 300, 'mother');
    run(game, level, BROOD_INTERVAL * BROOD_MAX);
    expect(spidersOf(game)).toHaveLength(BROOD_MAX);
    first.hp = 0;
    step(game, level);
    const second = place(game, level, 600, 'mother');
    step(game, level);
    expect(spidersOf(game).filter((spider) => spider.mother === second.id)).toHaveLength(1);
  });

  it('leaves boss-like enemies to die for good: a necromancer never raises one, with nothing in its list', () => {
    const game = fighting(level);
    place(game, level, 300, 'necro');
    const lord = place(game, level, 320, 'lord');
    lord.hp = 0;
    step(game, level);
    expect(game.enemies.filter((enemy) => enemy.type === 'raised')).toHaveLength(0);
  });

  it('lays spiderlings that are summoned: a necromancer raises nothing from them', () => {
    const game = fighting(level);
    place(game, level, 300, 'necro');
    const mother = place(game, level, 320, 'mother');
    step(game, level);
    const [spider] = spidersOf(game);
    spider.hp = 0;
    step(game, level);
    expect(game.enemies.filter((enemy) => enemy.type === 'raised')).toHaveLength(0);
    // Her own death is an enemy dying for good: that one is raised.
    mother.hp = 0;
    step(game, level);
    expect(game.enemies.filter((enemy) => enemy.type === 'raised')).toHaveLength(1);
  });

  it('pays the small bounty of each spiderling killed', () => {
    const game = fighting(level);
    place(game, level, 300, 'mother');
    step(game, level);
    const gold = game.gold;
    spidersOf(game)[0].hp = 0;
    step(game, level);
    expect(game.gold).toBe(gold + 1);
  });

  it('grows her spiderlings with the wave, like every enemy', () => {
    const growing = makeLevel({ waveHpGrowth: 0.1 });
    const game = fighting(growing);
    game.waveIndex = 5;
    place(game, growing, 300, 'mother');
    step(game, growing);
    expect(spidersOf(game)[0].maxHp).toBe(30);
  });

  it('marks who laid each spiderling in the fingerprint, and nothing for enemies nobody laid', () => {
    const game = fighting(level);
    const enemy = place(game, level, 100, 'spider');
    const bare = hashState(game);
    enemy.mother = 7;
    const owned = hashState(game);
    expect(owned).not.toBe(bare);
    enemy.mother = 8;
    expect(hashState(game)).not.toBe(owned);
    delete enemy.mother;
    expect(hashState(game)).toBe(bare);
  });
});

describe('the shield bearer, the brood mother and the Lord of the Portal on the real rules', () => {
  const { enemyTypes } = sharedRules;

  it('give the shield bearer shields of about 90 px every four seconds, on a slow and tough walker', () => {
    const bearer = enemyTypes.shield_bearer;
    const shield = bearer.shield!;
    expect(shield.radius).toBeGreaterThanOrEqual(80);
    expect(shield.radius).toBeLessThanOrEqual(100);
    expect(shield.intervalTicks).toBe(4 * 60);
    expect(shield.amount).toBeGreaterThan(0);
    expect(shield.durationTicks).toBeGreaterThan(shield.intervalTicks);
    expect(bearer.flying).toBe(false);
    expect(bearer.speed).toBeLessThan(enemyTypes.soldier.speed);
    expect(bearer.maxHp).toBeGreaterThan(enemyTypes.berserker.maxHp);
  });

  it('give the brood mother a spiderling every three seconds, five at most, and two more when she dies', () => {
    const mother = enemyTypes.brood_mother;
    const brood = mother.brood!;
    expect(brood.type).toBe('spiderling');
    expect(brood.intervalTicks).toBe(3 * 60);
    expect(brood.max).toBe(5);
    expect(mother.splitInto).toEqual(expect.objectContaining({ type: 'spiderling', count: 2 }));
    expect(mother.flying).toBe(false);
    expect(mother.speed).toBeLessThan(enemyTypes.soldier.speed);
  });

  it('make spiderlings weak, very fast, summoned, worth a coin and a life', () => {
    const spider = enemyTypes.spiderling;
    expect(spider.summoned).toBe(true);
    expect(spider.bounty).toBe(1);
    expect(spider.livesCost).toBe(1);
    expect(spider.speed).toBeGreaterThan(enemyTypes.runner.speed);
    expect(spider.maxHp).toBeLessThan(enemyTypes.runner.maxHp);
    expect(spider.revive).toBeUndefined();
    expect(spider.brood).toBeUndefined();
  });

  it('make the Lord of the Portal far stronger than a boss, and spare him from necromancers', () => {
    const lord = enemyTypes.portal_lord;
    const boss = enemyTypes.boss;
    expect(lord.maxHp).toBeGreaterThanOrEqual(4 * boss.maxHp);
    expect(lord.stunResist ?? 0).toBeGreaterThan(boss.stunResist ?? 0);
    expect(lord.livesCost).toBeGreaterThan(boss.livesCost);
    expect(lord.bossLike).toBe(true);
    expect(boss.bossLike).toBe(true);
    const bossLike = Object.entries(enemyTypes).flatMap(([name, type]) => (type.bossLike ? [name] : []));
    expect(bossLike.sort()).toEqual(['boss', 'portal_lord']);
  });
});

describe('shields at the edges', () => {
  const level = makeLevel();

  it('lets the whole rest of a hit through once it breaks, however much more that is', () => {
    const game = fighting(level);
    const shielded = place(game, level, 300, 'dummy', { shield: 50, shieldTicks: 200 });
    dealDamage(level, shielded, 1000, 'physical');
    expect(shielded.hp).toBe(100 - 950);
    expect(shielded.shield).toBe(0);
    expect(shielded.shieldTicks).toBe(0);
  });

  it('runs out on time while the bearer that gave it is stunned', () => {
    const game = fighting(level);
    const bearer = place(game, level, 300, 'bearer');
    const near = place(game, level, 330, 'dummy');
    step(game, level);
    bearer.stunTicks = SHIELD_DURATION + 10;
    run(game, level, SHIELD_DURATION);
    expect(shieldOf(near)).toBe(0);
    expect(near.shieldTicks ?? 0).toBe(0);
  });

  it('keeps nothing of a shield when an enemy that rises again goes down, whatever killed it', () => {
    const game = fighting(level);
    const bones = place(game, level, 300, 'bones', { shield: 30, shieldTicks: 200 });
    // A hit big enough to break the shield and kill it.
    dealDamage(level, bones, 500, 'magic');
    step(game, level);
    expect(game.rising).toHaveLength(1);
    expect(game.rising[0].enemy).toMatchObject({ shield: 0, shieldTicks: 0 });
  });

  it('clears a shield left on an enemy that went down some other way, so it does not get back up shielded', () => {
    const game = fighting(level);
    const bones = place(game, level, 300, 'bones', { shield: 30, shieldTicks: 200 });
    bones.hp = 0;
    step(game, level);
    expect(game.rising[0].enemy).toMatchObject({ shield: 0, shieldTicks: 0 });
    run(game, level, 61);
    const risen = game.enemies.find((enemy) => enemy.id === bones.id)!;
    expect(risen.hp).toBeGreaterThan(0);
    expect(shieldOf(risen)).toBe(0);
  });

  it('soaks damage without keeping off a slow or a hero holding it', () => {
    const held = makeLevel({
      heroes: [{ type: 'knight', x: 300, y: 0 }],
      heroTypes: { knight: { ...makeLevel().heroTypes.knight, damage: 10 } },
    });
    const game = fighting(held);
    const shielded = place(game, held, 300, 'walker', { shield: 1000, shieldTicks: 10_000 });
    run(game, held, 40);
    expect(shielded.blockedBy).not.toBeNull();
    expect(shielded.hp).toBe(shielded.maxHp);
    expect(shieldOf(shielded)).toBeLessThan(1000);

    const free = fighting(level);
    const slowShielded = place(free, level, 100, 'walker', { shield: 1000, shieldTicks: 10_000, slowTicks: 1000, slowFactor: 0.5 });
    const slowBare = place(free, level, 100, 'walker', { slowTicks: 1000, slowFactor: 0.5 });
    run(free, level, 60);
    expect(slowShielded.distance).toBe(slowBare.distance);
    expect(slowShielded.distance).toBeLessThan(100 + 60);
  });
});
