import { expect, test, type Page } from '@playwright/test';
import {
  branchesOf,
  cameraView,
  clickMap,
  clickMenuOption,
  clickSlot,
  giveGold,
  giveHeroesLevel,
  pagePoint,
  slotPosition,
  snapshot,
  towerOn,
} from './game';

/* eslint-disable @typescript-eslint/no-explicit-any */

// A light smoke test of the maps built around the newer enemies, Pantano,
// Fortaleza, Paso Helado, Ciudadela Caída, Dunas Malditas, Bosque Marchito and
// Corazón del Abismo, in a real browser. Their wave schedules are checked in
// full by the unit tests in src/data/maps.test.ts.

/** Waiting on a busy build machine: game ticks can come slowly. */
const SLOW = { timeout: 30_000 };

async function openMap(page: Page, mapId: string): Promise<void> {
  await page.goto(`/?map=${mapId}`);
  await page.waitForFunction((id) => {
    const scene: any = (window as any).__game?.scene.getScene('game');
    return Boolean(scene?.game_ && scene?.towerMenu && scene.map?.id === id);
  }, mapId);
}

/**
 * Test setup only: skips ahead to a later wave of the script, as if the ones
 * before it had been played, and starts it.
 */
async function startWave(page: Page, waveNumber: number): Promise<void> {
  await page.evaluate((index) => {
    (window as any).__game.scene.getScene('game').game_.waveIndex = index;
  }, waveNumber - 1);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snapshot(page)).phase).toBe('wave');
}

/** Keeps looking at the enemies on the road until one of that kind shows up. */
async function expectEnemy(page: Page, type: string, timeout = SLOW.timeout): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          (wanted) => (window as any).__game.scene.getScene('game').game_.enemies.some((e: any) => e.type === wanted),
          type,
        ),
      { timeout, message: `a ${type} on the road` },
    )
    .toBe(true);
}

function roadsInUse(page: Page): Promise<number[]> {
  return page.evaluate(() =>
    [...new Set<number>((window as any).__game.scene.getScene('game').game_.enemies.map((e: any) => e.path))].sort(),
  );
}

test.describe('Pantano', () => {
  test('loads with its long road and its thirty waves', async ({ page }) => {
    await openMap(page, 'swamp');
    const shape = await page.evaluate(() => {
      const scene: any = (window as any).__game.scene.getScene('game');
      return { roads: scene.level.paths.length, waves: scene.level.waves.length, hud: scene.hud.text };
    });
    expect(shape).toMatchObject({ roads: 1, waves: 30 });
    expect(shape.hud).toContain('/30');
  });

  test('its first wave brings the usual soldiers', async ({ page }) => {
    await openMap(page, 'swamp');
    await page.keyboard.press('Space');
    await expectEnemy(page, 'soldier');
  });

  test('skeletons show up on the road on wave 4', async ({ page }) => {
    await openMap(page, 'swamp');
    await startWave(page, 4);
    await expectEnemy(page, 'skeleton');
  });
});

test.describe('Fortaleza', () => {
  test('sends its first wave through both gates', async ({ page }) => {
    await openMap(page, 'fortress');
    await page.keyboard.press('Space');
    await expect.poll(() => roadsInUse(page), SLOW).toEqual([0, 1]);
  });

  test('big zombies show up on the road on wave 6', async ({ page }) => {
    await openMap(page, 'fortress');
    await startWave(page, 6);
    await expectEnemy(page, 'big_zombie');
  });
});

test.describe('Paso Helado', () => {
  test('loads with its coiled road, its forty waves and its snow', async ({ page }) => {
    await openMap(page, 'frozen_pass');
    const shape = await page.evaluate(() => {
      const scene: any = (window as any).__game.scene.getScene('game');
      return { roads: scene.level.paths.length, waves: scene.level.waves.length, hud: scene.hud.text };
    });
    expect(shape).toMatchObject({ roads: 1, waves: 40 });
    expect(shape.hud).toContain('/40');
  });

  test('ghosts show up on wave 5, faint while no tower can see them', async ({ page }) => {
    await openMap(page, 'frozen_pass');
    await startWave(page, 5);
    await expectEnemy(page, 'ghost');
    // Near the gate, far from the mage and with no arcane tower built: hidden from the towers.
    const faintNearGate = () =>
      page.evaluate(() => {
        const scene: any = (window as any).__game.scene.getScene('game');
        const ghost = scene.game_.enemies.find((e: any) => e.type === 'ghost' && e.distance < 400);
        const alpha = ghost ? scene.enemyViews.get(ghost.id)?.sprite.alpha : undefined;
        return alpha === undefined ? null : alpha < 0.5;
      });
    await expect.poll(faintNearGate, { ...SLOW, message: 'a faint ghost near the gate' }).toBe(true);
  });

  test('berserkers show up on wave 9', async ({ page }) => {
    await openMap(page, 'frozen_pass');
    await startWave(page, 9);
    await expectEnemy(page, 'berserker');
  });
});

/** Where a hero stands, in world coordinates. */
function heroSpot(page: Page, id: number): Promise<{ x: number; y: number }> {
  return page.evaluate((wanted) => {
    const hero = (window as any).__game.scene.getScene('game').game_.heroes.find((h: any) => h.id === wanted);
    return { x: hero.x, y: hero.y };
  }, id);
}

test.describe('Ciudadela Caída', () => {
  /** The camera's description, from the scene. */
  function camera(page: Page): Promise<any> {
    return page.evaluate(() => (window as any).__game.scene.getScene('game').describeCameraForTests());
  }

  /** A mouse drag across the screen, from one point to another in screen game pixels. */
  async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
    const start = await pagePoint(page, from.x, from.y);
    const end = await pagePoint(page, to.x, to.y);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
  }

  test('loads its world, twice the screen, with three gates, forty-five waves and the view on the heroes', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    const shape = await page.evaluate(() => {
      const scene: any = (window as any).__game.scene.getScene('game');
      return { roads: scene.level.paths.length, waves: scene.level.waves.length, hud: scene.hud.text };
    });
    expect(shape).toMatchObject({ roads: 3, waves: 45 });
    expect(shape.hud).toContain('/45');
    const view = await camera(page);
    expect(view).toMatchObject({ scrolls: true, world: { width: 1344, height: 756 }, screen: { width: 960, height: 540 } });
    // Every hero starts in view.
    for (const id of [1, 2, 3, 4]) {
      const hero = await heroSpot(page, id);
      expect(hero.x).toBeGreaterThan(view.view.x);
      expect(hero.x).toBeLessThan(view.view.x + 960);
      expect(hero.y).toBeGreaterThan(view.view.y);
      expect(hero.y).toBeLessThan(view.view.y + 540);
    }
  });

  test('a drag pans the view, and does not move or pick a hero', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    const before = await cameraView(page);
    const heroes = (await snapshot(page)).heroes.map((hero: any) => [hero.targetX, hero.targetY]);
    const selected = (await snapshot(page)).selectedHeroId;
    // Up and to the left drags the world with it: the view moves right and down.
    await drag(page, { x: 480, y: 300 }, { x: 380, y: 280 });
    await expect.poll(async () => Math.abs((await cameraView(page)).x - (before.x + 100))).toBeLessThanOrEqual(2);
    expect(Math.abs((await cameraView(page)).y - Math.min(216, before.y + 20))).toBeLessThanOrEqual(2);
    const after = await snapshot(page);
    expect(after.heroes.map((hero: any) => [hero.targetX, hero.targetY])).toEqual(heroes);
    expect(after.selectedHeroId).toBe(selected);
  });

  test('the view stops at the edge of the world', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await drag(page, { x: 800, y: 400 }, { x: 100, y: 100 });
    await expect.poll(() => cameraView(page)).toEqual({ x: 1344 - 960, y: 756 - 540 });
  });

  test('a click still picks a hero and sends it where the next click lands, after panning', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await drag(page, { x: 480, y: 300 }, { x: 440, y: 280 });
    const archer = await heroSpot(page, 2);
    await clickMap(page, archer.x, archer.y);
    await expect.poll(async () => (await snapshot(page)).selectedHeroId).toBe(2);
    await clickMap(page, 900, 450);
    await expect
      .poll(async () => {
        const hero = (await snapshot(page)).heroes.find((candidate: any) => candidate.id === 2);
        return Math.hypot(hero.targetX - 900, hero.targetY - 450);
      })
      .toBeLessThan(3);
  });

  test('a click on the minimap moves the view there', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    const { minimap } = await camera(page);
    // The world's far corner, by the exit.
    const at = await pagePoint(page, minimap.left + 1200 * minimap.scale, minimap.top + 650 * minimap.scale);
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => cameraView(page)).toEqual({ x: 1344 - 960, y: 756 - 540 });
  });

  test('a tower is built on a spot out of view once the view is panned to it', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await giveGold(page, 1000);
    // The spot by the east gate starts past the right edge of the view.
    const spot = await slotPosition(page, 10);
    expect(spot.x).toBeGreaterThan((await cameraView(page)).x + 960);
    await drag(page, { x: 800, y: 300 }, { x: 400, y: 300 });
    await expect.poll(async () => (await cameraView(page)).x + 960).toBeGreaterThan(spot.x + 40);
    await clickSlot(page, 10);
    await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBeGreaterThan(0);
    await clickMenuOption(page, 'Arquería');
    await expect.poll(async () => (await towerOn(page, 10))?.type, SLOW).toBe('archery');
  });

  test('pressing a hero key twice centers the view on that hero', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await drag(page, { x: 800, y: 400 }, { x: 100, y: 100 });
    await expect.poll(() => cameraView(page)).toEqual({ x: 384, y: 216 });
    await page.keyboard.press('2');
    await page.keyboard.press('2');
    const archer = await heroSpot(page, 2);
    await expect.poll(() => cameraView(page)).toEqual({ x: Math.max(0, Math.round(archer.x - 480)), y: Math.round(archer.y - 270) });
  });

  test('necromancers show up on wave 6', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await startWave(page, 6);
    await expectEnemy(page, 'necromancer');
  });

  test('saboteurs show up on wave 11', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await startWave(page, 11);
    await expectEnemy(page, 'saboteur');
  });

  test('late waves come in by all three gates', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    await startWave(page, 30);
    await expect.poll(() => roadsInUse(page), SLOW).toEqual([0, 1, 2]);
  });
});

/** The two maps with buildings of their own and the two towers only they offer. */
const BUILT_UP_MAPS = [
  { mapId: 'cursed_dunes', roads: 2, gates: 1, waves: 46, shrines: 1, nests: 1 },
  { mapId: 'withered_woods', roads: 2, gates: 2, waves: 48, shrines: 1, nests: 2 },
] as const;

function drawn(page: Page): Promise<any> {
  return page.evaluate(() => (window as any).__game.scene.getScene('game').describeEnemiesForTests());
}

/** Test setup only: enough lives to watch a wave nobody defends against. */
async function giveLives(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as any).__game.scene.getScene('game').game_.lives = 5000;
  });
}

test.describe('Dunas Malditas and Bosque Marchito', () => {
  for (const { mapId, roads, gates, waves, shrines, nests } of BUILT_UP_MAPS) {
    test(`${mapId} loads its big world with its roads, waves, shrine and nests`, async ({ page }) => {
      await openMap(page, mapId);
      const shape = await page.evaluate(() => {
        const scene: any = (window as any).__game.scene.getScene('game');
        return {
          roads: scene.level.paths.length,
          waves: scene.level.waves.length,
          hud: scene.hud.text,
          gates: scene.gates.describeForTests().length,
          world: scene.describeCameraForTests().world,
        };
      });
      expect(shape).toMatchObject({ roads, waves, gates, world: { width: 1536, height: 864 } });
      expect(shape.hud).toContain(`/${waves}`);
      const { structures } = await drawn(page);
      expect(structures.shrines).toHaveLength(shrines);
      expect(structures.nests).toHaveLength(nests);
    });

    test(`${mapId} offers six towers, all of them in view, and builds the two of its own`, async ({ page }) => {
      await openMap(page, mapId);
      await giveGold(page, 5000);
      for (const [slot, label, type] of [
        [1, 'Fuego', 'fire'],
        [2, 'Sísmica', 'seismic'],
      ] as const) {
        await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBe(0);
        const spot = await slotPosition(page, slot);
        await page.evaluate((at) => (window as any).__game.scene.getScene('game').centerOn(at), spot);
        await clickSlot(page, slot);
        await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBe(6);
        const outside = await page.evaluate(() => {
          const scene: any = (window as any).__game.scene.getScene('game');
          const view = scene.cameras.main.worldView;
          return scene.towerMenu.entries.filter(({ text }: any) => {
            const box = text.getBounds();
            return box.left < view.left || box.right > view.right || box.top < view.top || box.bottom > view.bottom;
          }).length;
        });
        expect(outside).toBe(0);
        await clickMenuOption(page, label);
        await expect.poll(async () => (await towerOn(page, slot))?.type, SLOW).toBe(type);
      }
    });
  }

  test('the other maps still offer four towers', async ({ page }) => {
    await openMap(page, 'fortress');
    await clickSlot(page, 1);
    await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBe(4);
  });

  test('a sand worm goes under the sand on wave 6 of the dunes', async ({ page }) => {
    test.slow();
    await openMap(page, 'cursed_dunes');
    await giveLives(page);
    await startWave(page, 6);
    await page.waitForFunction(
      () =>
        (window as any).__game.scene
          .getScene('game')
          .describeEnemiesForTests()
          .enemies.some((e: any) => e.type === 'sand_worm' && e.underground),
      undefined,
      { polling: 'raf', timeout: 75_000 },
    );
  });

  test('a drummer comes on wave 9 of the dunes', async ({ page }) => {
    test.slow();
    await openMap(page, 'cursed_dunes');
    await giveLives(page);
    await startWave(page, 9);
    await expectEnemy(page, 'drummer', 75_000);
  });

  test('a swamp witch curses a hero, and the hero card says so', async ({ page }) => {
    test.slow();
    await openMap(page, 'withered_woods');
    await giveLives(page);
    // Abilities learned, so the cards show their state and not the level they need.
    await giveHeroesLevel(page, 4);
    await startWave(page, 9);
    await page.waitForFunction(
      () => {
        const scene = (window as any).__game.scene.getScene('game');
        // Test setup only: the heroes, strong by now, do not kill her on the way.
        for (const enemy of scene.game_.enemies) if (enemy.type === 'swamp_witch') enemy.hp = 100_000;
        return scene.heroCards.cards.some((card: any) =>
          card.abilityButtons.some((button: any) => button.text.text.includes('maldición')),
        );
      },
      undefined,
      { polling: 'raf', timeout: 75_000 },
    );
  });

  test('a shared game that comes back with a nest already down does not announce it', async ({ page }) => {
    await openMap(page, 'withered_woods');
    const notices = await page.evaluate(() => {
      const scene = (window as any).__game.scene.getScene('game');
      const heard: string[] = [];
      scene.showNotice = (message: string) => heard.push(message);
      const whole = structuredClone(scene.game_);
      whole.nests[1].hp = 0;
      // The server's copy of the game, handed over as after a reconnection, with no turn to play yet.
      const session = { takeSnapshot: () => whole, canStep: () => false, catchUpSteps: () => 0, commandsFor: () => [], played: () => undefined };
      scene.advanceShared({ session }, 0);
      scene.announceFallenNests();
      const onReturn = [...heard];
      // One that falls from then on is announced.
      scene.game_.nests[0].hp = 0;
      scene.announceFallenNests();
      return { onReturn, after: heard, bounty: scene.level.structures.filter((structure: any) => structure.kind === 'nest')[0].bounty };
    });
    expect(notices.onReturn).toEqual([]);
    expect(notices.after).toEqual([`¡Nido destruido! +${notices.bounty} de oro`]);
  });

  test('the longest texts fit: the tar branch on one line, the curse inside its button', async ({ page }) => {
    await openMap(page, 'withered_woods');
    await giveHeroesLevel(page, 5);
    const fits = await page.evaluate(async () => {
      const scene = (window as any).__game.scene.getScene('game');
      scene.game_.gold = 9999;
      scene.issue({ type: 'buildTower', slot: 0, tower: 'fire' });
      scene.issue({ type: 'upgradeTower', slot: 0 });
      scene.issue({ type: 'upgradeTower', slot: 0 });
      for (const hero of scene.game_.heroes) hero.cursedTicks = 300;
      await new Promise((done) => setTimeout(done, 500));
      for (const hero of scene.game_.heroes) hero.cursedTicks = 300;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      scene.towerMenu.open(scene.game_, 0);
      return {
        lines: scene.towerMenu.entries.filter((entry: any) => entry.detail).map((entry: any) => entry.detail.getWrappedText().length),
        curses: scene.heroCards.cards.flatMap((card: any) =>
          card.abilityButtons.map(({ text, frame }: any) => ({ says: text.text.startsWith('maldición'), spare: frame.width - text.width })),
        ),
      };
    });
    expect(fits.lines).toEqual([1, 1]);
    for (const curse of fits.curses) {
      expect(curse.says).toBe(true);
      expect(curse.spare).toBeGreaterThanOrEqual(4);
    }
  });

  test('a hero sent to a nest breaks it, for its bounty and a notice', async ({ page }) => {
    test.slow();
    await openMap(page, 'withered_woods');
    await giveLives(page);
    // Test setup only: every notice is written down, since one fades and another may take its
    // place; no enemy pays, so the gold that comes in is the nest's; and the archer is already there.
    const at = await page.evaluate(() => {
      const w = window as any;
      const scene = w.__game.scene.getScene('game');
      w.__notices = [];
      const show = scene.showNotice.bind(scene);
      scene.showNotice = (message: string) => {
        w.__notices.push(message);
        show(message);
      };
      for (const type of Object.values<any>(scene.level.enemyTypes)) type.bounty = 0;
      const nests = scene.level.structures.filter((structure: any) => structure.kind === 'nest');
      const archer = scene.game_.heroes.find((hero: any) => hero.id === 2);
      // The second nest, so telling of the first one in the list would show.
      nests[1].bounty = 777;
      archer.x = archer.targetX = nests[1].x;
      archer.y = archer.targetY = nests[1].y + 70;
      return { bounty: nests[1].bounty };
    });
    await startWave(page, 5);
    const goldBefore = await page.evaluate(() => {
      const { game_: game } = (window as any).__game.scene.getScene('game');
      // Nearly down, only now: whatever starting the wave pays is already in.
      game.nests[1].hp = Math.min(game.nests[1].hp, 20);
      return game.gold as number;
    });
    await page.waitForFunction(() => (window as any).__game.scene.getScene('game').game_.nests[1].hp <= 0, undefined, {
      polling: 'raf',
      timeout: 75_000,
    });
    expect((await snapshot(page)).gold - goldBefore).toBe(at.bounty);
    await expect.poll(() => page.evaluate(() => (window as any).__notices), SLOW).toContain(`¡Nido destruido! +${at.bounty} de oro`);
    expect((await drawn(page)).structures.nests.map((nest: any) => nest.standing)).toEqual([true, false]);
  });
});

test.describe('Corazón del Abismo', () => {
  function camera(page: Page): Promise<any> {
    return page.evaluate(() => (window as any).__game.scene.getScene('game').describeCameraForTests());
  }

  test('loads the largest world, with four roads out of one portal and two gates, fifty waves and the heroes in view', async ({ page }) => {
    await openMap(page, 'abyss_heart');
    const shape = await page.evaluate(() => {
      const scene: any = (window as any).__game.scene.getScene('game');
      return {
        roads: scene.level.paths.length,
        waves: scene.level.waves.length,
        hud: scene.hud.text,
        gates: scene.gates.describeForTests().length,
      };
    });
    // The two roads out of the portal share it: three portals in all.
    expect(shape).toMatchObject({ roads: 4, waves: 50, gates: 3 });
    expect(shape.hud).toContain('/50');
    const view = await camera(page);
    expect(view).toMatchObject({ scrolls: true, world: { width: 1536, height: 864 }, screen: { width: 960, height: 540 } });
    for (const id of [1, 2, 3, 4]) {
      const hero = await heroSpot(page, id);
      expect(hero.x).toBeGreaterThan(view.view.x);
      expect(hero.x).toBeLessThan(view.view.x + 960);
      expect(hero.y).toBeGreaterThan(view.view.y);
      expect(hero.y).toBeLessThan(view.view.y + 540);
    }
  });

  test('a drag pans the view as far as the edge of the world', async ({ page }) => {
    await openMap(page, 'abyss_heart');
    const before = await cameraView(page);
    const start = await pagePoint(page, 800, 400);
    const end = await pagePoint(page, 100, 100);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => cameraView(page)).toEqual({ x: 1536 - 960, y: 864 - 540 });
    expect(before).not.toEqual({ x: 1536 - 960, y: 864 - 540 });
  });

  // These two wait for things many seconds of game time into a wave: the
  // heroes' walk, then a brood mother's first egg; the Lord, who comes out
  // ten seconds after the last wave starts. A slow build machine plays game
  // time several times slower than a desk, so they get three times as long.
  const EVENT_TIMEOUT = 75_000;

  test('shield bearers shield the enemies round them, and brood mothers lay spiderlings', async ({ page }) => {
    test.slow();
    await openMap(page, 'abyss_heart');
    // Every hero is sent up past the fork, off every road, the way a player
    // would order it, so nothing holds the brood mother back; then the wave
    // waits until they are there, in game time.
    const spots = [700, 740, 800, 840].map((x) => ({ x, y: 120 }));
    await page.evaluate((targets) => {
      const scene = (window as any).__game.scene.getScene('game');
      scene.game_.heroes.forEach((hero: any, index: number) =>
        scene.issue({ type: 'moveHero', heroId: hero.id, x: targets[index].x, y: targets[index].y }),
      );
    }, spots);
    await expect
      .poll(
        () =>
          page.evaluate(
            (targets) =>
              (window as any).__game.scene
                .getScene('game')
                .game_.heroes.every((hero: any, index: number) => Math.hypot(hero.x - targets[index].x, hero.y - targets[index].y) < 4),
            spots,
          ),
        { timeout: EVENT_TIMEOUT, message: 'the heroes up past the fork' },
      )
      .toBe(true);
    await startWave(page, 13);
    // Checked on every frame: a shield may be broken soon after it is given.
    const shieldedOrSpider = (wanted: 'shield' | 'spiderling') =>
      page.waitForFunction(
        (kind) =>
          (window as any).__game.scene
            .getScene('game')
            .game_.enemies.some((e: any) => (kind === 'shield' ? (e.shield ?? 0) > 0 : e.type === 'spiderling')),
        wanted,
        { polling: 'raf', timeout: EVENT_TIMEOUT },
      );
    await shieldedOrSpider('shield');
    await shieldedOrSpider('spiderling');
  });

  test('the Lord of the Portal comes out on the last wave', async ({ page }) => {
    test.slow();
    await openMap(page, 'abyss_heart');
    await startWave(page, 50);
    await expectEnemy(page, 'portal_lord', EVENT_TIMEOUT);
  });
});

test.describe('six towers with a finger', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('the sixth option of the menu can be tapped', async ({ page }) => {
    await openMap(page, 'cursed_dunes');
    await giveGold(page, 5000);
    const spot = await slotPosition(page, 1);
    await page.evaluate((at) => (window as any).__game.scene.getScene('game').centerOn(at), spot);
    const view = await cameraView(page);
    const at = await pagePoint(page, spot.x - view.x, spot.y - view.y);
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBe(6);
    const option = await page.evaluate(() => {
      const scene: any = (window as any).__game.scene.getScene('game');
      const { x, y } = scene.towerMenu.entries[5].text.getCenter();
      return { x: x - scene.cameras.main.worldView.x, y: y - scene.cameras.main.worldView.y };
    });
    const target = await pagePoint(page, option.x, option.y);
    await page.touchscreen.tap(target.x, target.y);
    await expect.poll(async () => (await towerOn(page, 1))?.type, SLOW).toBe('seismic');
  });
});

test.describe('Ciudadela Caída with a finger', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('a swipe pans the view and a tap still picks a hero', async ({ page }) => {
    await openMap(page, 'fallen_citadel');
    const before = await cameraView(page);
    const start = await pagePoint(page, 600, 300);
    const end = await pagePoint(page, 450, 300);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (let i = 1; i <= 8; i++) {
      const x = start.x + ((end.x - start.x) * i) / 8;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: start.y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await expect.poll(async () => Math.abs((await cameraView(page)).x - (before.x + 150))).toBeLessThanOrEqual(2);

    const view = await cameraView(page);
    const mage = await heroSpot(page, 3);
    const at = await pagePoint(page, mage.x - view.x, mage.y - view.y);
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(async () => (await snapshot(page)).selectedHeroId).toBe(3);
  });
});

test('a third level tower on a new map offers its branches, with nothing turned on by hand', async ({ page }) => {
  await openMap(page, 'fortress');
  await giveGold(page, 5000);
  const openSlotMenu = async () => {
    await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBe(0);
    await clickSlot(page, 1);
    await expect.poll(async () => (await snapshot(page)).menu.length, SLOW).toBeGreaterThan(0);
  };
  await openSlotMenu();
  await clickMenuOption(page, 'Arquería');
  await expect.poll(async () => (await towerOn(page, 1))?.type, SLOW).toBe('archery');
  for (const level of [1, 2]) {
    await openSlotMenu();
    await clickMenuOption(page, 'Mejorar');
    await expect.poll(async () => (await towerOn(page, 1))?.level, SLOW).toBe(level);
  }

  const [ballesta, lluvia] = await branchesOf(page, 'archery');
  await openSlotMenu();
  const menu = (await snapshot(page)).menu;
  expect(menu.some((label) => label.startsWith(ballesta.name))).toBe(true);
  expect(menu.some((label) => label.startsWith(lluvia.name))).toBe(true);

  await clickMenuOption(page, lluvia.name);
  await expect.poll(async () => (await towerOn(page, 1))?.branch, SLOW).toBe(lluvia.id);
});
