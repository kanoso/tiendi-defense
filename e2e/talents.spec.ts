import { expect, test, type Page } from '@playwright/test';
import { clickMap, pagePoint } from './game';

/* eslint-disable @typescript-eslint/no-explicit-any */

// The talents of the heroes: unlocked and picked on the menu with the mouse, the
// keyboard or a finger, and at work in the next game.

const PROGRESS_KEY = 'tower-defense-heroes.progress';
const FOUR_MAPS = { meadow: { normal: 3 }, canyon: { normal: 3 }, crossroads: { normal: 3 }, swamp: { normal: 3 } };

/** Test setup only: saves progress as if the player had earned it earlier. Kept over a reload. */
async function giveProgress(page: Page, progress: object): Promise<void> {
  await page.addInitScript(
    ([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify({ version: 2, stars: FOUR_MAPS, heroRanks: { warrior: 3 }, endless: {}, ...progress })] as const,
  );
}

function saved(page: Page): Promise<any> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), PROGRESS_KEY);
}

async function openMenu(page: Page): Promise<void> {
  await page.goto('/');
  await menuReady(page);
}

async function menuReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const game = (window as any).__game;
    return game?.scene.isActive('menu') && game.scene.getScene('menu').heroTiles.length === 4;
  });
}

interface PanelLook {
  hero: string;
  state: string;
  title: string;
  hint: string;
  note: string;
  options: { id: string; chosen: boolean; x: number; y: number }[];
  unlock: { x: number; y: number } | null;
  close: { x: number; y: number };
  next: { x: number; y: number };
}

/** The talents open over the menu, or null. */
function panel(page: Page): Promise<PanelLook | null> {
  return page.evaluate(() => {
    const open = (window as any).__game.scene.getScene('menu').talentPanel;
    // One that is no longer drawn does not count, even if the menu still remembers it.
    if (!open?.title.active) return null;
    const at = ({ x, y }: { x: number; y: number }) => ({ x, y });
    return {
      hero: open.heroType,
      state: open.state,
      title: open.title.text,
      hint: open.hint.text,
      note: open.note.text,
      options: open.options.map((option: any) => ({ id: option.id, chosen: option.chosen, ...at(option.frame) })),
      unlock: open.unlockButton && at(open.unlockButton),
      close: at(open.closeButton),
      next: at(open.arrows.next),
    };
  });
}

function tile(page: Page, heroType: string): Promise<any> {
  return page.evaluate(
    (type) => (window as any).__game.scene.getScene('menu').heroTiles.find((one: any) => one.heroType === type),
    heroType,
  );
}

function available(page: Page): Promise<number> {
  return page.evaluate(() => (window as any).__game.scene.getScene('menu').available);
}

async function openTalents(page: Page, heroType: string): Promise<void> {
  const { talents } = await tile(page, heroType);
  await clickMap(page, talents.x, talents.y);
  await expect.poll(async () => (await panel(page))?.hero).toBe(heroType);
}

test('talents are unlocked with stars, picked, changed for free, and used in the next game', async ({ page }) => {
  await giveProgress(page, {});
  await openMenu(page);
  expect(await available(page)).toBe(6);
  expect((await tile(page, 'warrior')).talents.state).toBe('unlock');

  await openTalents(page, 'warrior');
  const locked = (await panel(page))!;
  expect(locked.title).toBe('Talentos · Sir Bruno, el Escudo');
  expect(locked.note).toContain('cooperativo');
  // Neither can be picked before they are paid for.
  await clickMap(page, locked.options[0].x, locked.options[0].y);
  expect((await panel(page))!.state).toBe('unlock');

  await clickMap(page, locked.unlock!.x, locked.unlock!.y);
  await expect.poll(async () => (await panel(page))!.state).toBe('choose');
  expect((await panel(page))!.unlock).toBeNull();

  await clickMap(page, locked.options[1].x, locked.options[1].y);
  await expect.poll(async () => (await panel(page))!.options.map((option) => option.chosen)).toEqual([false, true]);
  await clickMap(page, locked.options[0].x, locked.options[0].y);
  await expect.poll(async () => (await panel(page))!.options.map((option) => option.chosen)).toEqual([true, false]);
  expect((await saved(page)).heroTalents.warrior.chosen).toBe('wall');

  await clickMap(page, locked.close.x, locked.close.y);
  await expect.poll(() => panel(page)).toBeNull();
  // The menu behind is drawn again with what is left.
  await expect.poll(() => available(page)).toBe(0);
  expect((await tile(page, 'warrior')).talents.state).toBe('chosen');

  await page.goto('/?map=meadow');
  await page.waitForFunction(() => Boolean((window as any).__game?.scene.getScene('game')?.towerMenu));
  expect(
    await page.evaluate(() => (window as any).__game.scene.getScene('game').level.heroTypes.warrior.blockCount),
  ).toBe(3);
});

test('the keyboard does it all, and the menu behind takes no keys', async ({ page }) => {
  await giveProgress(page, {});
  await openMenu(page);
  await page.keyboard.press('t');
  await expect.poll(async () => (await panel(page))?.hero).toBe('warrior');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await panel(page))?.hero).toBe('archer');
  expect((await panel(page))!.state).toBe('rank');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await panel(page))?.hero).toBe('warrior');

  await page.keyboard.press('Enter');
  await expect.poll(async () => (await panel(page))!.state).toBe('choose');
  await page.keyboard.press('2');
  await expect.poll(async () => (await panel(page))!.state).toBe('chosen');
  // 1 and 2 play a map when the talents are closed; not now.
  expect(await page.evaluate(() => (window as any).__game.scene.isActive('menu'))).toBe(true);
  expect((await saved(page)).heroTalents.warrior.chosen).toBe('thorns');

  await page.keyboard.press('Escape');
  await expect.poll(() => panel(page)).toBeNull();
  await menuReady(page);
  await page.keyboard.press('1');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('game'));
});

test('a hero below rank 3 or without the stars is told what is missing', async ({ page }) => {
  await giveProgress(page, { stars: { meadow: { normal: 3 }, canyon: { normal: 3 }, crossroads: { normal: 3 } } });
  await openMenu(page);
  await openTalents(page, 'warrior');
  expect(await panel(page)).toMatchObject({ state: 'stars', unlock: null, hint: 'Desbloquearlos cuesta 6 estrellas: faltan 3.' });
  await page.keyboard.press('Enter');
  expect((await saved(page)).heroTalents ?? {}).toEqual({});
  await page.keyboard.press('Escape');
  await expect.poll(() => panel(page)).toBeNull();
  await openTalents(page, 'mage');
  expect(await panel(page)).toMatchObject({ state: 'rank', unlock: null, hint: 'Hace falta el rango 3. Ahora tiene el rango 0.' });
});

test('stays open on the same hero when the menu is drawn again under it', async ({ page }) => {
  await giveProgress(page, {});
  await openMenu(page);
  await openTalents(page, 'warrior');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await panel(page))?.hero).toBe('archer');
  // What a sync that brought something from another device does.
  await page.evaluate(() => {
    const menu = (window as any).__game.scene.getScene('menu');
    (window as any).__title = menu.talentPanel.title;
    menu.scene.restart();
  });
  await page.waitForFunction(() => !(window as any).__title.active);
  await menuReady(page);
  // On screen again, on the hero it was on, and its buttons work.
  const open = await panel(page);
  expect(open).toMatchObject({ hero: 'archer', title: 'Talentos · Lira de los Robles' });
  await clickMap(page, open!.next.x, open!.next.y);
  await expect.poll(async () => (await panel(page))?.title).toBe('Talentos · Maese Orlan');
  await page.keyboard.press('Escape');
  await expect.poll(() => panel(page)).toBeNull();
});

test('a press outside that closes it does not press the full screen button under it', async ({ page }) => {
  await giveProgress(page, {});
  await openMenu(page);
  const button = await page.evaluate(() => {
    const menu = (window as any).__game.scene.getScene('menu');
    (window as any).__toggles = 0;
    menu.scale.toggleFullscreen = () => (window as any).__toggles++;
    return menu.fullscreenButton;
  });
  await openTalents(page, 'warrior');
  await clickMap(page, button.x, button.y);
  await expect.poll(() => panel(page)).toBeNull();
  // A press of its own still works, and is the only one that counted.
  await clickMap(page, button.x, button.y);
  await expect.poll(() => page.evaluate(() => (window as any).__toggles)).toBe(1);
});

test.describe('with the game open in another tab', () => {
  /** Test setup only: what the other tab saved while this menu was on screen. */
  function saveElsewhere(page: Page, progress: object): Promise<void> {
    return page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [PROGRESS_KEY, JSON.stringify({ version: 2, stars: FOUR_MAPS, endless: {}, ...progress })] as const,
    );
  }

  test('buying a rank keeps what the other tab bought', async ({ page }) => {
    await giveProgress(page, { heroRanks: {} });
    await openMenu(page);
    const mage = await tile(page, 'mage');
    await saveElsewhere(page, { heroRanks: { warrior: 3 } });
    await clickMap(page, mage.x, mage.y);
    await expect.poll(async () => (await tile(page, 'mage')).rank).toBe(1);
    expect((await saved(page)).heroRanks).toEqual({ warrior: 3, mage: 1 });
    expect((await tile(page, 'warrior')).rank).toBe(3);
  });

  test('a rank already bought there is shown, and the next one is not bought unseen', async ({ page }) => {
    await giveProgress(page, { heroRanks: {} });
    await openMenu(page);
    const mage = await tile(page, 'mage');
    await saveElsewhere(page, { heroRanks: { mage: 1 } });
    await clickMap(page, mage.x, mage.y);
    await expect.poll(async () => (await tile(page, 'mage')).rank).toBe(1);
    expect((await saved(page)).heroRanks).toEqual({ mage: 1 });
  });

  test('talents already unlocked and picked there are shown, on the panel and behind it', async ({ page }) => {
    await giveProgress(page, {});
    await openMenu(page);
    await openTalents(page, 'warrior');
    const open = (await panel(page))!;
    expect(open.state).toBe('unlock');
    await saveElsewhere(page, { heroRanks: { warrior: 3 }, heroTalents: { warrior: { chosen: 'thorns', at: 5 } } });
    await clickMap(page, open.unlock!.x, open.unlock!.y);
    await expect.poll(async () => (await panel(page))?.state).toBe('chosen');
    await expect.poll(async () => (await tile(page, 'warrior')).talents.state).toBe('chosen');
    expect(await available(page)).toBe(0);
    expect((await saved(page)).heroTalents).toEqual({ warrior: { chosen: 'thorns', at: 5 } });
  });
});

test('a press outside closes it without reaching the menu behind', async ({ page }) => {
  await giveProgress(page, {});
  await openMenu(page);
  await openTalents(page, 'warrior');
  // On the edge of an open map's card that shows beside the panel.
  const edge = await page.evaluate(() => {
    const box = (window as any).__game.scene.getScene('menu').talentPanel.box.getBounds();
    const cards = (window as any).__game.scene.getScene('menu').cards.filter((card: any) => card.visible && card.unlocked);
    const first = cards.reduce((a: any, b: any) => (a.x < b.x ? a : b));
    return { x: box.left - 12, y: first.y, reachesCard: Math.abs(box.left - 12 - first.x) < 120 };
  });
  expect(edge.reachesCard).toBe(true);
  await clickMap(page, edge.x, edge.y);
  await expect.poll(() => panel(page)).toBeNull();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__game.scene.isActive('menu'))).toBe(true);
});

/** Texts of the hero cards that come closer than 3 px to the edge of their card, or cross it. */
function cardSpills(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as any).__game.scene.getScene('menu').heroCardParts.flatMap(({ panel: box, texts }: any) => {
      const { left, right } = box.getBounds();
      return texts
        .filter((text: any) => text.getBounds().left < left + 3 || text.getBounds().right > right - 3)
        .map((text: any) => text.text);
    }),
  );
}

test('the cards have room for what each hero still needs for its talents', async ({ page }) => {
  // Below rank 3, short of stars, unlocked without a pick, and none at all.
  await giveProgress(page, { stars: { ...FOUR_MAPS, fortress: { normal: 3 }, frozen_pass: { normal: 3 }, fallen_citadel: { normal: 3 } }, heroRanks: { warrior: 3, archer: 3, mage: 1 }, heroTalents: { archer: { chosen: null, at: 1 } } });
  await openMenu(page);
  const states = await Promise.all(['warrior', 'archer', 'mage', 'support'].map(async (hero) => (await tile(page, hero)).talents.state));
  expect(states).toEqual(['stars', 'choose', 'rank', 'rank']);
  expect(await cardSpills(page)).toEqual([]);
});

test('every text of the panel and the cards stays inside its box', async ({ page }) => {
  const every = Object.fromEntries(['warrior', 'archer', 'mage', 'support'].map((hero) => [hero, 3]));
  const stars = Object.fromEntries(
    ['meadow', 'canyon', 'crossroads', 'swamp', 'fortress', 'frozen_pass'].map((map) => [map, { easy: 3, normal: 3, hard: 3 }]),
  );
  const heroTalents = {
    warrior: { chosen: 'thorns', at: 1 },
    archer: { chosen: 'piercing_arrow', at: 1 },
    mage: { chosen: 'overload', at: 1 },
    support: { chosen: 'second_life', at: 1 },
  };
  await giveProgress(page, { stars, heroRanks: every, heroTalents });
  await openMenu(page);
  await page.keyboard.press('t');
  for (let hero = 0; hero < 4; hero++) {
    await page.waitForTimeout(50);
    const spills = await page.evaluate(() => {
      const open = (window as any).__game.scene.getScene('menu').talentPanel;
      const out: string[] = [];
      const inside = (box: any, text: any) => {
        const [a, b] = [box.getBounds(), text.getBounds()];
        if (b.left < a.left + 4 || b.right > a.right - 4 || b.top < a.top || b.bottom > a.bottom) out.push(text.text);
      };
      for (const text of [open.title, open.hint, open.note]) inside(open.box, text);
      for (const { frame, name, blurb, action } of open.options) {
        for (const text of [name, blurb, action]) inside(frame, text);
        if (blurb.getBounds().bottom > action.getBounds().top || blurb.getBounds().top < name.getBounds().bottom) out.push(`overlap: ${blurb.text}`);
      }
      return out;
    });
    expect(spills).toEqual([]);
    await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('Escape');
  expect(await cardSpills(page)).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('a finger opens, unlocks, picks and closes', async ({ page }) => {
    await giveProgress(page, {});
    await openMenu(page);
    const tap = async ({ x, y }: { x: number; y: number }) => {
      const at = await pagePoint(page, x, y);
      await page.touchscreen.tap(at.x, at.y);
    };
    await tap((await tile(page, 'warrior')).talents);
    await expect.poll(async () => (await panel(page))?.state).toBe('unlock');
    const open = (await panel(page))!;
    await tap(open.unlock!);
    await expect.poll(async () => (await panel(page))?.state).toBe('choose');
    await tap(open.options[1]);
    await expect.poll(async () => (await panel(page))?.state).toBe('chosen');
    await tap(open.close);
    await expect.poll(() => panel(page)).toBeNull();
    expect((await saved(page)).heroTalents.warrior.chosen).toBe('thorns');
  });
});

test('thorns flash and embers burn in a real game without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await giveProgress(page, {
    stars: { ...FOUR_MAPS, fortress: { normal: 3 }, frozen_pass: { normal: 3 }, fallen_citadel: { normal: 3 }, cursed_dunes: { normal: 3 } },
    heroRanks: { warrior: 3, mage: 3 },
    heroTalents: { warrior: { chosen: 'thorns', at: 1 }, mage: { chosen: 'embers', at: 1 } },
  });
  await page.goto('/?map=meadow');
  await page.waitForFunction(() => Boolean((window as any).__game?.scene.getScene('game')?.towerMenu));
  await page.evaluate(() => {
    const scene = (window as any).__game.scene.getScene('game');
    const [warrior, mage] = ['warrior', 'mage'].map((type) => scene.game_.heroes.find((hero: any) => hero.type === type));
    // Test setup only: an enemy at the warrior's feet, and a mage that already knows its Meteor.
    mage.level = 2;
    mage.xp = scene.level.xpThresholds[1];
    scene.issue({ type: 'startWave' });
    scene.issue({ type: 'useAbility', heroId: mage.id, ability: 0, x: mage.x, y: mage.y });
    (window as any).__held = warrior.id;
  });
  await page.waitForFunction(() => (window as any).__game.scene.getScene('game').game_.zones.some((zone: any) => zone.burn));
  await page.waitForFunction(
    () => (window as any).__game.scene.getScene('game').enemyEffects.some((effect: any) => effect.kind === 'thorns'),
    undefined,
    { timeout: 25_000 },
  );
  expect(errors).toEqual([]);
});

test('an enemy killed by the thorns still shows the spikes', async ({ page }) => {
  await giveProgress(page, { heroTalents: { warrior: { chosen: 'thorns', at: 1 } } });
  await page.goto('/?map=meadow');
  await page.waitForFunction(() => Boolean((window as any).__game?.scene.getScene('game')?.towerMenu));
  const id = await page.evaluate(() => {
    const scene = (window as any).__game.scene.getScene('game');
    const { game_: game, level } = scene;
    // Test setup only: a warrior alone who does no damage, and an enemy at his feet with one point of health.
    for (const hero of game.heroes) if (hero.type !== 'warrior') hero.respawnTicks = 60 * 60;
    const warrior = game.heroes.find((hero: any) => hero.type === 'warrior');
    level.heroTypes.warrior.damage = 0;
    scene.issue({ type: 'startWave' });
    const points = level.paths[0].points;
    Object.assign(warrior, { x: points[1].x, y: points[1].y, targetX: points[1].x, targetY: points[1].y });
    const type = Object.keys(level.enemyTypes).find((key) => level.enemyTypes[key].damage > 1 && !level.enemyTypes[key].flying)!;
    const enemy = {
      id: game.nextEnemyId++, type, path: 0, distance: Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y),
      hp: 1, maxHp: level.enemyTypes[type].maxHp, speed: level.enemyTypes[type].speed, blockedBy: null, attackCooldownTicks: 0,
      slowTicks: 0, slowFactor: 1, stunTicks: 0, healCooldownTicks: 0, revived: false,
    };
    game.enemies.push(enemy);
    return enemy.id;
  });
  // Looked at as soon as it is gone: later spikes would be another enemy's.
  const spikes = await page.waitForFunction(
    (enemyId) => {
      const scene = (window as any).__game.scene.getScene('game');
      if (scene.game_.enemies.some((enemy: any) => enemy.id === enemyId)) return null;
      return { shown: scene.enemyEffects.filter((effect: any) => effect.kind === 'thorns').length };
    },
    id,
    { timeout: 15_000 },
  );
  expect(await spikes.jsonValue()).toEqual({ shown: 1 });
});
