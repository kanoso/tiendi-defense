import { expect, test, type Page } from '@playwright/test';
import { clickMap, openGame, snapshot } from './game';

/* eslint-disable @typescript-eslint/no-explicit-any */

const MOTION_KEY = 'tower-defense-heroes.motion';

/** Wins the game on screen with `lives` left, as the end of the last wave would. */
function win(page: Page, lives: number): Promise<void> {
  return page.evaluate((left) => {
    const game = (window as any).__game.scene.getScene('game').game_;
    game.lives = left;
    game.phase = 'won';
  }, lives);
}

function celebration(page: Page): Promise<{ active: boolean; stars: { text: string; scale: number }[]; played: string[] }> {
  return page.evaluate(() => {
    const scene: any = (window as any).__game.scene.getScene('game');
    return {
      active: scene.celebration.active,
      stars: scene.celebration.stars.map(({ text }: any) => ({ text: text.text, scale: text.scaleX })),
      played: [...scene.sounds.lastPlayedAt.keys()],
    };
  });
}

function isShowing(page: Page, key: 'menu' | 'game'): Promise<boolean> {
  return page.evaluate((scene) => Boolean((window as any).__game?.scene.isActive(scene)), key);
}

test('the stars earned pop in one at a time, then stay', async ({ page }) => {
  await openGame(page);
  await win(page, 20);
  await expect.poll(async () => (await snapshot(page)).endTitle).toBe('Victoria ★★★');
  await expect.poll(async () => (await celebration(page)).active).toBe(true);
  // Every star ends up drawn at its size, and the celebration ends on its own once the last firework fades.
  await expect.poll(async () => (await celebration(page)).active, { timeout: 8_000 }).toBe(false);
  const done = await celebration(page);
  expect(done.stars).toEqual([
    { text: '★', scale: 1 },
    { text: '★', scale: 1 },
    { text: '★', scale: 1 },
  ]);
  expect(done.played).toContain('victory');
});

test('the end buttons work while the stars are still popping', async ({ page }) => {
  await openGame(page);
  await win(page, 20);
  await expect.poll(async () => (await celebration(page)).active).toBe(true);
  const center = await page.evaluate(() => {
    const { x, y } = (window as any).__game.scene.getScene('game').controls.endMenu.getCenter();
    return { x, y };
  });
  await clickMap(page, center.x, center.y);
  await expect.poll(() => isShowing(page, 'menu'), { timeout: 1_000 }).toBe(true);
});

test('with reduced motion the stars are simply there', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, 'reduced'), MOTION_KEY);
  await openGame(page);
  await win(page, 3);
  await expect.poll(async () => (await snapshot(page)).endTitle).toBe('Victoria ★☆☆');
  await expect.poll(async () => (await celebration(page)).stars.length).toBe(3);
  const shown = await celebration(page);
  expect(shown.active).toBe(false);
  expect(shown.stars).toEqual([
    { text: '★', scale: 1 },
    { text: '☆', scale: 1 },
    { text: '☆', scale: 1 },
  ]);
});

function fireworks(page: Page): Promise<{ x: number; y: number; visible: boolean }[]> {
  return page.evaluate(() => (window as any).__game.scene.getScene('game').celebration.describeFireworksForTests());
}

test('fireworks go off beside the title, clear of it and of the buttons', async ({ page }) => {
  await openGame(page);
  await page.waitForFunction(() => (window as any).__game.scene.getScene('game').fx.allLoaded(), null, { timeout: 30_000 });
  await win(page, 20);
  await expect.poll(async () => (await fireworks(page)).some((burst) => burst.visible), { timeout: 5_000 }).toBe(true);
  const clear = await page.evaluate(() => {
    const scene: any = (window as any).__game.scene.getScene('game');
    return [scene.bigTitle, scene.controls.retry, scene.controls.endMenu].map((text: any) => {
      const bounds = text.getBounds();
      return { left: bounds.left, right: bounds.right };
    });
  });
  // A firework's sparks fly about 92 px from where it bursts.
  for (const burst of await fireworks(page)) {
    for (const box of clear) expect(burst.x + 92 < box.left || burst.x - 92 > box.right).toBe(true);
  }
});

test('with reduced motion no fireworks go off', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, 'reduced'), MOTION_KEY);
  await openGame(page);
  await win(page, 20);
  await expect.poll(async () => (await snapshot(page)).endTitle).toBe('Victoria ★★★');
  await expect.poll(async () => (await celebration(page)).stars.length).toBe(3);
  expect(await fireworks(page)).toEqual([]);
});
