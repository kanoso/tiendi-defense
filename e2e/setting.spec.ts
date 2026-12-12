import { expect, test, type Page } from '@playwright/test';
import { MAPS } from '../src/data/maps';
import { HERO_STYLE } from '../src/entities/styles';
import { TUTORIAL_STEPS } from '../src/ui/tutorial';
import { MOTION_TITLE } from '../src/ui/motion';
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
  motion: { title: Rect & { text: string }; choices: { frame: Rect; label: Rect & { text: string } }[] };
}

const overlaps = (a: Rect, b: Rect, margin = 0): boolean =>
  a.left < b.right + margin && b.left < a.right + margin && a.top < b.bottom + margin && b.top < a.bottom + margin;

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

  // The reduced motion row, under the hero cards: on the stage and clear of everything else.
  const { motion } = layout;
  expect(motion.title.text).toBe(MOTION_TITLE);
  expect(motion.choices.map((choice) => choice.label.text)).toEqual(['Sistema', 'Sí', 'No']);
  const others: (Rect & { name: string })[] = [
    { ...layout.title, name: 'title' },
    { ...layout.subtitle, name: 'subtitle' },
    ...layout.headerButtons.map((button, index) => ({ ...button, name: `header button ${index + 1}` })),
    ...layout.heroCards.map((card) => ({ ...card.panel, name: `${card.heroType} card` })),
  ];
  const motionParts = [
    { ...motion.title, name: motion.title.text },
    ...motion.choices.map((choice) => ({ ...choice.frame, name: choice.label.text })),
  ];
  for (const part of motionParts) {
    expect(inside(part, onStage), part.name).toBe(true);
    for (const other of others) expect(overlaps(part, other), `${part.name} over ${other.name}`).toBe(false);
  }
  motionParts.forEach((part, index) =>
    motionParts.slice(index + 1).forEach((next) => expect(overlaps(part, next), `${part.name} over ${next.name}`).toBe(false)),
  );
  for (const choice of motion.choices) expect(inside(choice.label, choice.frame), choice.label.text).toBe(true);
}

test('the menu shows the title, its line of story, the heroes by name and the reduced motion row, nothing overlapping', async ({ page }) => {
  await checkMenu(page);
});

/** How close a portal may come to the interface: none of it may touch. */
const PORTAL_MARGIN = 2;

/**
 * Plays through every line the bar under the status can show on `mapId`
 * (each tutorial step, then the controls for keys and for touch), checking
 * that no portal at a gate touches any text or button of the interface.
 */
async function checkPortalsClearOfInterface(page: Page, mapId: string): Promise<void> {
  await page.goto(`/?map=${mapId}`);
  await page.waitForFunction(() => Boolean((window as any).__game?.scene.getScene('game')?.towerMenu));
  const check = async (moment: string, hint: string) => {
    await expect.poll(() => page.evaluate(() => (window as any).__game.scene.getScene('game').hint.text)).toContain(hint);
    const { portals, hud } = await page.evaluate(() => (window as any).__game.scene.getScene('game').describeHudForTests());
    expect(portals.length, mapId).toBeGreaterThan(0);
    for (const portal of portals) {
      for (const item of hud) {
        expect(overlaps(portal, item, PORTAL_MARGIN), `${mapId}, ${moment}: the portal touches «${item.name}»`).toBe(false);
      }
    }
  };
  for (const [index, step] of TUTORIAL_STEPS.entries()) {
    await page.evaluate((at) => {
      (window as any).__game.scene.getScene('game').tutorial.step = at;
    }, index);
    await check(`tutorial step ${index + 1}`, step.text);
  }
  await page.evaluate(() => (window as any).__game.scene.getScene('game').skipTutorial());
  await check('key controls', await page.evaluate(() => (window as any).__game.scene.getScene('game').hint.text));
  await page.evaluate(() => {
    (window as any).__game.scene.getScene('game').usingTouch = true;
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__game.scene.getScene('game').hint.text))
    .toContain('Toca');
  await check('touch controls', await page.evaluate(() => (window as any).__game.scene.getScene('game').hint.text));
}

for (const map of MAPS) {
  test(`on ${map.name}, no portal touches the interface`, async ({ page }) => {
    await checkPortalsClearOfInterface(page, map.id);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the menu shows the same, nothing overlapping', async ({ page }) => {
    await checkMenu(page);
  });

  for (const map of MAPS) {
    test(`on ${map.name}, no portal touches the interface`, async ({ page }) => {
      await checkPortalsClearOfInterface(page, map.id);
    });
  }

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
