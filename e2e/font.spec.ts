import { expect, test } from '@playwright/test';
import { GAME_FONT_FAMILY } from '../src/entities/styles';

/* eslint-disable @typescript-eslint/no-explicit-any */

// The game draws every text in the font it brings, so it looks and measures the
// same on every machine; it must start all the same without it.

function menuShowing(): boolean {
  return Boolean((window as any).__game?.scene.isActive('menu'));
}

test('the bundled font is ready before the game draws its first text', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(menuShowing);
  const state = await page.evaluate((family) => {
    const faces = [...document.fonts].filter((face) => face.family.replace(/"/g, '') === family);
    const title = (window as any).__game.scene.getScene('menu').children.list.find((child: any) => child.type === 'Text');
    return { statuses: faces.map((face) => face.status), titleFont: title?.style.fontFamily };
  }, GAME_FONT_FAMILY);
  expect(state.statuses).toEqual(['loaded']);
  expect(state.titleFont).toContain(GAME_FONT_FAMILY);
});

test('without the font file the game still starts, with the system fonts', async ({ page }) => {
  await page.route('**/assets/fonts/**', (route) => route.abort());
  await page.goto('/');
  await page.waitForFunction(menuShowing, null, { timeout: 10_000 });
  const families = await page.evaluate(() => [...document.fonts].map((face) => face.family));
  expect(families).toEqual([]);
});
