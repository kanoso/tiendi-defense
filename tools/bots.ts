import {
  branchCost,
  canUseAbility,
  createGame,
  distanceToExit,
  enemyPosition,
  isAlive,
  isNestStanding,
  isOver,
  nestsOf,
  slotClearCost,
  step,
  towerAt,
  upgradeCost,
  type Command,
  type GameState,
  type Level,
} from '../src/core/simulation';

// Scripted players used to measure balance. None of them ever moves a hero,
// except the ones that send one to tear down nests, so they are a floor: a
// person who positions heroes well should do better.

export interface Bot {
  name: string;
  /** Slots in the order they get built, and what goes on each. Empty for no towers. */
  build: readonly { slot: number; tower: string }[];
  usesAbilities: boolean;
  /** The branch each tower type takes once nothing cheaper is left to buy. Missing for none. */
  branches?: Readonly<Record<string, string>>;
  /**
   * Blocked spots to clear and build on, in order, with gold left over once
   * the build order is done and no upgrade or branch is affordable. Missing for none.
   */
  extraSpots?: readonly { slot: number; tower: string }[];
  /**
   * The hero type it sends to tear down the nests, one after another, from
   * wave `fromWave` (counted from 1) on; the hero then walks back to where it
   * started. Missing to leave the nests alone.
   */
  raid?: { hero: string; fromWave: number };
}

export interface Result {
  won: boolean;
  /** Wave the game ended on. */
  wave: number;
  /** Lives left after each wave that was cleared. */
  livesByWave: number[];
  heroLevels: number[];
  minutes: number;
  score: number;
  /** How many enemies of each type reached the exit. */
  leaks: Record<string, number>;
  /** Gold never spent, when the game ended. */
  goldLeft: number;
  /** The wave each nest was destroyed on, in order. */
  nestsDownOn: number[];
}

/** Longer than any campaign: the longest, on the fallen citadel, runs past half an hour. */
const MAX_TICKS = 60 * 60 * 60;

export function play(level: Level, bot: Bot, seed: number): Result {
  const game = createGame(level, seed);
  const livesByWave: number[] = [];

  const leaks: Record<string, number> = {};
  const nestsDownOn: number[] = [];

  while (!isOver(game) && game.tick < MAX_TICKS) {
    const wasFighting = game.phase === 'wave';
    const livesBefore = game.lives;
    // Whoever is about to cross the exit this tick is what leaks, if lives drop.
    const nearExit = game.enemies.filter(
      (enemy) => enemy.hp > 0 && distanceToExit(level, enemy) < 4,
    );
    step(game, level, decide(game, level, bot));
    if (game.lives < livesBefore) {
      for (const enemy of nearExit) {
        // One lying on the road, waiting to rise, was killed rather than let out.
        const lying = game.rising.some((fallen) => fallen.enemy === enemy);
        if (!game.enemies.includes(enemy) && !lying) leaks[enemy.type] = (leaks[enemy.type] ?? 0) + 1;
      }
    }
    const down = (game.nests ?? []).filter((nest) => nest.hp <= 0).length;
    while (nestsDownOn.length < down) nestsDownOn.push(game.waveIndex + 1);
    if (wasFighting && game.phase !== 'wave') livesByWave.push(game.lives);
  }

  return {
    leaks,
    won: game.phase === 'won',
    wave: game.waveIndex + 1,
    livesByWave,
    heroLevels: game.heroes.map((hero) => hero.level),
    minutes: game.tick / 3600,
    score: game.score,
    goldLeft: game.gold,
    nestsDownOn,
  };
}

export function decide(game: GameState, level: Level, bot: Bot): Command[] {
  const commands: Command[] = [];
  if (game.phase === 'preparing') commands.push({ type: 'startWave' });

  // Fill the build order first, then upgrade whatever is affordable.
  const next = bot.build.find((plan) => !towerAt(game, plan.slot));
  if (next) {
    if (game.gold >= level.towerTypes[next.tower].levels[0].cost) {
      commands.push({ type: 'buildTower', slot: next.slot, tower: next.tower });
    }
  } else {
    const affordable = game.towers.find((tower) => {
      const cost = upgradeCost(level, tower);
      return cost !== null && game.gold >= cost;
    });
    if (affordable) {
      commands.push({ type: 'upgradeTower', slot: affordable.slot });
    } else {
      const spend = affordableBranch(game, level, bot) ?? affordableSpot(game, level, bot);
      if (spend) commands.push(spend);
    }
  }

  const raid = raidNests(game, level, bot);
  if (raid) commands.push(raid);

  if (bot.usesAbilities) {
    for (const hero of game.heroes) {
      level.heroTypes[hero.type].abilities.forEach((ability, index) => {
        if (!canUseAbility(game, level, hero, index)) return;
        const reach = ability.targeted ? ability.castRange : ability.radius;
        // Aim at the enemy closest to the exit among those in reach.
        let target: { x: number; y: number; left: number } | null = null;
        for (const enemy of game.enemies) {
          const position = enemyPosition(level, enemy);
          if (Math.hypot(position.x - hero.x, position.y - hero.y) > reach) continue;
          const left = distanceToExit(level, enemy);
          if (!target || left < target.left) {
            target = { ...position, left };
          }
        }
        if (!target) return;
        commands.push({
          type: 'useAbility',
          heroId: hero.id,
          ability: index,
          x: target.x,
          y: target.y,
        });
      });
    }
  }
  return commands;
}

/** How close to a nest the raider stops, in px: within reach of any hero. */
const RAID_DISTANCE = 25;

/** Sends the raider beside the first nest standing, or back to its spot once none is. Null when it is already on its way. */
function raidNests(game: GameState, level: Level, bot: Bot): Command | null {
  if (!bot.raid || game.waveIndex + 1 < bot.raid.fromWave) return null;
  const index = level.heroes.findIndex((spawn) => spawn.type === bot.raid!.hero);
  const hero = game.heroes[index];
  if (!hero || !isAlive(hero)) return null;
  const nest = nestsOf(level).find((_, at) => isNestStanding(game, at));
  const { x, y } = nest ? { x: nest.x + RAID_DISTANCE, y: nest.y } : level.heroes[index];
  return hero.targetX === x && hero.targetY === y ? null : { type: 'moveHero', heroId: hero.id, x, y };
}

/**
 * Spare gold with every plain upgrade bought: specialize a tower at its last base
 * level. Never on a map without branches, where the price is always missing.
 */
function affordableBranch(game: GameState, level: Level, bot: Bot): Command | null {
  const branches = bot.branches;
  if (!branches) return null;
  const ready = game.towers.find((tower) => {
    const cost = Object.hasOwn(branches, tower.type) ? branchCost(level, tower, branches[tower.type]) : null;
    return cost !== null && game.gold >= cost;
  });
  return ready ? { type: 'specializeTower', slot: ready.slot, branch: branches[ready.type] } : null;
}

/** Spare gold that no branch can take: clear the next blocked spot, then build on it. */
function affordableSpot(game: GameState, level: Level, bot: Bot): Command | null {
  const next = bot.extraSpots?.find((plan) => !towerAt(game, plan.slot));
  if (!next) return null;
  const clearCost = slotClearCost(game, level, next.slot);
  if (clearCost !== null) return game.gold >= clearCost ? { type: 'clearSlot', slot: next.slot } : null;
  const buildCost = level.towerTypes[next.tower].levels[0].cost;
  return game.gold >= buildCost ? { type: 'buildTower', slot: next.slot, tower: next.tower } : null;
}
