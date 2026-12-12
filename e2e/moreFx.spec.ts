import { expect, test, type Page } from '@playwright/test';
import { openGame } from './game';

// The effects drawn over the play: status overlays on the enemies, their deaths
// and the coins they drop. Enemies are
// put on the road by test setup. Everything waits in game ticks, generously,
// as a busy machine runs the game slower.

const SLOW = { timeout: 30_000 };

/** A distance along the meadow road that falls on its lower stretch, well inside the map. */
const ON_ROAD = 620;

test.beforeEach(async ({ page }) => {
  await openGame(page);
  // The overlays are sheets: wait for them, as a player would see them once loaded.
  await page.waitForFunction(() => (window as any).__game.scene.getScene('game').fx.allLoaded(), null, SLOW);
});

/**
 * Test setup only: sends the heroes out of the way, starts a wave with nothing
 * else in it and puts one enemy on the road, far from every tower.
 */
function putEnemy(page: Page, type: string, distance = ON_ROAD): Promise<number> {
  return page.evaluate(
    ({ type, distance }) => {
      const scene = (window as any).__game.scene.getScene('game');
      const game = scene.game_;
      for (const hero of game.heroes) {
        hero.x = hero.targetX = 40;
        hero.y = hero.targetY = 520;
      }
      game.phase = 'wave';
      game.spawnQueue = [];
      const kind = scene.level.enemyTypes[type];
      const id = game.nextEnemyId++;
      game.enemies.push({
        id,
        type,
        path: 0,
        distance,
        hp: kind.maxHp,
        maxHp: kind.maxHp,
        speed: kind.speed,
        blockedBy: null,
        attackCooldownTicks: 0,
        slowTicks: 0,
        slowFactor: 1,
        stunTicks: 0,
        healCooldownTicks: 0,
        revived: false,
      });
      return id;
    },
    { type, distance },
  );
}

/** Test setup only: slows or stuns an enemy, as a shot would. */
function afflict(page: Page, id: number, status: { slowTicks?: number; stunTicks?: number }): Promise<void> {
  return page.evaluate(
    ({ id, status }) => {
      const enemy = (window as any).__game.scene.getScene('game').game_.enemies.find((e: any) => e.id === id);
      Object.assign(enemy, status, status.slowTicks ? { slowFactor: 0.5 } : {});
    },
    { id, status },
  );
}

function overlayOn(page: Page, id: number): Promise<{ status: string; interactive: boolean } | null> {
  return page.evaluate(
    (wanted) =>
      (window as any).__game.scene
        .getScene('game')
        .describeEnemiesForTests()
        .statuses.find((overlay: any) => overlay.enemyId === wanted) ?? null,
    id,
  );
}

test('a slowed enemy shows frost while the slow lasts, and loses it when it wears off', async ({ page }) => {
  const id = await putEnemy(page, 'soldier');
  await afflict(page, id, { slowTicks: 90 });
  await expect.poll(async () => (await overlayOn(page, id))?.status ?? null, SLOW).toBe('chill');
  expect((await overlayOn(page, id))?.interactive).toBe(false);
  await expect.poll(async () => await overlayOn(page, id), SLOW).toBeNull();
});

test('an enemy stunned by anything but ice sees stars, until the stun wears off', async ({ page }) => {
  const id = await putEnemy(page, 'soldier');
  await afflict(page, id, { stunTicks: 90 });
  await expect.poll(async () => (await overlayOn(page, id))?.status ?? null, SLOW).toBe('daze');
  await expect.poll(async () => await overlayOn(page, id), SLOW).toBeNull();
});

/** Starts noting every sprite effect the scene plays, so a short one is not missed. */
function watchEffects(page: Page): Promise<void> {
  return page.evaluate(() => {
    const scene = (window as any).__game.scene.getScene('game');
    const w = window as any;
    w.__fxSeen = [];
    const watch = () => {
      for (const name of scene.fx.playingNames()) if (!w.__fxSeen.includes(name)) w.__fxSeen.push(name);
      requestAnimationFrame(watch);
    };
    watch();
  });
}

function effectsSeen(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as any).__fxSeen);
}

/** Test setup only: kills an enemy, as if a shot had. */
function kill(page: Page, id: number): Promise<void> {
  return page.evaluate((wanted) => {
    const enemy = (window as any).__game.scene.getScene('game').game_.enemies.find((e: any) => e.id === wanted);
    enemy.hp = 0;
  }, id);
}

function gold(page: Page): Promise<{ game: number; shown: string }> {
  return page.evaluate(() => {
    const scene = (window as any).__game.scene.getScene('game');
    return { game: scene.game_.gold, shown: scene.hud.text };
  });
}

test('a killed enemy drops a coin that hops to the gold, which counts its bounty exactly as before', async ({ page }) => {
  const id = await putEnemy(page, 'soldier');
  await watchEffects(page);
  const before = (await gold(page)).game;
  await kill(page, id);
  const bounty = await page.evaluate(() => (window as any).__game.scene.getScene('game').level.enemyTypes.soldier.bounty);
  await expect.poll(async () => (await gold(page)).game, SLOW).toBe(before + bounty);
  await expect.poll(async () => (await gold(page)).shown, SLOW).toContain(`Oro: ${before + bounty} `);
  await expect.poll(() => effectsSeen(page), SLOW).toEqual(expect.arrayContaining(['poof', 'coin']));
});

test('an enemy killed while frozen shatters, and an armored one breaks like steel', async ({ page }) => {
  const frozen = await putEnemy(page, 'soldier');
  const armored = await putEnemy(page, 'armored', ON_ROAD - 120);
  await watchEffects(page);
  await afflict(page, frozen, { stunTicks: 600 });
  await page.evaluate((id) => (window as any).__game.scene.getScene('game').frozenEnemies.add(id), frozen);
  await expect.poll(async () => (await overlayOn(page, frozen))?.status ?? null, SLOW).toBe('chill');
  await kill(page, frozen);
  await kill(page, armored);
  await expect.poll(() => effectsSeen(page), SLOW).toEqual(expect.arrayContaining(['shatter', 'shatter-steel']));
});
