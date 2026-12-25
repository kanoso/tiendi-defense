import { BURN_PULSE_TICKS, dealDamage, putOut } from './combat';
import { grantXp } from './heroes';
import { length } from './path';
import { distanceToExit, enemyPace, enemyPosition, isAlive, isBurning, isCursed, isTowerWorking, marchBoosts } from './queries';
import { nextFloat } from './rng';
import { TICKS_PER_SECOND, type DamageType, type Enemy, type EnemyType, type GameState, type Level } from './types';

/** A fresh enemy of that type, at full health for the wave being fought. */
export function newEnemy(game: GameState, level: Level, type: string, path: number, distance: number, speed: number): Enemy {
  const { maxHp: baseHp, brood, burrow } = level.enemyTypes[type];
  const maxHp = Math.round(baseHp * waveGrowth(game, level));
  return {
    id: game.nextEnemyId++,
    type,
    path,
    distance,
    hp: maxHp,
    maxHp,
    speed,
    blockedBy: null,
    attackCooldownTicks: 0,
    slowTicks: 0,
    slowFactor: 1,
    stunTicks: 0,
    // A brood mother walks a whole wait before her first egg, and a worm a whole stretch before its first dive.
    healCooldownTicks: brood?.intervalTicks ?? burrow?.surfaceTicks ?? 0,
    revived: false,
  };
}

/** How much tougher than its type's an enemy of the wave being fought is: health and shields grow alike. */
function waveGrowth(game: GameState, level: Level): number {
  return 1 + level.waveHpGrowth * game.waveIndex;
}

export function spawnDueEnemies(game: GameState, level: Level): void {
  while (game.spawnQueue.length > 0 && game.spawnQueue[0].atTick <= game.waveTick) {
    const spawn = game.spawnQueue.shift()!;
    const type = level.enemyTypes[spawn.enemy];
    const jitter = (nextFloat(game.rng) * 2 - 1) * level.speedJitter;
    game.enemies.push(newEnemy(game, level, spawn.enemy, spawn.path, 0, type.speed * (1 + jitter)));
  }
}

/**
 * Enemies lying on the road count down, and those whose time is up stand where
 * they fell, with part of their health and free of whatever held them before.
 */
export function raiseFallen(game: GameState, level: Level): void {
  const still: GameState['rising'] = [];
  for (const fallen of game.rising) {
    fallen.ticksLeft--;
    if (fallen.ticksLeft > 0) {
      still.push(fallen);
      continue;
    }
    const enemy = fallen.enemy;
    const revive = level.enemyTypes[enemy.type].revive;
    enemy.hp = Math.round(enemy.maxHp * (revive?.hpFraction ?? 1));
    enemy.revived = true;
    enemy.blockedBy = null;
    enemy.attackCooldownTicks = 0;
    enemy.slowTicks = 0;
    enemy.slowFactor = 1;
    enemy.stunTicks = 0;
    game.enemies.push(enemy);
  }
  game.rising = still;
}

/** Advances enemies along the path. Those that reach the exit cost lives. */
export function moveEnemies(game: GameState, level: Level): void {
  // Who hears drums is settled before anyone moves: the order on the road does not matter.
  const boosts = marchBoosts(game, level);
  const remaining: Enemy[] = [];
  for (const enemy of game.enemies) {
    // Stunned enemies stay put, and so do those an ability killed this tick.
    if (enemy.stunTicks > 0 || enemy.hp <= 0) {
      remaining.push(enemy);
      continue;
    }
    // A slow applies to whatever speed it walks at, an enraged or drummed one's included.
    const quickened = enemyPace(level, enemy) * (1 + (boosts.get(enemy.id) ?? 0));
    const pace = quickened * (enemy.slowTicks > 0 ? enemy.slowFactor : 1);
    if (enemy.slowTicks > 0) enemy.slowTicks--;
    if (enemy.blockedBy === null) enemy.distance += (enemy.speed * pace) / TICKS_PER_SECOND;
    if (distanceToExit(level, enemy) <= 0) {
      game.lives = Math.max(0, game.lives - level.enemyTypes[enemy.type].livesCost);
    } else {
      remaining.push(enemy);
    }
  }
  game.enemies = remaining;
}

/**
 * Enemies with a heal aura give health back to every other wounded enemy in
 * their radius, in the order the enemies are listed, then wait their interval.
 * A stunned one cannot, and one with nobody to heal keeps its heal ready.
 * Runs after enemies moved and attacked and before the stuns tick down.
 */
export function healWithEnemies(game: GameState, level: Level): void {
  for (const healer of game.enemies) {
    const aura = level.enemyTypes[healer.type].healAura;
    if (!aura) continue;
    if (healer.healCooldownTicks > 0) healer.healCooldownTicks--;
    if (healer.healCooldownTicks > 0 || healer.stunTicks > 0 || healer.hp <= 0) continue;

    const center = enemyPosition(level, healer);
    let healed = false;
    for (const patient of game.enemies) {
      // Nobody is brought back from a death this tick.
      if (patient === healer || patient.hp <= 0 || patient.hp >= patient.maxHp) continue;
      const position = enemyPosition(level, patient);
      if (length(position.x - center.x, position.y - center.y) > aura.radius) continue;
      patient.hp = Math.min(patient.maxHp, patient.hp + aura.amount);
      healed = true;
    }
    if (healed) healer.healCooldownTicks = aura.intervalTicks;
  }
}

/**
 * Shields count down and fade when their time is up. Then bearers whose
 * shields are ready shield every other living enemy in their radius that has
 * none, in the order the enemies are listed, and wait their interval (see
 * `ShieldAura`). A stunned bearer cannot; one with nobody to shield keeps its
 * shields ready. Runs after enemies moved and attacked and before the stuns
 * tick down.
 */
export function shieldWithEnemies(game: GameState, level: Level): void {
  for (const enemy of game.enemies) {
    if ((enemy.shieldTicks ?? 0) <= 0) continue;
    enemy.shieldTicks!--;
    if (enemy.shieldTicks === 0) enemy.shield = 0;
  }
  // Every enemy's spot, worked out once a tick and only if a bearer shields.
  let positions: { x: number; y: number }[] | null = null;
  for (let at = 0; at < game.enemies.length; at++) {
    const bearer = game.enemies[at];
    const aura = level.enemyTypes[bearer.type].shield;
    if (!aura) continue;
    if (bearer.healCooldownTicks > 0) bearer.healCooldownTicks--;
    if (bearer.healCooldownTicks > 0 || bearer.stunTicks > 0 || bearer.hp <= 0) continue;

    positions ??= game.enemies.map((enemy) => enemyPosition(level, enemy));
    const center = positions[at];
    const amount = Math.round(aura.amount * waveGrowth(game, level));
    let shielded = false;
    for (let index = 0; index < game.enemies.length; index++) {
      const other = game.enemies[index];
      if (other === bearer || other.hp <= 0 || (other.shield ?? 0) > 0) continue;
      const position = positions[index];
      if (length(position.x - center.x, position.y - center.y) > aura.radius) continue;
      other.shield = amount;
      other.shieldTicks = aura.durationTicks;
      shielded = true;
    }
    if (shielded) bearer.healCooldownTicks = aura.intervalTicks;
  }
}

/**
 * Brood mothers lay the next of their brood behind them on the road, in the
 * order the enemies are listed (see `Brood`). One that is stunned, held by a
 * hero, already dead or at her cap lays nothing and keeps her egg ready. The
 * newly laid join the end of the list. Runs with the other traits, before the
 * stuns tick down and the towers fire.
 */
export function layBroods(game: GameState, level: Level): void {
  const laid: Enemy[] = [];
  // Each mother's living young, counted in one pass and only if one is ready to lay.
  let young: Map<number, number> | null = null;
  for (const mother of game.enemies) {
    const brood = level.enemyTypes[mother.type].brood;
    if (!brood) continue;
    if (mother.healCooldownTicks > 0) mother.healCooldownTicks--;
    if (mother.healCooldownTicks > 0 || mother.stunTicks > 0 || mother.blockedBy !== null || mother.hp <= 0) continue;
    young ??= countYoung(game.enemies);
    if ((young.get(mother.id) ?? 0) >= brood.max) continue;
    const egg = newEnemy(game, level, brood.type, mother.path, Math.max(0, mother.distance - brood.behind), level.enemyTypes[brood.type].speed);
    egg.mother = mother.id;
    laid.push(egg);
    mother.healCooldownTicks = brood.intervalTicks;
  }
  if (laid.length > 0) game.enemies.push(...laid);
}

/** How many living enemies each mother laid, by her id. */
function countYoung(enemies: readonly Enemy[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const enemy of enemies) {
    if (enemy.mother !== undefined && enemy.hp > 0) counts.set(enemy.mother, (counts.get(enemy.mother) ?? 0) + 1);
  }
  return counts;
}

/**
 * Worms count down the stretch they are on and dive or come back up when it is
 * over (see `Burrow`). One going under slips from the hero that held it. A
 * stunned one stays as it is. Runs with the other traits, before the stuns tick
 * down and the towers fire.
 */
export function burrowEnemies(game: GameState, level: Level): void {
  for (const worm of game.enemies) {
    const burrow = level.enemyTypes[worm.type].burrow;
    if (!burrow || worm.stunTicks > 0 || worm.hp <= 0) continue;
    if (worm.healCooldownTicks > 0) worm.healCooldownTicks--;
    if (worm.healCooldownTicks > 0) continue;
    worm.burrowed = worm.burrowed !== true;
    worm.healCooldownTicks = worm.burrowed ? burrow.undergroundTicks : burrow.surfaceTicks;
    if (worm.burrowed) {
      worm.blockedBy = null;
      putOut(worm);
    }
  }
}

/**
 * Trolls nobody has hurt for a while give themselves some health back (see
 * `Regen`), stunned or not. One at full health keeps it ready, and one on fire
 * cannot, however long the fire lasts.
 */
export function regenerate(game: GameState, level: Level): void {
  for (const troll of game.enemies) {
    const regen = level.enemyTypes[troll.type].regen;
    if (!regen) continue;
    if (troll.healCooldownTicks > 0) troll.healCooldownTicks--;
    if (troll.healCooldownTicks > 0 || isBurning(troll) || troll.hp <= 0 || troll.hp >= troll.maxHp) continue;
    troll.hp = Math.min(troll.maxHp, troll.hp + Math.round(troll.maxHp * regen.hpFraction));
    troll.healCooldownTicks = regen.intervalTicks;
  }
}

/**
 * Witches curse the nearest hero in their reach that is not cursed yet, in the
 * order the enemies are listed (see `Curse`). One that is stunned, held by a
 * hero or already dead does nothing, and one with no hero to curse keeps her
 * spell ready.
 */
export function curseHeroes(game: GameState, level: Level): void {
  for (const witch of game.enemies) {
    const curse = level.enemyTypes[witch.type].curse;
    if (!curse) continue;
    if (witch.healCooldownTicks > 0) witch.healCooldownTicks--;
    if (witch.healCooldownTicks > 0 || witch.stunTicks > 0 || witch.blockedBy !== null || witch.hp <= 0) continue;
    const at = enemyPosition(level, witch);
    let target: GameState['heroes'][number] | null = null;
    let targetDistance = curse.radius;
    for (const hero of game.heroes) {
      if (!isAlive(hero) || isCursed(hero)) continue;
      const distance = length(hero.x - at.x, hero.y - at.y);
      // Between two just as near, the first in the list: the same on every machine.
      if (distance > targetDistance || (target && distance === targetDistance)) continue;
      target = hero;
      targetDistance = distance;
    }
    if (!target) continue;
    target.cursedTicks = curse.durationTicks;
    witch.healCooldownTicks = curse.cooldownTicks;
  }
}

/** Fire ignores armor, like the rest of a fire tower's damage. */
const BURN_DAMAGE_TYPE: DamageType = 'magic';

/**
 * Enemies on fire are hurt on every beat, then their fire burns down a tick
 * (see `Burn`). The beat is the game's own, so a fire renewed over and over
 * still hurts. Runs before the heroes and towers attack.
 */
export function burnEnemies(game: GameState, level: Level): void {
  const beat = game.tick % BURN_PULSE_TICKS === 0;
  for (const enemy of game.enemies) {
    if (!isBurning(enemy) || enemy.hp <= 0) continue;
    if (beat) dealDamage(level, enemy, enemy.burnDamage!, BURN_DAMAGE_TYPE);
    enemy.burnTicks!--;
    if (enemy.burnTicks === 0) putOut(enemy);
  }
}

/** Runs after enemies moved and attacked, so a stun covers whole ticks. */
export function tickStuns(game: GameState): void {
  for (const enemy of game.enemies) {
    if (enemy.stunTicks > 0) enemy.stunTicks--;
  }
}

/**
 * Saboteurs put the nearest working tower in their reach out of action, in the
 * order the enemies are listed, so a second saboteur beside the first picks
 * another tower. One that is stunned, held by a hero or already dead does
 * nothing, and one with no working tower in reach keeps its tools ready.
 * Runs after enemies moved and attacked and before the stuns tick down and the
 * towers fire.
 */
export function sabotageTowers(game: GameState, level: Level): void {
  for (const saboteur of game.enemies) {
    const sabotage = level.enemyTypes[saboteur.type].sabotage;
    if (!sabotage) continue;
    if (saboteur.healCooldownTicks > 0) saboteur.healCooldownTicks--;
    if (saboteur.healCooldownTicks > 0 || saboteur.stunTicks > 0 || saboteur.blockedBy !== null || saboteur.hp <= 0) {
      continue;
    }
    const at = enemyPosition(level, saboteur);
    let target: GameState['towers'][number] | null = null;
    let targetDistance = sabotage.radius;
    for (const tower of game.towers) {
      if (!isTowerWorking(tower)) continue;
      const slot = level.buildSlots[tower.slot];
      const distance = length(slot.x - at.x, slot.y - at.y);
      if (distance > targetDistance) continue;
      // Between two just as near, the lower slot: the same on every machine.
      if (target && distance === targetDistance && tower.slot > target.slot) continue;
      target = tower;
      targetDistance = distance;
    }
    if (!target) continue;
    target.disabledTicks = sabotage.disableTicks;
    saboteur.healCooldownTicks = sabotage.cooldownTicks;
  }
}

/**
 * Removes the enemies killed this tick. One that can still get back up lies
 * down to rise later and pays nothing yet; the others pay their bounty and
 * experience, and those that split leave their smaller ones on the road. A
 * death near a necromancer may raise a skeleton where it fell (see `Raise`).
 */
export function collectBounties(game: GameState, level: Level): void {
  const survivors: Enemy[] = [];
  const born: Enemy[] = [];
  // Necromancers' spells come back once a tick, before the dead are counted.
  for (const enemy of game.enemies) {
    if (level.enemyTypes[enemy.type].raise && enemy.healCooldownTicks > 0) enemy.healCooldownTicks--;
  }
  for (const enemy of game.enemies) {
    if (enemy.hp > 0) {
      survivors.push(enemy);
      continue;
    }
    const type = level.enemyTypes[enemy.type];
    if (type.revive && !enemy.revived) {
      enemy.hp = 0;
      enemy.blockedBy = null;
      // A hit that kills drains any shield first; this keeps one left by any
      // other way down from getting back up with it. Absent stays absent.
      if (enemy.shield !== undefined) enemy.shield = 0;
      if (enemy.shieldTicks !== undefined) enemy.shieldTicks = 0;
      putOut(enemy);
      game.rising.push({ enemy, ticksLeft: type.revive.delayTicks });
      continue;
    }
    game.gold += type.bounty;
    game.score += type.bounty;
    grantXp(game, level, enemyPosition(level, enemy), type.xp);
    if (type.splitInto) born.push(...splitApart(game, level, enemy, type));
    const raised = raiseFrom(game, level, enemy);
    if (raised) born.push(raised);
  }
  game.enemies = [...survivors, ...born];
}

/**
 * The skeleton a necromancer raises where `dead` fell, or null when none can:
 * the first necromancer on the road that is alive, not stunned, ready and
 * close enough, unless the dead one is of a kind it never raises from.
 */
function raiseFrom(game: GameState, level: Level, dead: Enemy): Enemy | null {
  const deadType = level.enemyTypes[dead.type];
  if (deadType.summoned || deadType.raise || deadType.bossLike) return null;
  let at: { x: number; y: number } | null = null;
  for (const necromancer of game.enemies) {
    const raise = level.enemyTypes[necromancer.type].raise;
    if (!raise || necromancer.hp <= 0 || necromancer.stunTicks > 0 || necromancer.healCooldownTicks > 0) continue;
    if (raise.except.includes(dead.type)) continue;
    at ??= enemyPosition(level, dead);
    const from = enemyPosition(level, necromancer);
    if (length(from.x - at.x, from.y - at.y) > raise.radius) continue;
    necromancer.healCooldownTicks = raise.cooldownTicks;
    return newEnemy(game, level, raise.type, dead.path, dead.distance, level.enemyTypes[raise.type].speed);
  }
  return null;
}

/**
 * The smaller enemies one falls apart into, spread evenly along the road
 * around where it fell (never off either end), the one furthest back first.
 * They keep its pace: the same share above or below their type's speed.
 */
function splitApart(game: GameState, level: Level, parent: Enemy, type: EnemyType): Enemy[] {
  const split = type.splitInto!;
  const road = level.paths[parent.path];
  const pace = type.speed > 0 ? parent.speed / type.speed : 1;
  const speed = level.enemyTypes[split.type].speed * pace;
  const pieces: Enemy[] = [];
  for (let i = 0; i < split.count; i++) {
    const offset = (i - (split.count - 1) / 2) * split.spacing;
    const distance = Math.min(road.length, Math.max(0, parent.distance + offset));
    pieces.push(newEnemy(game, level, split.type, parent.path, distance, speed));
  }
  return pieces;
}
