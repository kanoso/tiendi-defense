import { expect, test, type Page } from '@playwright/test';
import { HERO_STYLE } from '../src/entities/styles';
import { ENDING_LINE, GAME_SUBTITLE, GAME_TITLE } from '../src/ui/setting';
import { forceDefeat, openGame, snapshot } from './game';

/* eslint-disable @typescript-eslint/no-explicit-any */

// The game's names and story lines: shown where they belong, and never over
// anything else or past the edge, on a computer or on a phone held sideways.
// The stage is always 960 x 540, scaled to the screen.

const SERVER = process.env.COOP_SERVER ?? `http://localhost:${process.env.COOP_PORT ?? 8790}`;
const STAGE = { width: 960, height: 540 };

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface MenuLayout {
  title: Rect & { text: string };
  subtitle: Rect & { text: string };
  headerButtons: Rect[];
  heroCards: { heroType: string; panel: Rect; texts: (Rect & { text: string })[] }[];
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;

const onStage: Rect = { left: 0, top: 0, right: STAGE.width, bottom: STAGE.height };

function menuLayout(page: Page): Promise<MenuLayout> {
  return page.evaluate(() => (window as any).__game.scene.getScene('menu').describeLayoutForTests());
}

/**
 * Leaves a game after its first wave on the map with the longest name, so the
 * menu shows the widest «Continuar» button beside the title.
 */
async function leaveAGameToContinue(page: Page): Promise<void> {
  await page.goto(`${SERVER}/?map=fortress`);
  await page.waitForFunction(() => Boolean((window as any).__game?.scene.getScene('game')?.towerMenu));
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snapshot(page)).phase).toBe('wave');
  await page.evaluate(() => {
    const game = (window as any).__game.scene.getScene('game').game_;
    game.spawnQueue = [];
    game.enemies = [];
  });
  await expect.poll(async () => (await snapshot(page)).phase).toBe('preparing');
}

async function checkMenu(page: Page): Promise<void> {
  await leaveAGameToContinue(page);
  await page.goto(SERVER);
  // Every button beside the title: full screen, continue, co-op and the account.
  await expect.poll(async () => (await menuLayout(page).catch(() => null))?.headerButtons.length).toBe(4);
  const layout = await menuLayout(page);
  expect(layout.title.text).toBe(GAME_TITLE);
  expect(layout.subtitle.text).toBe(GAME_SUBTITLE);
  for (const line of [layout.title, layout.subtitle]) {
    expect(inside(line, onStage), line.text).toBe(true);
    for (const button of layout.headerButtons) expect(overlaps(line, button), line.text).toBe(false);
  }
  expect(overlaps(layout.title, layout.subtitle)).toBe(false);

  expect(layout.heroCards.map((card) => card.heroType)).toEqual(Object.keys(HERO_STYLE));
  for (const card of layout.heroCards) {
    const style = HERO_STYLE[card.heroType];
    expect(card.texts.map((text) => text.text).slice(0, 2)).toEqual([style.name, style.role]);
    for (const text of card.texts) expect(inside(text, card.panel), text.text).toBe(true);
  }
}

test('the menu shows the title, its line of story and the heroes by name, nothing overlapping', async ({ page }) => {
  await checkMenu(page);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the menu shows the same, nothing overlapping', async ({ page }) => {
    await checkMenu(page);
  });

  test('the hero bar names each hero short enough to fit its card', async ({ page }) => {
    await openGame(page);
    const cards = await page.evaluate(() =>
      (window as any).__game.scene.getScene('game').heroCards.cards.map((card: any) => ({
        heroId: card.heroId,
        text: card.title.text,
        left: card.title.x,
        right: card.title.x + card.title.width,
        frameRight: card.frame.x + card.frame.width,
      })),
    );
    const heroes = await page.evaluate(() =>
      (window as any).__game.scene.getScene('game').game_.heroes.map((hero: any) => hero.type),
    );
    expect(cards).toHaveLength(heroes.length);
    cards.forEach((card: { heroId: number; text: string; right: number; frameRight: number }, index: number) => {
      expect(card.text).toBe(`${card.heroId}  ${HERO_STYLE[heroes[index]].shortName} · Nv 1`);
      expect(card.right, card.text).toBeLessThanOrEqual(card.frameRight - 4);
    });
  });

  test('a lost game says so in a line under the title, clear of the buttons', async ({ page }) => {
    await openGame(page);
    await forceDefeat(page);
    await expect.poll(async () => (await snapshot(page)).endLine).toBe(ENDING_LINE.lost);
    const layout = await page.evaluate(() => {
      const scene = (window as any).__game.scene.getScene('game');
      const rect = (object: any) => {
        const bounds = object.getBounds();
        return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom };
      };
      return {
        title: rect(scene.bigTitle),
        line: rect(scene.endLine),
        buttons: [rect(scene.controls.retry), rect(scene.controls.endMenu)],
      };
    });
    expect(inside(layout.line, onStage)).toBe(true);
    expect(layout.line.top).toBeGreaterThanOrEqual(layout.title.bottom - 4);
    for (const button of layout.buttons) expect(overlaps(layout.line, button)).toBe(false);
  });
});
