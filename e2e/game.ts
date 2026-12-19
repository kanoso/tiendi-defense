import { expect, type Page } from '@playwright/test';

// Helpers that drive the real game in a browser. The game draws on a canvas,
// so tests click by map coordinates and read the state the page exposes.

const MAP_WIDTH = 960;
const MAP_HEIGHT = 540;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Scene = any;

export interface Snapshot {
  phase: string;
  lives: number;
  gold: number;
  wave: number;
  enemies: number;
  towers: { slot: number; type: string; level: number }[];
  heroes: { id: number; targetX: number; targetY: number; level: number; cast: boolean }[];
  zones: number;
  selectedHeroId: number | null;
  targetingHeroId: number | null;
  menu: string[];
  endTitle: string | null;
  /** The line of story under the end title, once the game is over. */
  endLine: string | null;
  /** The message shown near the top, while it is visible. */
  notice: string | null;
  /** The line under the status bar: a tutorial step or the key summary. */
  hint: string;
  tick: number;
  /** Real time the game has been running, as its own frame clock counts it. */
  clockMs: number;
  speed: number;
  paused: boolean;
}

export async function openGame(page: Page): Promise<void> {
  await page.goto('/?map=meadow');
  await page.waitForFunction(() => {
    const scene: Scene = (window as any).__game?.scene.getScene('game');
    return Boolean(scene?.game_ && scene?.towerMenu);
  });
}

export function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    const game = scene.game_;
    return {
      phase: game.phase,
      lives: game.lives,
      gold: game.gold,
      wave: game.waveIndex + 1,
      enemies: game.enemies.length,
      towers: game.towers.map((t: any) => ({ slot: t.slot, type: t.type, level: t.level })),
      heroes: game.heroes.map((h: any) => ({
        id: h.id,
        targetX: h.targetX,
        targetY: h.targetY,
        level: h.level,
        cast: h.lastCast !== null,
      })),
      zones: game.zones.length,
      selectedHeroId: scene.selectedHeroId,
      targetingHeroId: scene.aim ? scene.aim.heroId : null,
      menu: scene.towerMenu.entries.map((entry: any) => entry.text.text),
      endTitle: game.phase === 'won' || game.phase === 'lost' ? scene.bigTitle.text : null,
      endLine: scene.endLine.visible ? scene.endLine.text : null,
      notice: scene.notice.alpha > 0 ? scene.notice.text : null,
      hint: scene.hint.text,
      tick: game.tick,
      clockMs: scene.time.now,
      speed: scene.speed,
      paused: scene.paused,
    };
  });
}

/**
 * Where the view is over the world: the origin, except on a map larger than the
 * screen, whose view pans (see `describeCameraForTests`).
 */
export function cameraView(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(() => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    return scene.view ? { x: Math.round(scene.view.x), y: Math.round(scene.view.y) } : { x: 0, y: 0 };
  });
}

/** Where a point given in screen pixels of the game is on the page. */
export async function pagePoint(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('The game canvas is not on the page');
  return { x: box.x + (x * box.width) / MAP_WIDTH, y: box.y + (y * box.height) / MAP_HEIGHT };
}

/**
 * Clicks a point given in map coordinates, wherever the canvas ended up on
 * screen. On a map larger than the screen the point has to be in view: the
 * click lands where the view shows it.
 */
export async function clickMap(page: Page, x: number, y: number): Promise<void> {
  const view = await cameraView(page);
  const at = await pagePoint(page, x - view.x, y - view.y);
  await page.mouse.click(at.x, at.y);
}

/** Position of a build slot, read from the level the game is running. */
export function slotPosition(page: Page, slot: number): Promise<{ x: number; y: number }> {
  return page.evaluate((index) => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    const point = scene.level.buildSlots[index];
    return { x: point.x, y: point.y };
  }, slot);
}

export async function clickSlot(page: Page, slot: number): Promise<void> {
  const point = await slotPosition(page, slot);
  await clickMap(page, point.x, point.y);
}

/** Clicks the open tower menu option whose label starts with `label`. */
export async function clickMenuOption(page: Page, label: string): Promise<void> {
  const center = await page.evaluate((wanted) => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    const entry = scene.towerMenu.entries.find((e: any) => e.text.text.startsWith(wanted));
    if (!entry) return null;
    return { x: entry.text.x + entry.text.width / 2, y: entry.text.y + entry.text.height / 2 };
  }, label);
  expect(center, `menu option "${label}"`).not.toBeNull();
  await clickMap(page, center!.x, center!.y);
}

/**
 * Test setup only: lifts every hero to a level, as if they had earned the
 * experience, so ability tests do not have to play through a whole wave first.
 *
 * It returns only once the scene has seen the new levels and announced them.
 * The scene announces level ups in its next frame, after that frame's key
 * presses: a key pressed before then would have its own notice covered by the
 * level up ones.
 */
export async function giveHeroesLevel(page: Page, heroLevel: number): Promise<void> {
  await page.evaluate((wanted) => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    for (const hero of scene.game_.heroes) {
      hero.level = wanted;
      hero.xp = scene.level.xpThresholds[wanted - 1];
    }
  }, heroLevel);
  await page.waitForFunction((wanted) => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    return scene.game_.heroes.every((hero: any) => scene.knownLevels.get(hero.id) === wanted);
  }, heroLevel);
}

/**
 * Test setup only: stops the scene's tweens, so a notice shown from now on
 * stays up instead of fading after two seconds. A busy machine can otherwise
 * let it fade between two looks. The game itself keeps running.
 */
export function holdNotices(page: Page): Promise<void> {
  return page.evaluate(() => {
    (window as any).__game.scene.getScene('game').tweens.timeScale = 0;
  });
}

/** Test setup only: sets the gold, as if it had been earned. */
export function giveGold(page: Page, gold: number): Promise<void> {
  return page.evaluate((amount) => {
    (window as any).__game.scene.getScene('game').game_.gold = amount;
  }, gold);
}

/**
 * Test setup only: turns tower branches on for the level being played, as the
 * newest maps do. The first three do not, and the tests play on the first.
 */
export function allowBranches(page: Page): Promise<void> {
  return page.evaluate(() => {
    (window as any).__game.scene.getScene('game').level.towerBranches = true;
  });
}

/** The tower on a slot as the game holds it, branch included, or null. */
export function towerOn(
  page: Page,
  slot: number,
): Promise<{ type: string; level: number; branch: string | null; invested: number } | null> {
  return page.evaluate((wanted) => {
    const tower = (window as any).__game.scene.getScene('game').game_.towers.find((t: any) => t.slot === wanted);
    return tower ? { type: tower.type, level: tower.level, branch: tower.branch, invested: tower.invested } : null;
  }, slot);
}

/** The branches a tower type offers, read from the level the game is running. */
export function branchesOf(page: Page, towerType: string): Promise<{ id: string; name: string; costs: number[] }[]> {
  return page.evaluate((type) => {
    const branches = (window as any).__game.scene.getScene('game').level.towerTypes[type].branches;
    return branches.map((b: any) => ({ id: b.id, name: b.name, costs: b.levels.map((l: any) => l.cost) }));
  }, towerType);
}

/** What a tower type costs to build and take to each base level, read from the running level. */
export function baseCosts(page: Page, towerType: string): Promise<number[]> {
  return page.evaluate(
    (type) => (window as any).__game.scene.getScene('game').level.towerTypes[type].levels.map((l: any) => l.cost),
    towerType,
  );
}

export interface TowersView {
  menu: { label: string; reason: string | null; x: number; y: number; height: number }[];
  towers: { slot: number; level: number; branch: string | null; badgeText: string | null; badgeColor: string | null }[];
  frozen: { id: number; tint: number | null }[];
  /** The spots that start blocked by rocks, as drawn now. */
  spots: {
    slot: number;
    x: number;
    y: number;
    cost: number;
    rocks: boolean;
    /** The price shown under the rocks, or null once it is gone. */
    price: string | null;
    priceAlpha: number;
    /** The open slot ring, shown once the spot is cleared. */
    ring: boolean;
  }[];
}

/** The towers as drawn: open menu, level badges, frozen enemies and blocked spots (see `describeTowersForTests`). */
export function towersView(page: Page): Promise<TowersView> {
  return page.evaluate(() => (window as any).__game.scene.getScene('game').describeTowersForTests());
}

/** Test setup only: ends the game at once, as if the last life had been lost. */
export function forceDefeat(page: Page): Promise<void> {
  return page.evaluate(() => {
    const scene: Scene = (window as any).__game.scene.getScene('game');
    scene.game_.lives = 0;
    scene.game_.phase = 'lost';
  });
}
