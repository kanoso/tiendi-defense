import { expect, test, type Page } from '@playwright/test';
import { openGame } from './game';

// The effects drawn over the play: status overlays on the enemies. Enemies are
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
