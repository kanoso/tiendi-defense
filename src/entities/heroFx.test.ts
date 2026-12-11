import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import {
  FX_SHEETS,
  fxFrame,
  fxFrameName,
  fxPosition,
  fxSpawns,
  heroAbilityFx,
  heroShotBolt,
  heroShotFx,
  enemyDeathFx,
  CANNON_BLAST_RADIUS,
  SHOT_BOLT_TICKS,
  towerShotFx,
  towerShotSpawns,
  shotBoltAlpha,
  SPLASH_RING_TICKS,
  towerSplashRing,
  towerShotLine,
  towerShotRingOnly,
  CHAIN_LINE_TICKS,
  chainLineAlpha,
  fxAlpha,
  fxCrop,
  type FxName,
  type FxSpawn,
  type FxUse,
} from './heroFx';
import { FOOT_DROP } from './units';

const HERO_TYPES = ['warrior', 'archer', 'mage', 'support'];

const names = (uses: readonly FxUse[]) => uses.map((use) => use.name);

describe('fxFrame', () => {
  const burst = { frames: 10 };

  it('starts on the first frame and ends on the last one', () => {
    expect(fxFrame(burst, 40, 0)).toBe(0);
    expect(fxFrame(burst, 40, 39)).toBe(9);
  });

  it('spreads the frames evenly over the ticks the effect lasts', () => {
    expect([0, 4, 8, 20, 36].map((age) => fxFrame(burst, 40, age))).toEqual([0, 1, 2, 5, 9]);
  });

  it('is done once its ticks are over, and not shown before it starts', () => {
    expect(fxFrame(burst, 40, 40)).toBeNull();
    expect(fxFrame(burst, 40, 140)).toBeNull();
    expect(fxFrame(burst, 40, -1)).toBeNull();
  });

  it('holds its frame while the game tick does not advance', () => {
    // Frames follow game ticks, so a paused game holds still and double speed plays twice as fast.
    expect(fxFrame(burst, 40, 13)).toBe(fxFrame(burst, 40, 13));
  });
});

describe('fxFrameName', () => {
  it('names frames the way the exported atlas does', () => {
    expect(fxFrameName('meteor', 7)).toBe('meteor 7');
  });
});

describe('hero effects', () => {
  it("plays the mage's burst on what he hits, with a bolt back to him", () => {
    expect(heroShotFx('mage')).toMatchObject([{ name: 'mana-burst', at: 'spot' }]);
    expect(heroShotBolt('mage')).toBe(true);
    expect(names(heroAbilityFx('mage', 0))).toEqual(['meteor']);
    expect(names(heroAbilityFx('mage', 1))).toEqual(['lightning-strike']);
  });

  it("swings the warrior's sword at what he fights; his abilities burst around him", () => {
    expect(heroShotFx('warrior')).toMatchObject([{ name: 'sword-slash', at: 'swing' }]);
    expect(heroAbilityFx('warrior', 0)).toMatchObject([{ name: 'ground-slam', at: 'hero' }]);
    expect(heroAbilityFx('warrior', 1)).toMatchObject([{ name: 'healing-bloom', at: 'hero' }]);
  });

  it("flies the archer's arrows: one per shot, a ring of them for the volley, one through the target for the piercing shot", () => {
    expect(heroShotFx('archer')).toMatchObject([{ name: 'arrow', at: 'fly' }]);
    expect(heroAbilityFx('archer', 0)).toMatchObject([{ name: 'arrow', at: 'fan' }]);
    const [arrow, hit] = heroAbilityFx('archer', 1);
    expect(arrow).toMatchObject({ name: 'arrow', at: 'fly' });
    expect(arrow.overshoot).toBeGreaterThan(0);
    // The hit flashes when the arrow reaches the target, not when it leaves the bow.
    expect(hit).toMatchObject({ name: 'crit-hit', at: 'spot' });
    expect(hit.delayTicks).toBeGreaterThan(0);
    expect(hit.delayTicks).toBeLessThan(arrow.ticks);
  });

  it("flies the support's ice lances; his abilities burst on the spot he picks", () => {
    expect(heroShotFx('support')).toMatchObject([{ name: 'ice-lance', at: 'fly' }]);
    expect(heroAbilityFx('support', 0)).toMatchObject([{ name: 'snowflake-burst', at: 'spot' }]);
    expect(heroAbilityFx('support', 1)).toMatchObject([{ name: 'frost-nova', at: 'spot' }]);
  });

  it('only the mage needs a bolt: the others are seen leaving the hero', () => {
    for (const type of ['warrior', 'archer', 'support']) expect(heroShotBolt(type)).toBe(false);
  });

  it('has nothing for unknown heroes or abilities, which are left to the drawn effects', () => {
    expect(heroShotFx('dragon')).toEqual([]);
    expect(heroShotBolt('dragon')).toBe(false);
    expect(heroAbilityFx('dragon', 0)).toEqual([]);
    expect(heroAbilityFx('mage', 2)).toEqual([]);
  });

  it.each(HERO_TYPES)("finishes the %s's attack effect before the next attack", (type) => {
    const interval = sharedRules.heroTypes[type].attackIntervalTicks;
    for (const use of heroShotFx(type)) {
      expect((use.delayTicks ?? 0) + use.ticks).toBeLessThanOrEqual(interval);
    }
  });
});

describe('tower effects', () => {
  const towerTypes = sharedRules.towerTypes;

  it.each([
    ['archery', null, 'arrow', 'fly'],
    ['archery', 'ballesta', 'arrow', 'fly'],
    ['archery', 'lluvia', 'arrow', 'fly'],
    ['cannon', null, 'blunt-hit', 'spot'],
    ['cannon', 'mortero', 'blunt-hit', 'spot'],
    ['cannon', 'bombarda', 'blunt-hit', 'spot'],
    ['ice', null, 'ice-lance', 'fly'],
    ['ice', 'escarcha', 'ice-lance', 'fly'],
    ['arcane', null, 'plasma-shot', 'fly'],
    ['arcane', 'rayo', 'zap-hit', 'chain'],
    ['arcane', 'desintegrar', 'arcane-beam', 'beam'],
  ])('plays the %s tower (branch %s) as %s', (type, branch, name, at) => {
    expect(towerShotFx(type, branch)).toMatchObject([{ name, at }]);
  });

  it('plays nothing for a tower it does not know', () => {
    expect(towerShotFx('catapult', null)).toEqual([]);
  });

  it('keeps the drawn chain under Rayo only: a sprite cannot bend from one enemy to the next', () => {
    expect(towerShotLine('arcane', 'rayo')).toBe(true);
    expect(towerShotLine('arcane', null)).toBe(false);
    expect(towerShotLine('arcane', 'desintegrar')).toBe(false);
    expect(towerShotLine('ice', 'ventisca')).toBe(false);
  });

  it('shows Ventisca by the ring of the area it slows alone: no sprite, no drawn shot', () => {
    expect(towerShotFx('ice', 'ventisca')).toEqual([]);
    expect(towerShotRingOnly('ice', 'ventisca')).toBe(true);
    expect(towerShotRingOnly('ice', null)).toBe(false);
    expect(towerShotRingOnly('ice', 'escarcha')).toBe(false);
    expect(towerShotRingOnly('cannon', 'mortero')).toBe(false);
  });

  it('ends each looping branch effect before the tower shoots again, fading it in and out', () => {
    for (const [type, branch] of [['arcane', 'desintegrar']] as const) {
      const fastest = Math.min(...towerTypes[type].branches!.find((b) => b.id === branch)!.levels.map((l) => l.attackIntervalTicks));
      for (const use of towerShotFx(type, branch)) {
        expect(use.ticks).toBeLessThanOrEqual(fastest);
        expect(use.fadeTicks ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it('plays every other branch as a sprite: none is forgotten', () => {
    // Every branch is played as a sprite or shown by its ring alone: none forgotten.
    const all = Object.entries(towerTypes).flatMap(([type, tower]) =>
      (tower.branches ?? []).map((b) => [type, b.id] as const),
    );
    const left = all
      .filter(([type, branch]) => towerShotFx(type, branch).length === 0 && !towerShotRingOnly(type, branch))
      .map(([, branch]) => branch);
    expect(left).toEqual([]);
  });

  it('keeps the cannon blast inside the smallest splash a cannon has', () => {
    const smallest = Math.min(...towerTypes.cannon.levels.map((level) => level.splashRadius));
    expect(smallest).toBeGreaterThanOrEqual(CANNON_BLAST_RADIUS);
  });

  it('plays one shot for each enemy struck directly, or one at the spot shot', () => {
    const arrow = towerShotFx('archery', 'lluvia');
    const origin = { x: 0, y: 0 };
    const volley = towerShotSpawns(arrow, origin, {
      x: 10,
      y: 0,
      struck: [
        { id: 1, x: 10, y: 0 },
        { id: 2, x: 0, y: 20 },
        { id: 3, x: -30, y: 0 },
      ],
    });
    expect(volley.map((spawn) => [spawn.toX, spawn.toY])).toEqual([
      [10, 0],
      [0, 20],
      [-30, 0],
    ]);
    const single = towerShotSpawns(arrow, origin, { x: 40, y: 40 });
    expect(single).toHaveLength(1);
    expect(single[0]).toMatchObject({ x: 0, y: 0, toX: 40, toY: 40 });
  });

  it('strikes each enemy of a chain from the one before it, the first from the tower', () => {
    const zap = towerShotFx('arcane', 'rayo');
    const spawns = towerShotSpawns(zap, { x: 0, y: 0 }, {
      x: 50,
      y: 0,
      struck: [
        { id: 1, x: 50, y: 0 },
        { id: 2, x: 50, y: 60 },
        { id: 3, x: 0, y: 60 },
      ],
    });
    const { pivotX, pivotY } = FX_SHEETS['zap-hit'];
    expect(spawns.map((s) => [s.x, s.y, s.toX, s.toY])).toEqual([
      [50, 0, 50, 0],
      [50, 60, 50, 60],
      [0, 60, 0, 60],
    ]);
    expect(spawns.map((s) => s.angle)).toEqual([0, Math.PI / 2, Math.PI]);
    expect(spawns.every((s) => s.originX === pivotX && s.originY === pivotY)).toBe(true);
    // Pointing left it is mirrored, so its branches still fork the same way up.
    expect(spawns.map((s) => s.mirror)).toEqual([false, false, true]);
  });

  it('fires the beam from the tower to the spot shot, as long as the gap between them', () => {
    const beam = towerShotFx('arcane', 'desintegrar');
    const [spawn] = towerShotSpawns(beam, { x: 10, y: 20 }, { x: 40, y: 60 });
    const { tipX, tipY } = FX_SHEETS['arcane-beam'];
    expect(spawn).toMatchObject({ x: 40, y: 60, toX: 40, toY: 60, length: 50, originX: tipX, originY: tipY });
    expect(spawn.angle).toBeCloseTo(Math.atan2(40, 30));
  });
});

describe('towerSplashRing', () => {
  const cannon = sharedRules.towerTypes.cannon;
  const cannonLevels = [
    ...cannon.levels.map((level) => [null, level] as const),
    ...(cannon.branches ?? []).flatMap((b) => b.levels.map((level) => [b.id, level] as const)),
  ];

  it.each(cannonLevels)('rings the real splash of cannon %s', (_branch, level) => {
    expect(level.splashRadius).toBeGreaterThan(0);
    expect(towerSplashRing('cannon', level.splashRadius, 0)?.radius).toBe(level.splashRadius);
  });

  it('covers both cannon branches, Mortero and Bombarda', () => {
    expect((cannon.branches ?? []).map((b) => b.id).sort()).toEqual(['bombarda', 'mortero']);
  });

  it.each(
    sharedRules.towerTypes.ice.branches!.find((b) => b.id === 'ventisca')!.levels.map((level) => [level.splashRadius]),
  )('rings the real slow area of Ventisca (%s)', (radius) => {
    expect(radius).toBeGreaterThan(0);
    expect(towerSplashRing('ice', radius, 0)?.radius).toBe(radius);
  });

  it('rings no other tower and no shot without splash', () => {
    expect(towerSplashRing('archery', 40, 0)).toBeNull();
    expect(towerSplashRing('ice', 0, 0)).toBeNull();
    expect(towerSplashRing('arcane', 40, 0)).toBeNull();
    expect(towerSplashRing('cannon', 0, 0)).toBeNull();
  });

  it('fades out by itself, staying faint', () => {
    const alphas = Array.from({ length: SPLASH_RING_TICKS }, (_, age) => towerSplashRing('cannon', 50, age)!.alpha);
    expect(Math.max(...alphas)).toBeLessThanOrEqual(0.25);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeLessThan(alphas[i - 1]);
    expect(towerSplashRing('cannon', 50, SPLASH_RING_TICKS)).toBeNull();
    expect(towerSplashRing('cannon', 50, -1)).toBeNull();
  });

  it('is gone before the fastest ringed tower shoots again, so rings never pile up', () => {
    const ventisca = sharedRules.towerTypes.ice.branches!.find((b) => b.id === 'ventisca')!.levels;
    const fastest = Math.min(...[...cannonLevels.map(([, level]) => level), ...ventisca].map((l) => l.attackIntervalTicks));
    expect(SPLASH_RING_TICKS).toBeLessThan(fastest);
  });
});

describe('chainLineAlpha', () => {
  const rayo = sharedRules.towerTypes.arcane.branches!.find((b) => b.id === 'rayo')!.levels;

  it('stays as long as most of the zaps on the enemies it jumped to', () => {
    const zap = towerShotFx('arcane', 'rayo')[0];
    expect(CHAIN_LINE_TICKS).toBeGreaterThanOrEqual(30);
    expect(CHAIN_LINE_TICKS).toBeLessThanOrEqual(zap.ticks);
  });

  it('is fully shown at first and fades out at the end, following ticks', () => {
    const alphas = Array.from({ length: CHAIN_LINE_TICKS }, (_, age) => chainLineAlpha(age));
    expect(alphas[0]).toBe(1);
    expect(alphas[Math.floor(CHAIN_LINE_TICKS / 2)]).toBe(1);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeLessThanOrEqual(alphas[i - 1]);
    expect(alphas[CHAIN_LINE_TICKS - 1]).toBeLessThan(0.2);
    expect(chainLineAlpha(CHAIN_LINE_TICKS)).toBe(0);
    expect(chainLineAlpha(-1)).toBe(0);
  });

  it('is gone well before the fastest Rayo shoots again, so chains never pile up', () => {
    const fastest = Math.min(...rayo.map((level) => level.attackIntervalTicks));
    expect(CHAIN_LINE_TICKS * 2).toBeLessThanOrEqual(fastest);
  });
});

describe('fxAlpha', () => {
  const spawn = (fadeTicks: number) => ({ ticks: 40, fadeTicks });

  it('is fully shown all along when it does not fade', () => {
    expect([0, 20, 39].map((age) => fxAlpha(spawn(0), age))).toEqual([1, 1, 1]);
  });

  it('fades in at the start and out at the end, following ticks', () => {
    const alphas = Array.from({ length: 40 }, (_, age) => fxAlpha(spawn(10), age));
    expect(alphas[0]).toBeGreaterThan(0);
    expect(alphas[0]).toBeLessThan(0.2);
    expect(alphas[20]).toBe(1);
    expect(alphas[39]).toBeLessThan(0.2);
    for (let i = 1; i <= 10; i++) expect(alphas[i]).toBeGreaterThanOrEqual(alphas[i - 1]);
    for (let i = 31; i < 40; i++) expect(alphas[i]).toBeLessThan(alphas[i - 1]);
    expect(Math.max(...alphas)).toBeLessThanOrEqual(1);
  });
});

describe('fxCrop', () => {
  const sheet = FX_SHEETS['arcane-beam'];
  const at = (length?: number) => ({ name: 'arcane-beam' as const, length });

  it('shows the whole frame when the effect has no length', () => {
    expect(fxCrop(at(undefined))).toBeNull();
  });

  it('cuts the beam off behind its end, at its length', () => {
    expect(fxCrop(at(60))).toEqual({ x: sheet.tipX - 60, y: 0, width: sheet.frameWidth - sheet.tipX + 60, height: sheet.frameHeight });
  });

  it('never cuts past the start of the frame', () => {
    expect(fxCrop(at(10_000))?.x).toBe(0);
  });

  it('is long enough for the farthest Desintegrar shot', () => {
    const levels = sharedRules.towerTypes.arcane.branches!.find((b) => b.id === 'desintegrar')!.levels;
    expect(sheet.tipX).toBeGreaterThanOrEqual(Math.max(...levels.map((l) => l.range)));
  });
});

describe('enemy deaths', () => {
  it('puffs every enemy away, and the boss goes up in something bigger', () => {
    for (const type of Object.keys(sharedRules.enemyTypes)) {
      const expected = type === 'boss' ? 'dark-explosion' : 'poof';
      expect(enemyDeathFx(type)).toMatchObject([{ name: expected, at: 'spot' }]);
    }
  });

  it('keeps the everyday puff short: many enemies die at once', () => {
    const [poof] = enemyDeathFx('soldier');
    expect(poof.ticks).toBeLessThanOrEqual(60);
  });
});

describe('fxSpawns', () => {
  const sheetUse = (use: Partial<FxUse>): FxUse => ({ name: 'arrow', ticks: 10, at: 'spot', ...use });
  const action = { fromX: 100, fromY: 200, x: 160, y: 120, radius: 50 };

  it('plays a spot effect where the action landed, unturned, by its pivot', () => {
    const { pivotX, pivotY } = FX_SHEETS.meteor;
    expect(fxSpawns([sheetUse({ at: 'spot', name: 'meteor', ticks: 99 })], action)).toEqual<FxSpawn[]>([
      {
        name: 'meteor',
        ticks: 99,
        delayTicks: 0,
        x: 160,
        y: 120,
        toX: 160,
        toY: 120,
        originX: pivotX,
        originY: pivotY,
        angle: 0,
        mirror: false,
        fadeTicks: 0,
      },
    ]);
  });

  it("plays a hero effect at the hero's feet, unturned", () => {
    const [burst] = fxSpawns([sheetUse({ at: 'hero', name: 'ground-slam' })], action);
    expect(burst).toMatchObject({ x: 100, y: 200 + FOOT_DROP, toX: 100, toY: 200 + FOOT_DROP, angle: 0, mirror: false });
    expect(burst).toMatchObject({ originX: FX_SHEETS['ground-slam'].pivotX, originY: FX_SHEETS['ground-slam'].pivotY });
  });

  describe('a swing', () => {
    const swing = (x: number, y: number) =>
      fxSpawns([sheetUse({ at: 'swing', name: 'sword-slash' })], { fromX: 100, fromY: 200, x, y, radius: 0 })[0];

    it("turns round the middle of the swinger's body, placed on the hero", () => {
      const { bodyX, bodyY } = FX_SHEETS['sword-slash'];
      expect(swing(150, 200)).toMatchObject({ x: 100, y: 200, toX: 100, toY: 200, originX: bodyX, originY: bodyY });
    });

    it('points at what the hero fights, wherever it is', () => {
      expect(swing(150, 200).angle).toBeCloseTo(0);
      expect(swing(100, 150).angle).toBeCloseTo(-Math.PI / 2);
      expect(swing(100, 250).angle).toBeCloseTo(Math.PI / 2);
      expect(swing(150, 150).angle).toBeCloseTo(-Math.PI / 4);
    });

    it('is mirrored when it points left, so the blade still arcs over the top', () => {
      expect(swing(150, 200).mirror).toBe(false);
      expect(swing(100, 150).mirror).toBe(false);
      expect(swing(50, 200).mirror).toBe(true);
      expect(swing(60, 150).mirror).toBe(true);
    });
  });

  it('flies a projectile from the hero to the spot, pointing the way it flies', () => {
    const [arrow] = fxSpawns([sheetUse({ at: 'fly' })], { fromX: 0, fromY: 0, x: 0, y: 80, radius: 0 });
    expect(arrow).toMatchObject({ x: 0, y: 0, toX: 0, toY: 80 });
    expect(arrow.angle).toBeCloseTo(Math.PI / 2);
  });

  it('flies an overshooting projectile on past the spot, the same way', () => {
    const [arrow] = fxSpawns([sheetUse({ at: 'fly', overshoot: 30 })], { fromX: 0, fromY: 0, x: 40, y: 0, radius: 0 });
    expect(arrow.toX).toBeCloseTo(70);
    expect(arrow.toY).toBeCloseTo(0);
  });

  it('fans projectiles out from the hero in every direction, as far as the action reaches', () => {
    const spawns = fxSpawns([sheetUse({ at: 'fan', count: 6 })], action);
    expect(spawns).toHaveLength(6);
    const angles = new Set(spawns.map((spawn) => spawn.angle.toFixed(3)));
    expect(angles.size).toBe(6);
    for (const spawn of spawns) {
      expect(spawn).toMatchObject({ x: 100, y: 200 });
      expect(Math.hypot(spawn.toX - 100, spawn.toY - 200)).toBeCloseTo(50);
      expect(Math.atan2(spawn.toY - 200, spawn.toX - 100)).toBeCloseTo(Math.atan2(Math.sin(spawn.angle), Math.cos(spawn.angle)));
    }
  });

  it('keeps each use in order, with its own delay', () => {
    const spawns = fxSpawns([sheetUse({ at: 'fly' }), sheetUse({ name: 'crit-hit', delayTicks: 4 })], action);
    expect(spawns.map((spawn) => [spawn.name, spawn.delayTicks])).toEqual([
      ['arrow', 0],
      ['crit-hit', 4],
    ]);
  });
});

describe('fxPosition', () => {
  const flight: FxSpawn = {
    name: 'arrow',
    ticks: 10,
    delayTicks: 0,
    x: 0,
    y: 0,
    toX: 100,
    toY: 50,
    originX: 0,
    originY: 0,
    angle: 0,
    mirror: false,
    fadeTicks: 0,
  };

  it('moves from where the effect starts to where it ends over its ticks', () => {
    expect(fxPosition(flight, 0)).toEqual({ x: 0, y: 0 });
    expect(fxPosition(flight, 5)).toEqual({ x: 50, y: 25 });
    expect(fxPosition(flight, 10)).toEqual({ x: 100, y: 50 });
  });

  it('stays put before it starts and after it ends', () => {
    expect(fxPosition(flight, -3)).toEqual({ x: 0, y: 0 });
    expect(fxPosition(flight, 30)).toEqual({ x: 100, y: 50 });
  });
});

describe('shotBoltAlpha', () => {
  it('shows the bolt at full strength the tick it is fired', () => {
    expect(shotBoltAlpha(0)).toBe(1);
  });

  it('fades the bolt out over its ticks, then hides it', () => {
    const half = shotBoltAlpha(SHOT_BOLT_TICKS / 2);
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS - 1)).toBeGreaterThan(0);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS)).toBe(0);
    expect(shotBoltAlpha(SHOT_BOLT_TICKS + 50)).toBe(0);
    expect(shotBoltAlpha(-1)).toBe(0);
  });

  it('only ever fades, never flares back up', () => {
    const alphas = Array.from({ length: SHOT_BOLT_TICKS + 1 }, (_, age) => shotBoltAlpha(age));
    for (let age = 1; age < alphas.length; age++) expect(alphas[age]).toBeLessThan(alphas[age - 1]);
  });

  it('is gone well before the mage attacks again', () => {
    expect(SHOT_BOLT_TICKS).toBeLessThan(sharedRules.heroTypes.mage.attackIntervalTicks);
  });
});

describe('FX_SHEETS', () => {
  it.each(Object.keys(FX_SHEETS) as FxName[])('matches the exported %s atlas', (name) => {
    const json = JSON.parse(readFileSync(`public/assets/fx/${name}.json`, 'utf8'));
    const meta = json.meta.pixelfx;
    const sheet = FX_SHEETS[name];
    expect(json.frames).toHaveLength(sheet.frames);
    expect(meta.frames).toBe(sheet.frames);
    expect(meta.frameSize).toEqual([sheet.frameWidth, sheet.frameHeight]);
    expect(meta.pivot).toEqual([sheet.pivotX, sheet.pivotY]);
    expect(json.frames[sheet.frames - 1].filename).toBe(fxFrameName(name, sheet.frames - 1));
  });

  it('keeps every atlas inside the 4096 px a texture may have', () => {
    for (const name of Object.keys(FX_SHEETS)) {
      const { size } = JSON.parse(readFileSync(`public/assets/fx/${name}.json`, 'utf8')).meta;
      expect(Math.max(size.w, size.h)).toBeLessThanOrEqual(4096);
    }
  });

  it('is used by some hero, tower or enemy, so no sheet is loaded for nothing', () => {
    const towers = Object.entries(sharedRules.towerTypes).flatMap(([type, tower]) => [
      ...names(towerShotFx(type, null)),
      ...(tower.branches ?? []).flatMap((branch) => names(towerShotFx(type, branch.id))),
    ]);
    const enemies = Object.keys(sharedRules.enemyTypes).flatMap((type) => names(enemyDeathFx(type)));
    const used = new Set([
      ...HERO_TYPES.flatMap((type) => [
        ...names(heroShotFx(type)),
        ...[0, 1].flatMap((ability) => names(heroAbilityFx(type, ability))),
      ]),
      ...towers,
      ...enemies,
    ]);
    expect([...used].sort()).toEqual(Object.keys(FX_SHEETS).sort());
  });
});
