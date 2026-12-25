import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sharedRules } from '../data/rules';
import {
  FX_SHEETS,
  fxFrame,
  fxFrameName,
  fxPosition,
  fxSpawns,
  bossArrivalFx,
  towerUpgradeFx,
  towerUpgradeSpawns,
  heroAbilityFx,
  heroHealFx,
  heroHealSpawns,
  heroShotBolt,
  heroShotFx,
  enemyDeathFx,
  plainDeathFx,
  isShowyDeath,
  MAX_SHOWY_DEATHS,
  fireImpactTicks,
  METEOR_IMPACT_TICKS,
  coinHopSpawns,
  COIN_HOP_TICKS,
  heroBlockFx,
  HERO_BLOCK_GAP_TICKS,
  heroLevelUpFx,
  heroRespawnFx,
  MAX_COINS,
  CANNON_BLAST_RADIUS,
  SHOT_BOLT_TICKS,
  towerShotFx,
  towerShotSpawns,
  shotBoltAlpha,
  SPLASH_RING_TICKS,
  towerSplashRing,
  towerShotLanding,
  towerShotShadows,
  lobHeight,
  lobShadow,
  towerShotLine,
  towerShotDrawn,
  towerShotRingOnly,
  CHAIN_LINE_TICKS,
  chainLineAlpha,
  fxAlpha,
  fxCrop,
  type FxName,
  type FxSpawn,
  type FxUse,
} from './heroFx';
import { CRITTER_LOOK } from './critters';
import { STATUS_FX } from './statusFx';
import { TOWER_FOOT } from './styles';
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
    ['cannon', null, 'cannonball', 'lob'],
    ['cannon', 'mortero', 'cannonball', 'lob'],
    ['cannon', 'bombarda', 'cannonball', 'lob'],
    ['ice', null, 'ice-lance', 'fly'],
    ['ice', 'escarcha', 'ice-lance', 'fly'],
    ['arcane', null, 'plasma-shot', 'fly'],
    ['arcane', 'rayo', 'zap-hit', 'chain'],
    ['arcane', 'desintegrar', 'arcane-beam', 'beam'],
  ])('plays the %s tower (branch %s) as %s', (type, branch, name, at) => {
    expect(towerShotFx(type, branch)[0]).toMatchObject({ name, at });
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
    // Every branch is played as a sprite, shown by its ring alone, or drawn whole: none forgotten.
    const all = Object.entries(towerTypes).flatMap(([type, tower]) =>
      (tower.branches ?? []).map((b) => [type, b.id] as const),
    );
    const left = all
      .filter(([type, branch]) => towerShotFx(type, branch).length === 0 && !towerShotRingOnly(type, branch) && !towerShotDrawn(type))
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

describe('cannon shots', () => {
  const cannon = sharedRules.towerTypes.cannon;
  const branches = [null, 'mortero', 'bombarda'] as const;
  const intervals = (branch: string | null) =>
    (branch === null ? cannon.levels : cannon.branches!.find((b) => b.id === branch)!.levels).map(
      (level) => level.attackIntervalTicks,
    );
  const ball = (branch: string | null) => towerShotFx('cannon', branch).find((use) => use.at === 'lob')!;
  const blast = (branch: string | null) => towerShotFx('cannon', branch).find((use) => use.name === 'cannon-blast')!;

  it.each(branches)('lobs a ball and blows up where it lands (branch %s)', (branch) => {
    expect(names(towerShotFx('cannon', branch))).toEqual(['cannonball', 'cannon-blast']);
    expect(blast(branch).at).toBe('spot');
    expect(blast(branch).delayTicks).toBe(ball(branch).ticks);
    expect(towerShotLanding('cannon', branch)).toBe(ball(branch).ticks);
  });

  it.each(branches)('flies briefly, since the damage is dealt when the tower fires (branch %s)', (branch) => {
    expect(ball(branch).ticks).toBeGreaterThanOrEqual(8);
    expect(ball(branch).ticks).toBeLessThanOrEqual(14);
  });

  it.each(branches)('is over before the tower fires again (branch %s)', (branch) => {
    const fastest = Math.min(...intervals(branch));
    expect(ball(branch).ticks + blast(branch).ticks).toBeLessThanOrEqual(fastest);
  });

  it('lobs the mortar highest and the fast Bombarda lowest', () => {
    const peak = (branch: string | null) => ball(branch).arc!;
    expect(peak('mortero')).toBeGreaterThan(peak(null));
    expect(peak(null)).toBeGreaterThan(peak('bombarda'));
    expect(ball('mortero').ticks).toBeGreaterThan(ball('bombarda').ticks);
  });

  it('goes up off the tower and comes down on the spot', () => {
    const lob = { arc: 30, lift: 10 };
    expect(lobHeight(lob, 0)).toBe(10);
    expect(lobHeight(lob, 1)).toBe(0);
    expect(lobHeight(lob, 0.5)).toBe(5 + 30);
    expect(lobHeight(lob, 0.4)).toBeGreaterThan(lobHeight(lob, 0.1));
    expect(lobHeight(lob, 0.9)).toBeLessThan(lobHeight(lob, 0.6));
    expect(lobHeight(lob, -1)).toBe(10);
    expect(lobHeight(lob, 2)).toBe(0);
  });

  it('draws the ball above its path and on the spot when it lands', () => {
    const [spawn] = towerShotSpawns(towerShotFx('cannon', null), { x: 0, y: 100 }, { x: 100, y: 100 });
    const { ticks } = spawn;
    const use = ball(null);
    expect(fxPosition(spawn, 0)).toEqual({ x: 0, y: 100 - use.lift! });
    expect(fxPosition(spawn, ticks / 2).x).toBeCloseTo(50);
    expect(fxPosition(spawn, ticks / 2).y).toBeLessThan(100 - use.arc!);
    expect(fxPosition(spawn, ticks)).toEqual({ x: 100, y: 100 });
  });

  it('casts a shadow that moves straight and grows and darkens as the ball comes down', () => {
    const lob = { ticks: 10, lob: { arc: 30, lift: 10 } };
    const top = lobShadow(lob, 5)!;
    const low = lobShadow(lob, 9)!;
    expect(low.width).toBeGreaterThan(top.width);
    expect(low.alpha).toBeGreaterThan(top.alpha);
    for (let age = 0; age < 10; age++) {
      const shadow = lobShadow(lob, age)!;
      expect(Number.isInteger(shadow.width)).toBe(true);
      expect(Number.isInteger(shadow.height)).toBe(true);
      expect(shadow.height).toBeLessThanOrEqual(shadow.width);
      expect(shadow.width).toBeLessThanOrEqual(FX_SHEETS.cannonball.frameWidth);
      expect(shadow.alpha).toBeLessThanOrEqual(0.5);
    }
    expect(lobShadow(lob, -1)).toBeNull();
    expect(lobShadow(lob, 10)).toBeNull();
  });

  it('places the shadow on the straight line from the tower to the spot', () => {
    const uses = towerShotFx('cannon', 'mortero');
    const flight = ball('mortero').ticks;
    const origin = { x: 0, y: 0 };
    const shot = { x: 80, y: 40 };
    const [first] = towerShotShadows(uses, origin, shot, 0);
    expect(first).toMatchObject({ x: 0, y: 0 });
    const [mid] = towerShotShadows(uses, origin, shot, flight / 2);
    expect(mid.x).toBeCloseTo(40);
    expect(mid.y).toBeCloseTo(20);
    expect(towerShotShadows(uses, origin, shot, flight)).toEqual([]);
    expect(towerShotShadows(towerShotFx('archery', null), origin, shot, 2)).toEqual([]);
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
    expect(towerSplashRing('cannon', _branch, level.splashRadius, towerShotLanding('cannon', _branch))?.radius).toBe(level.splashRadius);
  });

  it('covers both cannon branches, Mortero and Bombarda', () => {
    expect((cannon.branches ?? []).map((b) => b.id).sort()).toEqual(['bombarda', 'mortero']);
  });

  it.each(
    sharedRules.towerTypes.ice.branches!.find((b) => b.id === 'ventisca')!.levels.map((level) => [level.splashRadius]),
  )('rings the real slow area of Ventisca (%s)', (radius) => {
    expect(radius).toBeGreaterThan(0);
    expect(towerSplashRing('ice', 'ventisca', radius, 0)?.radius).toBe(radius);
  });

  it('rings no other tower and no shot without splash', () => {
    expect(towerSplashRing('archery', null, 40, 0)).toBeNull();
    expect(towerSplashRing('ice', 'ventisca', 0, 0)).toBeNull();
    expect(towerSplashRing('arcane', null, 40, 0)).toBeNull();
    expect(towerSplashRing('cannon', null, 0, 0)).toBeNull();
  });

  it('fades out by itself, staying faint', () => {
    const alphas = Array.from({ length: SPLASH_RING_TICKS }, (_, age) => towerSplashRing('ice', 'ventisca', 50, age)!.alpha);
    expect(Math.max(...alphas)).toBeLessThanOrEqual(0.25);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeLessThan(alphas[i - 1]);
    expect(towerSplashRing('ice', 'ventisca', 50, SPLASH_RING_TICKS)).toBeNull();
    expect(towerSplashRing('ice', 'ventisca', 50, -1)).toBeNull();
  });

  it('is gone before the ringed tower shoots again, so rings never pile up', () => {
    const ventisca = sharedRules.towerTypes.ice.branches!.find((b) => b.id === 'ventisca')!.levels;
    const ringed = [
      ...cannonLevels.map(([branch, level]) => ['cannon', branch, level] as const),
      ...ventisca.map((level) => ['ice', 'ventisca', level] as const),
    ];
    for (const [type, branch, level] of ringed) {
      expect(towerShotLanding(type, branch) + SPLASH_RING_TICKS).toBeLessThan(level.attackIntervalTicks);
    }
  });

  it('opens when the cannonball lands, not when it is fired', () => {
    for (const branch of [null, 'mortero', 'bombarda']) {
      const landing = towerShotLanding('cannon', branch);
      expect(landing).toBeGreaterThan(0);
      expect(towerSplashRing('cannon', branch, 50, landing - 1)).toBeNull();
      expect(towerSplashRing('cannon', branch, 50, landing)?.alpha).toBeCloseTo(0.22);
      expect(towerSplashRing('cannon', branch, 50, landing + SPLASH_RING_TICKS)).toBeNull();
    }
    expect(towerShotLanding('ice', 'ventisca')).toBe(0);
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
  it('puffs most enemies away, and the boss goes up in something bigger', () => {
    for (const type of ['soldier', 'runner', 'flyer', 'shaman', 'big_zombie', 'tiny_zombie', 'ogre']) {
      expect(enemyDeathFx(type)).toMatchObject([{ name: 'poof', at: 'spot' }]);
    }
    expect(enemyDeathFx('boss')).toMatchObject([{ name: 'dark-explosion', at: 'spot' }]);
  });

  it('gives the armored enemy a steel shatter and the skeleton a rising ghost', () => {
    expect(names(enemyDeathFx('armored'))).toEqual(['shatter-steel']);
    expect(names(enemyDeathFx('skeleton'))).toEqual(['soul-rise']);
  });

  it('shatters any enemy killed while frozen, and burns one killed by fire', () => {
    for (const type of ['soldier', 'armored', 'skeleton', 'flyer']) {
      expect(names(enemyDeathFx(type, 'frozen'))).toEqual(['shatter']);
      expect(names(enemyDeathFx(type, 'burn'))).toEqual(['burn']);
    }
  });

  it('keeps the boss its own blast however it dies', () => {
    expect(names(enemyDeathFx('boss', 'frozen'))).toEqual(['dark-explosion']);
    expect(names(enemyDeathFx('boss', 'burn'))).toEqual(['dark-explosion']);
  });

  it('keeps the everyday puff short: many enemies die at once', () => {
    const [poof] = enemyDeathFx('soldier');
    expect(poof.ticks).toBeLessThanOrEqual(60);
    expect(names(plainDeathFx())).toEqual(['poof']);
  });

  it('keeps the showy deaths short too, and counts only them against their cap', () => {
    for (const cause of ['frozen', 'burn', null] as const) {
      for (const type of ['soldier', 'armored', 'skeleton']) {
        for (const use of enemyDeathFx(type, cause)) {
          expect(use.ticks).toBeLessThanOrEqual(90);
          expect(isShowyDeath(use.name)).toBe(use.name !== 'poof');
        }
      }
    }
    expect(isShowyDeath('dark-explosion')).toBe(false);
    expect(MAX_SHOWY_DEATHS).toBeGreaterThan(0);
  });

  it('plays each death through all of its frames at no more than 30 a second', () => {
    for (const use of [...enemyDeathFx('armored'), ...enemyDeathFx('skeleton'), ...enemyDeathFx('soldier', 'frozen'), ...enemyDeathFx('soldier', 'burn')]) {
      expect(use.ticks).toBeGreaterThanOrEqual(FX_SHEETS[use.name].frames * 2);
    }
  });

  it('stays the size of a unit: the deaths of the everyday enemies are no wider than the puff', () => {
    for (const name of ['shatter', 'shatter-steel', 'soul-rise', 'burn'] as const) {
      expect(FX_SHEETS[name].frameWidth).toBeLessThanOrEqual(FX_SHEETS.poof.frameWidth);
    }
  });
});

describe('fire', () => {
  it('lands with the meteor\'s rock, a moment after the cast', () => {
    expect(fireImpactTicks(heroAbilityFx('mage', 0))).toBe(METEOR_IMPACT_TICKS);
    expect(METEOR_IMPACT_TICKS).toBeLessThan(heroAbilityFx('mage', 0)[0].ticks);
  });

  it('lands with a cannon\'s ball, for every cannon', () => {
    for (const branch of [null, 'mortero', 'bombarda']) {
      expect(fireImpactTicks(towerShotFx('cannon', branch))).toBe(towerShotLanding('cannon', branch));
    }
  });

  it('is in nothing else', () => {
    expect(fireImpactTicks(heroAbilityFx('mage', 1))).toBeNull();
    expect(fireImpactTicks(heroShotFx('mage'))).toBeNull();
    expect(fireImpactTicks(towerShotFx('archery', null))).toBeNull();
    expect(fireImpactTicks(towerShotFx('arcane', 'rayo'))).toBeNull();
  });
});

describe('coin hops', () => {
  const from = { x: 500, y: 400 };
  const to = { x: 200, y: 40 };

  it('hop from the feet of the enemy to the gold counter', () => {
    const [coin] = coinHopSpawns(from, to);
    expect(coin).toMatchObject({ name: 'coin', x: 500, y: 400, toX: 200, toY: 40, ticks: COIN_HOP_TICKS });
    expect(fxPosition(coin, 0)).toEqual({ x: 500, y: 400 });
    expect(fxPosition(coin, COIN_HOP_TICKS)).toEqual({ x: 200, y: 40 });
  });

  it('are thrown up over their straight path on the way', () => {
    const [coin] = coinHopSpawns(from, to);
    const half = fxPosition(coin, COIN_HOP_TICKS / 2);
    expect(half.y).toBeLessThan((from.y + to.y) / 2);
  });

  it('fade out as they reach the counter, and are quick and few', () => {
    const [coin] = coinHopSpawns(from, to);
    expect(fxAlpha(coin, COIN_HOP_TICKS - 1)).toBeLessThan(0.2);
    expect(COIN_HOP_TICKS).toBeLessThanOrEqual(60);
    expect(MAX_COINS).toBeLessThanOrEqual(8);
  });

  it('spin through every frame of the coin on the way', () => {
    const [coin] = coinHopSpawns(from, to);
    const frames = new Set(Array.from({ length: COIN_HOP_TICKS }, (_, age) => fxFrame(FX_SHEETS.coin, coin.ticks, age)));
    expect(frames.size).toBe(FX_SHEETS.coin.frames);
  });
});

describe('hero moments', () => {
  it('lights a column at the feet of a hero who comes back', () => {
    const [beam] = fxSpawns(heroRespawnFx(), { fromX: 300, fromY: 200, x: 300, y: 200, radius: 0 });
    expect(beam).toMatchObject({ name: 'respawn-beam', x: 300, y: 200 + FOOT_DROP, angle: 0 });
  });

  it('bursts feathers round the body of a hero going up a level, no wider than its reach', () => {
    const [burst] = fxSpawns(heroLevelUpFx(), { fromX: 300, fromY: 200, x: 300, y: 200, radius: 0 });
    expect(burst).toMatchObject({ name: 'feather-burst', x: 300, y: 200 });
    expect(FX_SHEETS['feather-burst'].frameWidth).toBeLessThanOrEqual(80);
    expect(burst.ticks).toBeLessThanOrEqual(90);
  });

  it('only gives a shield to the heroes who hold enemies back', () => {
    for (const [type, hero] of Object.entries(sharedRules.heroTypes)) {
      expect(heroBlockFx(type).length > 0, type).toBe(hero.blockCount > 0);
    }
    expect(names(heroBlockFx('warrior'))).toEqual(['shield-block']);
  });

  it('raises the shield at the feet, facing whoever struck, and always upright', () => {
    const right = fxSpawns(heroBlockFx('warrior'), { fromX: 300, fromY: 200, x: 330, y: 190, radius: 0 })[0];
    expect(right).toMatchObject({ x: 300, y: 200 + FOOT_DROP, angle: 0, mirror: false });
    const left = fxSpawns(heroBlockFx('warrior'), { fromX: 300, fromY: 200, x: 270, y: 230, radius: 0 })[0];
    // Half a turn and mirrored top to bottom is mirrored left to right: still upright.
    expect(left).toMatchObject({ x: 300, y: 200 + FOOT_DROP, angle: Math.PI, mirror: true });
  });

  it('is over before the next shield may rise', () => {
    expect(heroBlockFx('warrior')[0].ticks).toBeLessThanOrEqual(HERO_BLOCK_GAP_TICKS);
  });
});

describe('ally heals', () => {
  it('only the support heals, with a small burst', () => {
    expect(names(heroHealFx('support'))).toEqual(['heal-burst']);
    for (const type of ['warrior', 'archer', 'mage']) expect(heroHealFx(type)).toEqual([]);
  });

  it('is over before the next heal', () => {
    for (const use of heroHealFx('support')) {
      expect(use.ticks).toBeLessThan(sharedRules.heroTypes.support.healIntervalTicks);
    }
  });

  it('bursts round the healed ally\'s body, from its feet', () => {
    const [spawn] = heroHealSpawns('support', { x: 100, y: 200 });
    expect(spawn).toMatchObject({ name: 'heal-burst', x: 100, y: 200 + FOOT_DROP, toX: 100, toY: 200 + FOOT_DROP });
  });

  it('stays within a hero\'s reach of the ally', () => {
    const sheet = FX_SHEETS['heal-burst'];
    expect(Math.max(sheet.frameWidth, sheet.frameHeight)).toBeLessThanOrEqual(64);
  });
});

describe('boss arrival', () => {
  it('tears a rift open on the floor, long enough to be noticed', () => {
    expect(bossArrivalFx()).toMatchObject([{ name: 'spawn-portal', at: 'spot' }]);
    expect(bossArrivalFx()[0].ticks).toBeGreaterThanOrEqual(120);
  });
});

describe('tower upgrade', () => {
  it('raises a short burst of light from the foot of the tower', () => {
    expect(towerUpgradeFx()).toMatchObject([{ name: 'upgrade-burst', at: 'spot' }]);
    const { pivotX, pivotY } = FX_SHEETS['upgrade-burst'];
    expect(towerUpgradeSpawns({ x: 300, y: 200 })).toMatchObject([
      { name: 'upgrade-burst', x: 300, y: 200 + TOWER_FOOT, angle: 0, originX: pivotX, originY: pivotY },
    ]);
  });

  it('is over in about a second', () => {
    expect(towerUpgradeFx()[0].ticks).toBeLessThanOrEqual(75);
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
    const enemies = Object.keys(sharedRules.enemyTypes).flatMap((type) =>
      (['frozen', 'burn', null] as const).flatMap((cause) => names(enemyDeathFx(type, cause))),
    );
    const used = new Set([
      ...HERO_TYPES.flatMap((type) => [
        ...names(heroShotFx(type)),
        ...[0, 1].flatMap((ability) => names(heroAbilityFx(type, ability))),
      ]),
      ...towers,
      ...enemies,
      ...HERO_TYPES.flatMap((type) => names(heroHealFx(type))),
      ...names(bossArrivalFx()),
      ...names(towerUpgradeFx()),
      // The portals at the gates (see `entities/gates.ts`).
      'horde-portal',
      // A hero coming back, going up a level, and blocking a blow.
      ...names(heroRespawnFx()),
      ...names(heroLevelUpFx()),
      ...HERO_TYPES.flatMap((type) => names(heroBlockFx(type))),
      // The coin hopping to the gold counter from every kill.
      ...coinHopSpawns({ x: 0, y: 0 }, { x: 1, y: 1 }).map((spawn) => spawn.name),
      // The fireworks of a won game (see `victoryCelebration.ts`).
      'firework',
      // The creatures crossing the map (see `critters.ts`).
      ...Object.values(CRITTER_LOOK).map((look) => look.name),
      // The status overlays on the enemies (see `statusFx.ts`).
      ...Object.values(STATUS_FX).map((look) => look.name),
    ]);
    expect([...used].sort()).toEqual(Object.keys(FX_SHEETS).sort());
  });
});

describe('the Lord of the Portal', () => {
  it('goes in the dark blast of a boss, whatever killed him', () => {
    expect(enemyDeathFx('portal_lord')).toEqual(enemyDeathFx('boss'));
    expect(enemyDeathFx('portal_lord', 'frozen')).toEqual(enemyDeathFx('boss'));
  });
});
