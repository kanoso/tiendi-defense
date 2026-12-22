import { describe, expect, it } from 'vitest';
import { waveAt, type Level } from '../core/simulation';
import type { Wave } from '../core/waves';
import { pointAt } from '../core/path';
import { asEndless, endlessRules } from './endless';
import { playerLevel } from '../progress/savedGame';
import { DIFFICULTY_IDS } from './difficulty';
import { findMap, isKnownMap, MAP_IDS, MAPS } from './maps';
import { emptyProgress, isUnlocked, recordVictory, totalStars } from '../progress/progress';
import { GAME_HEIGHT, GAME_WIDTH, standardWaves } from './rules';

// The campaign: eight maps played in order. The first three are the original
// ones and stay as they were; the others bring the new enemies and branches,
// and the last two are worlds larger than the screen.

const NEW_ENEMIES = ['shaman', 'skeleton', 'big_zombie', 'ogre'];
/** The enemies the frozen pass brings in. The fallen citadel sends them too. */
const FROST_ENEMIES = ['ghost', 'berserker'];
/** The enemies only the fallen citadel sends, and what its necromancers raise. */
const CITADEL_ENEMIES = ['necromancer', 'saboteur'];
/** The enemies only the heart of the abyss sends, and what its brood mothers lay. */
const ABYSS_ENEMIES = ['shield_bearer', 'brood_mother'];

const sentBy = (waves: readonly Wave[]): Set<string> =>
  new Set(waves.flatMap((wave) => wave.map((group) => group.enemy)));

/** How many of an enemy each wave sends, by wave index. */
const countsOf = (waves: readonly Wave[], enemy: string): number[] =>
  waves.map((wave) => wave.filter((group) => group.enemy === enemy).reduce((sum, group) => sum + group.count, 0));

describe('the campaign', () => {
  it('plays eight maps in a fixed order', () => {
    expect(MAP_IDS).toEqual([
      'meadow',
      'canyon',
      'crossroads',
      'swamp',
      'fortress',
      'frozen_pass',
      'fallen_citadel',
      'abyss_heart',
    ]);
  });

  it('opens each map once the one before it is won', () => {
    let progress = emptyProgress();
    for (const [index, id] of MAP_IDS.entries()) {
      expect(isUnlocked(progress, MAP_IDS, id), id).toBe(true);
      const next = MAP_IDS[index + 1];
      if (next) expect(isUnlocked(progress, MAP_IDS, next), next).toBe(false);
      progress = recordVictory(progress, id, 'normal', 1);
    }
  });

  it('holds 72 stars: three per map and difficulty', () => {
    let progress = emptyProgress();
    for (const id of MAP_IDS) {
      for (const difficulty of DIFFICULTY_IDS) progress = recordVictory(progress, id, difficulty, 3);
    }
    expect(totalStars(progress)).toBe(72);
  });

  it('gives every map a Spanish name and a line for the picker', () => {
    expect(findMap('swamp').name).toBe('Pantano');
    expect(findMap('fortress').name).toBe('Fortaleza');
    expect(findMap('frozen_pass').name).toBe('Paso Helado');
    expect(findMap('fallen_citadel').name).toBe('Ciudadela Caída');
    expect(findMap('abyss_heart').name).toBe('Corazón del Abismo');
    for (const map of MAPS) expect(map.blurb.length, map.id).toBeGreaterThan(10);
  });

  it('tells the maps it has from ids it has never heard of', () => {
    for (const id of MAP_IDS) expect(isKnownMap(id), id).toBe(true);
    expect(isKnownMap('volcano')).toBe(false);
    expect(isKnownMap('')).toBe(false);
    expect(isKnownMap(null)).toBe(false);
    expect(isKnownMap(undefined)).toBe(false);
  });

  it('only sends enemies the game knows, on roads the map has', () => {
    for (const map of MAPS) {
      for (const [index, wave] of map.level.waves.entries()) {
        expect(wave.length, `${map.id} wave ${index + 1}`).toBeGreaterThan(0);
        for (const group of wave) {
          expect(Object.keys(map.level.enemyTypes), `${map.id} wave ${index + 1}`).toContain(group.enemy);
          expect(group.count, `${map.id} wave ${index + 1}`).toBeGreaterThan(0);
          expect(group.path ?? 0).toBeLessThan(map.level.paths.length);
        }
      }
    }
  });

  it('never sends the small zombie on its own: it only comes out of a big one', () => {
    for (const map of MAPS) expect(sentBy(map.level.waves).has('tiny_zombie'), map.id).toBe(false);
  });

  it('never sends a spiderling on its own: only brood mothers lay them', () => {
    for (const map of MAPS) {
      expect(sentBy(map.level.waves).has('spiderling'), map.id).toBe(false);
      for (const group of map.endlessExtras ?? []) expect(group.enemy, map.id).not.toBe('spiderling');
    }
  });
});

describe('endless mode on the newest maps', () => {
  /** Health the wave sends in all, before growth: a measure of how heavy it is. */
  const weight = (level: Level, waveIndex: number): number =>
    waveAt(level, waveIndex).reduce((sum, group) => sum + group.count * level.enemyTypes[group.enemy].maxHp, 0);

  it('grows enemy health faster than their campaigns do, while the first three keep theirs', () => {
    for (const id of MAP_IDS) {
      const map = findMap(id);
      const endless = playerLevel(id, 'normal', 'endless', {}).waveHpGrowth;
      if (map.level.towerBranches === true) expect(endless, id).toBeGreaterThan(map.level.waveHpGrowth);
      else expect(endless, id).toBe(map.level.waveHpGrowth);
    }
  });

  // Their towers can specialize, so the shared schedule alone would never end a game.
  // The frozen pass's crowd is a little lighter: a strong defense lasts longer there.
  for (const [id, share] of [
    ['swamp', 1.5],
    ['fortress', 1.5],
    ['frozen_pass', 1.3],
    ['fallen_citadel', 1.3],
    ['abyss_heart', 1.3],
  ] as const) {
    it(`${id}: weighs at least ${share} times the shared schedule from wave 25 on, and keeps growing`, () => {
      const map = findMap(id);
      const own = asEndless(map.level, map.endlessExtras);
      const shared = asEndless(map.level);
      for (const wave of [24, 29, 34, 39]) {
        expect(weight(own, wave), `wave ${wave + 1}`).toBeGreaterThanOrEqual(share * weight(shared, wave));
      }
      expect(weight(own, 39)).toBeGreaterThan(weight(own, 29));
    });
  }
});

describe('the first three maps', () => {
  it('keep their twenty standard waves, without branches or enemies of their own', () => {
    for (const id of ['meadow', 'canyon', 'crossroads']) {
      const { level, endlessExtras } = findMap(id);
      expect(level.waves, id).toHaveLength(20);
      expect(level.waves.map((wave) => wave.map(({ path: _, ...group }) => group)), id).toEqual(standardWaves);
      expect(level.towerBranches ?? false, id).toBe(false);
      expect(endlessExtras ?? [], id).toEqual([]);
    }
  });
});

describe('the swamp', () => {
  const swamp = findMap('swamp');
  const { waves } = swamp.level;

  it('sends skeletons on wave 4 and shamans on wave 7, as played, and not before', () => {
    const sent = (index: number) => waveAt(swamp.level, index).map((group) => group.enemy);
    expect(sent(3)).toContain('skeleton');
    expect(sent(6)).toContain('shaman');
    for (let index = 0; index < 3; index++) expect(sent(index)).not.toContain('skeleton');
    for (let index = 0; index < 6; index++) expect(sent(index)).not.toContain('shaman');
  });

  it('is a long single-road map of thirty waves, with branches', () => {
    expect(swamp.level.paths).toHaveLength(1);
    expect(waves).toHaveLength(30);
    expect(swamp.level.towerBranches).toBe(true);
  });

  it('brings in the shaman and the skeleton, a few at first and more later', () => {
    for (const enemy of ['shaman', 'skeleton']) {
      const counts = countsOf(waves, enemy);
      const first = counts.findIndex((count) => count > 0);
      expect(first, enemy).toBeGreaterThanOrEqual(3);
      expect(first, enemy).toBeLessThan(10);
      expect(counts[first], enemy).toBeLessThanOrEqual(4);
      expect(Math.max(...counts), enemy).toBeGreaterThanOrEqual(3 * counts[first]);
      // Mixed in with the enemies the player already knows.
      expect(waves[first].some((group) => !NEW_ENEMIES.includes(group.enemy)), enemy).toBe(true);
    }
  });

  it('leaves the big zombie and the ogre to the fortress', () => {
    expect(sentBy(waves).has('big_zombie')).toBe(false);
    expect(sentBy(waves).has('ogre')).toBe(false);
  });

  it('sends bosses on milestone waves and ends with them', () => {
    const bossWaves = countsOf(waves, 'boss').flatMap((count, index) => (count > 0 ? [index + 1] : []));
    expect(bossWaves).toEqual(expect.arrayContaining([10, 20, 30]));
    expect(bossWaves[0]).toBe(10);
  });

  it('adds the shaman and the skeleton to its endless mode, and leaves the fortress its own', () => {
    const added = new Set((swamp.endlessExtras ?? []).map((group) => group.enemy));
    expect(added.has('shaman') && added.has('skeleton')).toBe(true);
    expect(added.has('ogre') || added.has('big_zombie')).toBe(false);
  });
});

describe('the fortress', () => {
  const fortress = findMap('fortress');
  const { waves, paths } = fortress.level;

  it('has two entrances whose roads join, thirty-five waves and branches', () => {
    expect(paths).toHaveLength(2);
    expect(waves).toHaveLength(35);
    expect(fortress.level.towerBranches).toBe(true);
    const [west, east] = paths.map((path) => path.points);
    expect(west[0]).not.toEqual(east[0]);
    // They share the rest of the way, to one exit.
    expect(west.at(-1)).toEqual(east.at(-1));
    expect(west.slice(-4)).toEqual(east.slice(-4));
  });

  it('sends every new enemy, the ogre and the big zombie included', () => {
    for (const enemy of NEW_ENEMIES) expect(sentBy(waves).has(enemy), enemy).toBe(true);
  });

  it('brings the ogre in after the big zombie, a few at first', () => {
    const firstOf = (enemy: string) => countsOf(waves, enemy).findIndex((count) => count > 0);
    expect(firstOf('big_zombie')).toBeLessThan(firstOf('ogre'));
    expect(countsOf(waves, 'ogre')[firstOf('ogre')]).toBeLessThanOrEqual(2);
  });

  it('sends every campaign wave through both gates, as played', () => {
    for (let index = 0; index < waves.length; index++) {
      const roads = new Set(waveAt(fortress.level, index).map((group) => group.path ?? 0));
      expect(roads, `wave ${index + 1}`).toEqual(new Set([0, 1]));
    }
  });

  it('brings big zombies on wave 6 and the first ogre on wave 11, as played', () => {
    const sent = (index: number) => waveAt(fortress.level, index).map((group) => group.enemy);
    expect(sent(5)).toContain('big_zombie');
    expect(sent(9)).not.toContain('ogre');
    expect(sent(10)).toContain('ogre');
  });

  it('sends its endless waves, its own enemies included, through both gates', () => {
    const endless = playerLevel('fortress', 'normal', 'endless', {});
    const own = new Set(['skeleton', 'shaman', 'armored', 'big_zombie', 'ogre']);
    const roads = new Set<number>();
    const ownRoads = new Set<number>();
    for (let index = 0; index < 20; index++) {
      for (const group of waveAt(endless, index)) {
        roads.add(group.path ?? 0);
        if (own.has(group.enemy)) ownRoads.add(group.path ?? 0);
      }
      // Each wave uses both roads once it sends more than one group.
      if (waveAt(endless, index).length > 1) {
        expect(new Set(waveAt(endless, index).map((group) => group.path)).size, `wave ${index + 1}`).toBe(2);
      }
    }
    expect(roads).toEqual(new Set([0, 1]));
    expect(ownRoads).toEqual(new Set([0, 1]));
  });

  it('ends with bosses and an escort of every kind, through both gates', () => {
    const finale = waves[waves.length - 1];
    expect(countsOf([finale], 'boss')[0]).toBeGreaterThanOrEqual(3);
    const escort = new Set(finale.filter((group) => group.enemy !== 'boss').map((group) => group.enemy));
    expect(escort.size).toBeGreaterThanOrEqual(4);
    expect(escort.has('ogre')).toBe(true);
    expect(new Set(finale.map((group) => group.path ?? 0))).toEqual(new Set([0, 1]));
  });

  it('adds every new enemy to its endless mode', () => {
    const added = new Set((fortress.endlessExtras ?? []).map((group) => group.enemy));
    for (const enemy of NEW_ENEMIES) expect(added.has(enemy), enemy).toBe(true);
  });
});

describe('the frozen pass', () => {
  const pass = findMap('frozen_pass');
  const { level } = pass;
  const { waves } = level;
  const firstOf = (enemy: string) => countsOf(waves, enemy).findIndex((count) => count > 0);

  it('opens once the fortress is won, and not before', () => {
    let progress = emptyProgress();
    for (const id of ['meadow', 'canyon', 'crossroads', 'swamp']) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'frozen_pass')).toBe(false);
    progress = recordVictory(progress, 'fortress', 'hard', 1);
    expect(isUnlocked(progress, MAP_IDS, 'frozen_pass')).toBe(true);
  });

  it('is a single road of forty waves, with branches and a health growth of its own', () => {
    expect(level.paths).toHaveLength(1);
    expect(waves).toHaveLength(40);
    expect(level.towerBranches).toBe(true);
    expect(level.waveHpGrowth).not.toBe(findMap('meadow').level.waveHpGrowth);
    expect(level.waveHpGrowth).not.toBe(findMap('swamp').level.waveHpGrowth);
  });

  it('enters and leaves off the map, like every other road', () => {
    const points = level.paths[0].points;
    for (const end of [points[0], points[points.length - 1]]) {
      const outside = end.x < 0 || end.x > level.width || end.y < 0 || end.y > level.height;
      expect(outside, `${end.x},${end.y}`).toBe(true);
    }
  });

  it('coils around the middle of the map: the road passes above, below, left and right of it', () => {
    const road = Array.from({ length: Math.ceil(level.paths[0].length / 2) + 1 }, (_, i) => pointAt(level.paths[0], i * 2));
    const middle = { x: level.width / 2, y: level.height / 2 };
    const crosses = (side: (point: { x: number; y: number }) => boolean) => road.some(side);
    expect(crosses((p) => Math.abs(p.x - middle.x) < 2 && p.y < middle.y - 60), 'above').toBe(true);
    expect(crosses((p) => Math.abs(p.x - middle.x) < 2 && p.y > middle.y + 60), 'below').toBe(true);
    expect(crosses((p) => Math.abs(p.y - middle.y) < 2 && p.x < middle.x - 60), 'left').toBe(true);
    expect(crosses((p) => Math.abs(p.y - middle.y) < 2 && p.x > middle.x + 60), 'right').toBe(true);
  });

  it('never lays its road over itself: stretches that do not meet stay a road and its edges apart', () => {
    const { points } = level.paths[0];
    const ROAD_AND_EDGES = 46 + 8;
    const segmentDistance = (a: number, b: number) => {
      // Sampled: the road only has straight stretches.
      const sample = (i: number) =>
        Array.from({ length: 41 }, (_, t) => ({
          x: points[i].x + ((points[i + 1].x - points[i].x) * t) / 40,
          y: points[i].y + ((points[i + 1].y - points[i].y) * t) / 40,
        }));
      const [one, two] = [sample(a), sample(b)];
      return Math.min(...one.flatMap((p) => two.map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
    };
    for (let a = 0; a < points.length - 1; a++) {
      for (let b = a + 2; b < points.length - 1; b++) {
        expect(segmentDistance(a, b), `stretches ${a} and ${b}`).toBeGreaterThan(ROAD_AND_EDGES);
      }
    }
  });

  it('puts build slots in the middle of the coil, where towers reach the road on every side', () => {
    const road = Array.from({ length: Math.ceil(level.paths[0].length / 4) + 1 }, (_, i) => pointAt(level.paths[0], i * 4));
    const REACH = 170;
    const sidesInReach = (slot: { x: number; y: number }) => {
      const near = road.filter((p) => Math.hypot(p.x - slot.x, p.y - slot.y) <= REACH);
      return [
        near.some((p) => p.y < slot.y - 40),
        near.some((p) => p.y > slot.y + 40),
        near.some((p) => p.x < slot.x - 40),
        near.some((p) => p.x > slot.x + 40),
      ].filter(Boolean).length;
    };
    const inner = level.buildSlots.filter((slot) => sidesInReach(slot) >= 3);
    expect(inner.length).toBeGreaterThanOrEqual(4);
  });

  it('mixes every enemy before it with its own two', () => {
    const sent = sentBy(waves);
    for (const enemy of ['soldier', 'runner', 'armored', 'flyer', 'boss', ...NEW_ENEMIES, ...FROST_ENEMIES]) {
      expect(sent.has(enemy), enemy).toBe(true);
    }
  });

  it('brings in the ghost around wave 5 and the berserker around wave 9, a few at first and more later', () => {
    expect(firstOf('ghost') + 1).toBe(5);
    expect(firstOf('berserker') + 1).toBe(9);
    for (const enemy of FROST_ENEMIES) {
      const counts = countsOf(waves, enemy);
      const first = firstOf(enemy);
      expect(counts[first], enemy).toBeLessThanOrEqual(4);
      expect(Math.max(...counts), enemy).toBeGreaterThanOrEqual(3 * counts[first]);
      // Mixed in with the enemies the player already knows.
      expect(waves[first].some((group) => !FROST_ENEMIES.includes(group.enemy)), enemy).toBe(true);
    }
  });

  it('sends bosses on waves 10, 15, 20, 25, 30, 35 and 39, and ends with a siege', () => {
    const bossWaves = countsOf(waves, 'boss').flatMap((count, index) => (count > 0 ? [index + 1] : []));
    expect(bossWaves).toEqual([10, 15, 20, 25, 30, 35, 39, 40]);
    const finale = waves[waves.length - 1];
    expect(countsOf([finale], 'boss')[0]).toBeGreaterThanOrEqual(4);
    const escort = new Set(finale.filter((group) => group.enemy !== 'boss').map((group) => group.enemy));
    expect(escort.size).toBeGreaterThanOrEqual(5);
    for (const enemy of FROST_ENEMIES) expect(escort.has(enemy), enemy).toBe(true);
  });

  it('adds its own crowd to endless mode: its two enemies, every other new one and bosses of its own', () => {
    const added = new Set((pass.endlessExtras ?? []).map((group) => group.enemy));
    for (const enemy of [...FROST_ENEMIES, ...NEW_ENEMIES, 'boss']) expect(added.has(enemy), enemy).toBe(true);
    expect(pass.endlessHpGrowth).toBeGreaterThan(level.waveHpGrowth);
  });

  it('sends ghosts and berserkers in its endless mode, more as the waves go by', () => {
    const endless = playerLevel('frozen_pass', 'normal', 'endless', {});
    const countAt = (enemy: string, index: number) =>
      waveAt(endless, index)
        .filter((group) => group.enemy === enemy)
        .reduce((sum, group) => sum + group.count, 0);
    for (const enemy of FROST_ENEMIES) {
      const early = Array.from({ length: 10 }, (_, i) => countAt(enemy, i)).reduce((a, b) => a + b, 0);
      const late = Array.from({ length: 10 }, (_, i) => countAt(enemy, 30 + i)).reduce((a, b) => a + b, 0);
      expect(late, enemy).toBeGreaterThan(early);
    }
  });
});

describe('the ghost and the berserker', () => {
  it('stay out of the first five maps, in their campaigns and in endless mode', () => {
    for (const id of MAP_IDS.filter((mapId) => !['frozen_pass', 'fallen_citadel', 'abyss_heart'].includes(mapId))) {
      const map = findMap(id);
      for (const enemy of FROST_ENEMIES) expect(sentBy(map.level.waves).has(enemy), `${id} ${enemy}`).toBe(false);
      const endless = playerLevel(id, 'normal', 'endless', {});
      for (let index = 0; index < 80; index++) {
        for (const group of waveAt(endless, index)) {
          expect(FROST_ENEMIES.includes(group.enemy), `${id} endless wave ${index + 1}: ${group.enemy}`).toBe(false);
        }
      }
    }
  });

  it('are not part of the shared endless schedule', () => {
    for (const group of endlessRules.groups) expect(FROST_ENEMIES.includes(group.enemy), group.enemy).toBe(false);
  });
});

describe('the world each map is played on', () => {
  const FIRST_SIX = ['meadow', 'canyon', 'crossroads', 'swamp', 'fortress', 'frozen_pass'];

  it('is exactly the screen on the first six maps, so they never scroll', () => {
    for (const id of FIRST_SIX) {
      const { level } = findMap(id);
      expect({ width: level.width, height: level.height }, id).toEqual({ width: GAME_WIDTH, height: GAME_HEIGHT });
    }
  });

  it('starts every road outside its own world, or at the portal of the last map, ends it outside, and keeps slots and heroes inside it', () => {
    for (const map of MAPS) {
      const { level } = map;
      const outside = (p: { x: number; y: number }) => p.x < 0 || p.x > level.width || p.y < 0 || p.y > level.height;
      const inside = (p: { x: number; y: number }) => !outside(p);
      const portalRoads = map.id === 'abyss_heart' ? [0, 1] : [];
      for (const [index, road] of level.paths.entries()) {
        expect(outside(road.points[0]), `${map.id} road ${index} start`).toBe(!portalRoads.includes(index));
        expect(outside(road.points[road.points.length - 1]), `${map.id} road ${index} end`).toBe(true);
      }
      for (const slot of level.buildSlots) expect(inside(slot), `${map.id} slot ${slot.x},${slot.y}`).toBe(true);
      for (const hero of level.heroes) expect(inside(hero), `${map.id} hero ${hero.type}`).toBe(true);
    }
  });
});

describe('the fallen citadel', () => {
  const citadel = findMap('fallen_citadel');
  const { level } = citadel;
  const { waves, paths } = level;
  const firstOf = (enemy: string) => countsOf(waves, enemy).findIndex((count) => count > 0);
  const roadsOf = (wave: Wave) => new Set(wave.map((group) => group.path ?? 0));

  it('opens once the frozen pass is won, and not before', () => {
    let progress = emptyProgress();
    for (const id of ['meadow', 'canyon', 'crossroads', 'swamp', 'fortress']) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'fallen_citadel')).toBe(false);
    progress = recordVictory(progress, 'frozen_pass', 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'fallen_citadel')).toBe(true);
  });

  it('is played on a landscape world about twice the screen, larger in both directions', () => {
    const area = (level.width * level.height) / (GAME_WIDTH * GAME_HEIGHT);
    expect(area).toBeGreaterThanOrEqual(1.8);
    expect(area).toBeLessThanOrEqual(2.05);
    expect(level.width).toBeGreaterThan(GAME_WIDTH);
    expect(level.height).toBeGreaterThan(GAME_HEIGHT);
    expect(level.width).toBeGreaterThan(level.height);
  });

  it('has three gates, west, north and east, whose roads lead to one exit', () => {
    expect(paths).toHaveLength(3);
    const [west, north, east] = paths.map((path) => path.points[0]);
    expect(west.x).toBeLessThan(0);
    expect(north.y).toBeLessThan(0);
    expect(east.x).toBeGreaterThan(level.width);
    const exits = paths.map((path) => path.points[path.points.length - 1]);
    for (const exit of exits) expect(exit).toEqual(exits[0]);
  });

  it('joins its roads at plazas instead of crossing them: apart from where they meet, they stay a road and its edges apart', () => {
    const ROAD_AND_EDGES = 46 + 8;
    const sample = (points: readonly { x: number; y: number }[]) =>
      points.slice(1).flatMap((to, index) => {
        const from = points[index];
        const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
        return Array.from({ length: steps + 1 }, (_, t) => ({
          x: from.x + ((to.x - from.x) * t) / steps,
          y: from.y + ((to.y - from.y) * t) / steps,
        }));
      });
    for (let a = 0; a < paths.length; a++) {
      for (let b = a + 1; b < paths.length; b++) {
        const one = paths[a].points;
        const two = paths[b].points;
        // Where the two meet: the first point of one that is also on the other.
        const join = one.find((p) => two.some((q) => q.x === p.x && q.y === p.y))!;
        expect(join, `roads ${a} and ${b} meet`).toBeDefined();
        const before = (points: readonly { x: number; y: number }[]) =>
          points.slice(0, points.findIndex((p) => p.x === join.x && p.y === join.y) + 1);
        const own = sample(before(one));
        const other = sample(before(two));
        for (const p of own) {
          if (Math.hypot(p.x - join.x, p.y - join.y) < 2 * ROAD_AND_EDGES) continue;
          const nearest = Math.min(...other.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
          expect(nearest, `road ${a} at ${Math.round(p.x)},${Math.round(p.y)} near road ${b}`).toBeGreaterThan(ROAD_AND_EDGES);
        }
      }
    }
  });

  it('has more build slots than any map before it: twelve open and six blocked, each blocked one dearer', () => {
    const open = level.buildSlots.filter((slot) => slot.clearCost === undefined);
    const blocked = level.buildSlots.flatMap((slot) => (slot.clearCost === undefined ? [] : [slot.clearCost]));
    expect(open).toHaveLength(12);
    expect(blocked).toHaveLength(6);
    for (let index = 1; index < blocked.length; index++) expect(blocked[index]).toBeGreaterThan(blocked[index - 1]);
    for (const map of MAPS.slice(0, MAPS.indexOf(citadel))) {
      expect(level.buildSlots.length, map.id).toBeGreaterThan(map.level.buildSlots.length);
    }
  });

  it('keeps every slot off its roads, and every hero clear of the slots', () => {
    const road = paths.flatMap((path) => Array.from({ length: Math.ceil(path.length / 4) + 1 }, (_, i) => pointAt(path, i * 4)));
    for (const [index, slot] of level.buildSlots.entries()) {
      const nearest = Math.min(...road.map((p) => Math.hypot(p.x - slot.x, p.y - slot.y)));
      expect(nearest, `slot ${index}`).toBeGreaterThanOrEqual(46 / 2 + 8 + 18);
      for (const hero of level.heroes) {
        expect(Math.hypot(hero.x - slot.x, hero.y - slot.y), `${hero.type} by slot ${index}`).toBeGreaterThan(50);
      }
    }
  });

  it('is forty-five waves long, with branches and a health growth of its own', () => {
    expect(waves).toHaveLength(45);
    expect(level.towerBranches).toBe(true);
    for (const id of ['meadow', 'swamp', 'frozen_pass']) expect(level.waveHpGrowth, id).not.toBe(findMap(id).level.waveHpGrowth);
  });

  it('mixes every enemy before it, the ghost and the berserker included, with its own two', () => {
    const sent = sentBy(waves);
    for (const enemy of ['soldier', 'runner', 'armored', 'flyer', 'boss', ...NEW_ENEMIES, ...FROST_ENEMIES, ...CITADEL_ENEMIES]) {
      expect(sent.has(enemy), enemy).toBe(true);
    }
    // Raised skeletons only come from necromancers.
    expect(sent.has('raised_skeleton')).toBe(false);
  });

  it('brings in the necromancer on wave 6 and the saboteur on wave 11, a few at first and more later', () => {
    expect(firstOf('necromancer') + 1).toBe(6);
    expect(firstOf('saboteur') + 1).toBe(11);
    for (const enemy of CITADEL_ENEMIES) {
      const counts = countsOf(waves, enemy);
      const first = firstOf(enemy);
      expect(counts[first], enemy).toBeLessThanOrEqual(3);
      expect(Math.max(...counts), enemy).toBeGreaterThanOrEqual(3 * counts[first]);
      expect(waves[first].some((group) => !CITADEL_ENEMIES.includes(group.enemy)), enemy).toBe(true);
    }
  });

  it('sends bosses on waves 10, 15, 20, 25, 30, 35, 40 and 44, and ends with a siege through all three gates', () => {
    const bossWaves = countsOf(waves, 'boss').flatMap((count, index) => (count > 0 ? [index + 1] : []));
    expect(bossWaves).toEqual([10, 15, 20, 25, 30, 35, 40, 44, 45]);
    const finale = waves[waves.length - 1];
    expect(countsOf([finale], 'boss')[0]).toBeGreaterThanOrEqual(6);
    expect(roadsOf(finale)).toEqual(new Set([0, 1, 2]));
    expect(roadsOf(finale.filter((group) => group.enemy === 'boss'))).toEqual(new Set([0, 1, 2]));
    const escort = new Set(finale.filter((group) => group.enemy !== 'boss').map((group) => group.enemy));
    for (const enemy of [...FROST_ENEMIES, ...CITADEL_ENEMIES]) expect(escort.has(enemy), enemy).toBe(true);
  });

  it('uses every gate over its waves, and all three at once in every late wave', () => {
    expect(new Set(waves.flatMap((wave) => [...roadsOf(wave)]))).toEqual(new Set([0, 1, 2]));
    for (let index = 29; index < waves.length; index++) expect(roadsOf(waves[index]), `wave ${index + 1}`).toEqual(new Set([0, 1, 2]));
  });

  it('adds its own crowd to endless mode: its two enemies, the frozen pass ones, every other new one and bosses of its own', () => {
    const added = new Set((citadel.endlessExtras ?? []).map((group) => group.enemy));
    for (const enemy of [...CITADEL_ENEMIES, ...FROST_ENEMIES, ...NEW_ENEMIES, 'boss']) expect(added.has(enemy), enemy).toBe(true);
    expect(citadel.endlessHpGrowth).toBeGreaterThan(level.waveHpGrowth);
  });

  it('sends necromancers and saboteurs in its endless mode through every gate, more as the waves go by', () => {
    const endless = playerLevel('fallen_citadel', 'normal', 'endless', {});
    const countAt = (enemy: string, index: number) =>
      waveAt(endless, index)
        .filter((group) => group.enemy === enemy)
        .reduce((sum, group) => sum + group.count, 0);
    const roads = new Set<number>();
    for (const enemy of CITADEL_ENEMIES) {
      const early = Array.from({ length: 15 }, (_, i) => countAt(enemy, i)).reduce((a, b) => a + b, 0);
      const late = Array.from({ length: 15 }, (_, i) => countAt(enemy, 30 + i)).reduce((a, b) => a + b, 0);
      expect(late, enemy).toBeGreaterThan(early);
    }
    for (let index = 0; index < 30; index++) {
      for (const group of waveAt(endless, index)) if (CITADEL_ENEMIES.includes(group.enemy)) roads.add(group.path ?? 0);
    }
    expect(roads).toEqual(new Set([0, 1, 2]));
  });
});

describe('the necromancer and the saboteur', () => {
  it('stay out of the first six maps, in their campaigns and in endless mode', () => {
    for (const id of MAP_IDS.filter((mapId) => mapId !== 'fallen_citadel' && mapId !== 'abyss_heart')) {
      const map = findMap(id);
      for (const enemy of [...CITADEL_ENEMIES, 'raised_skeleton']) expect(sentBy(map.level.waves).has(enemy), `${id} ${enemy}`).toBe(false);
      const endless = playerLevel(id, 'normal', 'endless', {});
      for (let index = 0; index < 80; index++) {
        for (const group of waveAt(endless, index)) {
          expect(CITADEL_ENEMIES.includes(group.enemy), `${id} endless wave ${index + 1}: ${group.enemy}`).toBe(false);
        }
      }
    }
  });

  it('are not part of the shared endless schedule, and nothing ever sends a raised skeleton', () => {
    for (const group of endlessRules.groups) expect(CITADEL_ENEMIES.includes(group.enemy), group.enemy).toBe(false);
    for (const map of MAPS) {
      for (const group of map.endlessExtras ?? []) expect(group.enemy, map.id).not.toBe('raised_skeleton');
    }
  });
});

describe('the heart of the abyss', () => {
  const abyss = findMap('abyss_heart');
  const { level } = abyss;
  const { waves, paths } = level;
  const firstOf = (enemy: string) => countsOf(waves, enemy).findIndex((count) => count > 0);
  const roadsOf = (wave: Wave) => new Set(wave.map((group) => group.path ?? 0));
  const ROAD_AND_EDGES = 46 + 8;
  /** Points every few px along a road's corners. */
  const sample = (points: readonly { x: number; y: number }[]) =>
    points.slice(1).flatMap((to, index) => {
      const from = points[index];
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
      return Array.from({ length: steps + 1 }, (_, t) => ({
        x: from.x + ((to.x - from.x) * t) / steps,
        y: from.y + ((to.y - from.y) * t) / steps,
      }));
    });
  const same = (p: { x: number; y: number }, q: { x: number; y: number }) => p.x === q.x && p.y === q.y;

  it('is the last map, and opens once the fallen citadel is won, and not before', () => {
    expect(MAP_IDS[MAP_IDS.length - 1]).toBe('abyss_heart');
    let progress = emptyProgress();
    for (const id of MAP_IDS.slice(0, 6)) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'abyss_heart')).toBe(false);
    progress = recordVictory(progress, 'fallen_citadel', 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'abyss_heart')).toBe(true);
  });

  it('is played on the largest world yet: a landscape one of 2.4 to 2.8 screens', () => {
    const area = (level.width * level.height) / (GAME_WIDTH * GAME_HEIGHT);
    expect(area).toBeGreaterThanOrEqual(2.4);
    expect(area).toBeLessThanOrEqual(2.8);
    expect(level.width).toBeGreaterThan(level.height);
    for (const map of MAPS.filter((candidate) => candidate !== abyss)) {
      expect(level.width * level.height, map.id).toBeGreaterThan(map.level.width * map.level.height);
    }
  });

  it('has two roads out of a portal near the middle of the world, and two from gates off its west and east sides', () => {
    expect(paths).toHaveLength(4);
    const [portalWest, portalEast, west, east] = paths.map((path) => path.points[0]);
    expect(portalWest).toEqual(portalEast);
    expect(Math.abs(portalWest.x - level.width / 2)).toBeLessThanOrEqual(level.width * 0.1);
    expect(Math.abs(portalWest.y - level.height / 2)).toBeLessThanOrEqual(level.height * 0.15);
    expect(west.x).toBeLessThan(0);
    expect(east.x).toBeGreaterThan(level.width);
  });

  it('leads them to two exits off the bottom of the world, one on each side, a portal road to each', () => {
    const exits = paths.map((path) => path.points[path.points.length - 1]);
    for (const exit of exits) expect(exit.y).toBeGreaterThan(level.height);
    expect(exits[0].x).toBeLessThan(level.width / 2);
    expect(exits[1].x).toBeGreaterThan(level.width / 2);
    expect(exits[2]).toEqual(exits[0]);
    expect(exits[3]).toEqual(exits[1]);
  });

  it('joins its roads at plazas instead of crossing them, and keeps roads that never meet a road and its edges apart', () => {
    for (let a = 0; a < paths.length; a++) {
      for (let b = a + 1; b < paths.length; b++) {
        const one = paths[a].points;
        const two = paths[b].points;
        const join = one.find((p) => two.some((q) => same(p, q)));
        const before = (points: readonly { x: number; y: number }[]) =>
          join ? points.slice(0, points.findIndex((p) => same(p, join)) + 1) : points;
        const other = sample(before(two));
        for (const p of sample(before(one))) {
          if (join && Math.hypot(p.x - join.x, p.y - join.y) < 2 * ROAD_AND_EDGES) continue;
          const nearest = Math.min(...other.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
          expect(nearest, `road ${a} at ${Math.round(p.x)},${Math.round(p.y)} near road ${b}`).toBeGreaterThan(ROAD_AND_EDGES);
        }
      }
    }
  });

  it('has more build slots than any other map: fourteen open and six blocked, each blocked one dearer', () => {
    const open = level.buildSlots.filter((slot) => slot.clearCost === undefined);
    const blocked = level.buildSlots.flatMap((slot) => (slot.clearCost === undefined ? [] : [slot.clearCost]));
    expect(open).toHaveLength(14);
    expect(blocked).toHaveLength(6);
    // The open ones first, so slot numbers 0 to 13 are open, like the bots expect.
    expect(level.buildSlots.slice(0, 14).every((slot) => slot.clearCost === undefined)).toBe(true);
    for (let index = 1; index < blocked.length; index++) expect(blocked[index]).toBeGreaterThan(blocked[index - 1]);
    for (const map of MAPS.filter((candidate) => candidate !== abyss)) {
      expect(level.buildSlots.length, map.id).toBeGreaterThan(map.level.buildSlots.length);
    }
  });

  it('keeps every slot off its roads and clear of the portal, and every hero clear of the slots', () => {
    const road = paths.flatMap((path) => Array.from({ length: Math.ceil(path.length / 4) + 1 }, (_, i) => pointAt(path, i * 4)));
    const portal = paths[0].points[0];
    for (const [index, slot] of level.buildSlots.entries()) {
      const nearest = Math.min(...road.map((p) => Math.hypot(p.x - slot.x, p.y - slot.y)));
      expect(nearest, `slot ${index}`).toBeGreaterThanOrEqual(46 / 2 + 8 + 18);
      expect(Math.hypot(portal.x - slot.x, portal.y - slot.y), `slot ${index} by the portal`).toBeGreaterThan(80);
      for (const hero of level.heroes) {
        expect(Math.hypot(hero.x - slot.x, hero.y - slot.y), `${hero.type} by slot ${index}`).toBeGreaterThan(50);
      }
    }
  });

  it('is fifty waves long, with branches and a health growth of its own', () => {
    expect(waves).toHaveLength(50);
    expect(level.towerBranches).toBe(true);
    for (const id of ['meadow', 'swamp', 'frozen_pass', 'fallen_citadel']) {
      expect(level.waveHpGrowth, id).not.toBe(findMap(id).level.waveHpGrowth);
    }
  });

  it('mixes every enemy before it, the citadel ones included, with its own two', () => {
    const sent = sentBy(waves);
    for (const enemy of ['soldier', 'runner', 'armored', 'flyer', 'boss', ...NEW_ENEMIES, ...FROST_ENEMIES, ...CITADEL_ENEMIES, ...ABYSS_ENEMIES]) {
      expect(sent.has(enemy), enemy).toBe(true);
    }
    expect(sent.has('raised_skeleton')).toBe(false);
  });

  it('brings in the shield bearer on wave 6 and the brood mother on wave 12, a few at first and more later', () => {
    expect(firstOf('shield_bearer') + 1).toBe(6);
    expect(firstOf('brood_mother') + 1).toBe(12);
    for (const enemy of ABYSS_ENEMIES) {
      const counts = countsOf(waves, enemy);
      const first = firstOf(enemy);
      expect(counts[first], enemy).toBeLessThanOrEqual(2);
      expect(Math.max(...counts), enemy).toBeGreaterThanOrEqual(3 * counts[first]);
      expect(waves[first].some((group) => !ABYSS_ENEMIES.includes(group.enemy)), enemy).toBe(true);
    }
  });

  it('sends bosses every fifth wave from the tenth, like the other maps, and on wave 49', () => {
    const bossWaves = countsOf(waves, 'boss').flatMap((count, index) => (count > 0 ? [index + 1] : []));
    expect(bossWaves).toEqual([10, 15, 20, 25, 30, 35, 40, 45, 49]);
  });

  it('ends with the Lord of the Portal alone, escorted through the portal and both gates', () => {
    const finale = waves[waves.length - 1];
    expect(countsOf(waves, 'portal_lord').flatMap((count, index) => (count > 0 ? [index + 1] : []))).toEqual([50]);
    expect(countsOf([finale], 'portal_lord')[0]).toBe(1);
    expect(countsOf([finale], 'boss')[0]).toBe(0);
    const roads = roadsOf(finale.filter((group) => group.enemy !== 'portal_lord'));
    expect(roads.has(0) || roads.has(1)).toBe(true);
    expect(roads.has(2) && roads.has(3)).toBe(true);
    const escort = new Set(finale.filter((group) => group.enemy !== 'portal_lord').map((group) => group.enemy));
    for (const enemy of ABYSS_ENEMIES) expect(escort.has(enemy), enemy).toBe(true);
  });

  it('uses every road over its waves', () => {
    expect(new Set(waves.flatMap((wave) => [...roadsOf(wave)]))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('adds its own crowd to endless mode: its two enemies, every one before them and bosses of its own', () => {
    const added = new Set((abyss.endlessExtras ?? []).map((group) => group.enemy));
    for (const enemy of [...ABYSS_ENEMIES, ...CITADEL_ENEMIES, ...FROST_ENEMIES, ...NEW_ENEMIES, 'boss']) expect(added.has(enemy), enemy).toBe(true);
    expect(added.has('portal_lord')).toBe(false);
    expect(abyss.endlessHpGrowth).toBeGreaterThan(level.waveHpGrowth);
  });

  it('sends shield bearers and brood mothers in its endless mode down every road, more as the waves go by', () => {
    const endless = playerLevel('abyss_heart', 'normal', 'endless', {});
    const countAt = (enemy: string, index: number) =>
      waveAt(endless, index)
        .filter((group) => group.enemy === enemy)
        .reduce((sum, group) => sum + group.count, 0);
    const roads = new Set<number>();
    for (const enemy of ABYSS_ENEMIES) {
      const early = Array.from({ length: 15 }, (_, i) => countAt(enemy, i)).reduce((a, b) => a + b, 0);
      const late = Array.from({ length: 15 }, (_, i) => countAt(enemy, 30 + i)).reduce((a, b) => a + b, 0);
      expect(late, enemy).toBeGreaterThan(early);
    }
    for (let index = 0; index < 40; index++) {
      for (const group of waveAt(endless, index)) if (ABYSS_ENEMIES.includes(group.enemy)) roads.add(group.path ?? 0);
    }
    expect(roads).toEqual(new Set([0, 1, 2, 3]));
  });
});

describe('the shield bearer and the brood mother', () => {
  it('stay out of the first seven maps, in their campaigns and in endless mode', () => {
    for (const id of MAP_IDS.filter((mapId) => mapId !== 'abyss_heart')) {
      const map = findMap(id);
      for (const enemy of [...ABYSS_ENEMIES, 'spiderling', 'portal_lord']) expect(sentBy(map.level.waves).has(enemy), `${id} ${enemy}`).toBe(false);
      const endless = playerLevel(id, 'normal', 'endless', {});
      for (let index = 0; index < 80; index++) {
        for (const group of waveAt(endless, index)) {
          expect([...ABYSS_ENEMIES, 'portal_lord'].includes(group.enemy), `${id} endless wave ${index + 1}: ${group.enemy}`).toBe(false);
        }
      }
    }
  });

  it('are not part of the shared endless schedule', () => {
    for (const group of endlessRules.groups) expect([...ABYSS_ENEMIES, 'portal_lord'].includes(group.enemy), group.enemy).toBe(false);
  });
});
