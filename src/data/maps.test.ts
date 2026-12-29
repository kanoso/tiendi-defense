import { describe, expect, it } from 'vitest';
import { nestsOf, nestSpots, waveAt, type Level } from '../core/simulation';
import type { Wave } from '../core/waves';
import { nearestOnPath, pointAt } from '../core/path';
import { asEndless, endlessRules } from './endless';
import { playerLevel } from '../progress/savedGame';
import { DIFFICULTY_IDS } from './difficulty';
import { findMap, isKnownMap, MAP_IDS, MAPS } from './maps';
import { emptyProgress, isUnlocked, recordVictory, totalStars } from '../progress/progress';
import { GAME_HEIGHT, GAME_WIDTH, standardWaves } from './rules';

// The campaign: ten maps played in order. The first three are the original
// ones and stay as they were; the others bring the new enemies and branches,
// and the last four are worlds larger than the screen.

const NEW_ENEMIES = ['shaman', 'skeleton', 'big_zombie', 'ogre'];
/** The enemies the frozen pass brings in. The maps after it send them too. */
const FROST_ENEMIES = ['ghost', 'berserker'];
/** The enemies the fallen citadel brings in. The maps after it send them too. */
const CITADEL_ENEMIES = ['necromancer', 'saboteur'];
/** The enemies the cursed dunes bring in. The withered woods send them too, and the abyss does not. */
const DUNES_ENEMIES = ['sand_worm', 'drummer'];
/** The enemies only the withered woods send. */
const WOODS_ENEMIES = ['forest_troll', 'swamp_witch'];
/** The enemies only the heart of the abyss sends, and what its brood mothers lay. */
const ABYSS_ENEMIES = ['shield_bearer', 'brood_mother'];

const samePoint = (p: { x: number; y: number }, q: { x: number; y: number }): boolean => p.x === q.x && p.y === q.y;

const sentBy = (waves: readonly Wave[]): Set<string> =>
  new Set(waves.flatMap((wave) => wave.map((group) => group.enemy)));

/** How many of an enemy each wave sends, by wave index. */
const countsOf = (waves: readonly Wave[], enemy: string): number[] =>
  waves.map((wave) => wave.filter((group) => group.enemy === enemy).reduce((sum, group) => sum + group.count, 0));

describe('the campaign', () => {
  it('plays ten maps in a fixed order', () => {
    expect(MAP_IDS).toEqual([
      'meadow',
      'canyon',
      'crossroads',
      'swamp',
      'fortress',
      'frozen_pass',
      'fallen_citadel',
      'cursed_dunes',
      'withered_woods',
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

  it('holds 150 stars: three per map and difficulty', () => {
    let progress = emptyProgress();
    for (const id of MAP_IDS) {
      for (const difficulty of DIFFICULTY_IDS) progress = recordVictory(progress, id, difficulty, 3);
    }
    expect(totalStars(progress)).toBe(150);
  });

  it('gives every map a Spanish name and a line for the picker', () => {
    expect(findMap('swamp').name).toBe('Pantano');
    expect(findMap('fortress').name).toBe('Fortaleza');
    expect(findMap('frozen_pass').name).toBe('Paso Helado');
    expect(findMap('fallen_citadel').name).toBe('Ciudadela Caída');
    expect(findMap('cursed_dunes').name).toBe('Dunas Malditas');
    expect(findMap('withered_woods').name).toBe('Bosque Marchito');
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
    ['cursed_dunes', 1.3],
    ['withered_woods', 1.3],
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
    for (const id of MAP_IDS.slice(0, 5)) {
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
    for (const id of MAP_IDS.slice(0, 6)) {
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

describe('the cursed dunes', () => {
  const dunes = findMap('cursed_dunes');
  const { level } = dunes;
  const { paths } = level;

  it('open once the fallen citadel is won, and not before', () => {
    let progress = emptyProgress();
    for (const id of MAP_IDS.slice(0, 6)) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'cursed_dunes')).toBe(false);
    progress = recordVictory(progress, 'fallen_citadel', 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'cursed_dunes')).toBe(true);
  });

  it('bring the Horde in from the north by one road, which splits in two towards a west and an east exit', () => {
    expect(paths).toHaveLength(2);
    const [west, east] = paths.map((path) => path.points);
    expect(west[0]).toEqual(east[0]);
    expect(west[0].y).toBeLessThan(0);
    expect(west[west.length - 1].x).toBeLessThan(0);
    expect(east[east.length - 1].x).toBeGreaterThan(level.width);
    // Once they part they never meet again.
    const fork = west.findIndex((p, index) => !samePoint(p, east[index]));
    expect(fork).toBeGreaterThanOrEqual(3);
    for (const p of west.slice(fork)) expect(east.slice(fork).some((q) => samePoint(p, q)), `${p.x},${p.y}`).toBe(false);
  });

  it('are as long to either exit, so neither road is the short way', () => {
    expect(paths[0].length).toBeCloseTo(paths[1].length, 5);
  });

  it('are forty-six waves long', () => {
    expect(level.waves).toHaveLength(46);
  });
});

describe('the withered woods', () => {
  const woods = findMap('withered_woods');
  const { level } = woods;
  const { paths } = level;

  it('open once the cursed dunes are won, and not before', () => {
    let progress = emptyProgress();
    for (const id of MAP_IDS.slice(0, 7)) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'withered_woods')).toBe(false);
    progress = recordVictory(progress, 'cursed_dunes', 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'withered_woods')).toBe(true);
  });

  it('have two gates, west and north, whose roads cross once at a clearing and leave by different sides', () => {
    expect(paths).toHaveLength(2);
    const [west, north] = paths.map((path) => path.points);
    expect(west[0].x).toBeLessThan(0);
    expect(north[0].y).toBeLessThan(0);
    expect(west[west.length - 1].x).toBeGreaterThan(level.width);
    expect(north[north.length - 1].x).toBeLessThan(0);
    const shared = west.filter((p) => north.some((q) => samePoint(p, q)));
    expect(shared).toHaveLength(1);
    // They cross there rather than join: each goes straight on.
    for (const points of [west, north]) {
      const at = points.findIndex((p) => samePoint(p, shared[0]));
      const [before, after] = [points[at - 1], points[at + 1]];
      const straight = (before.x === after.x && before.x === shared[0].x) || (before.y === after.y && before.y === shared[0].y);
      expect(straight).toBe(true);
    }
    // Near the middle of the world, where it can be held from every side.
    expect(Math.abs(shared[0].x - level.width / 2)).toBeLessThanOrEqual(level.width * 0.1);
    expect(Math.abs(shared[0].y - level.height / 2)).toBeLessThanOrEqual(level.height * 0.1);
  });

  it('put the first four slots round the crossing, in reach of both roads', () => {
    const [west, north] = paths.map((path) => Array.from({ length: Math.ceil(path.length / 4) + 1 }, (_, i) => pointAt(path, i * 4)));
    for (const slot of level.buildSlots.slice(0, 4)) {
      for (const road of [west, north]) {
        expect(Math.min(...road.map((p) => Math.hypot(p.x - slot.x, p.y - slot.y))), `${slot.x},${slot.y}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('are forty-eight waves long', () => {
    expect(level.waves).toHaveLength(48);
  });
});

describe.each(['cursed_dunes', 'withered_woods'])('%s, between the citadel and the abyss', (id) => {
  const map = findMap(id);
  const { level } = map;
  const { waves, paths } = level;
  const everyRoad = new Set(paths.map((_, index) => index));
  const roadsOf = (wave: Wave) => new Set(wave.map((group) => group.path ?? 0));

  const own = id === 'cursed_dunes' ? DUNES_ENEMIES : [...DUNES_ENEMIES, ...WOODS_ENEMIES];

  it('is played on a world as large as the abyss, with as many slots: fourteen open and six blocked', () => {
    expect(map.id).toBe(id);
    const abyss = findMap('abyss_heart').level;
    expect({ width: level.width, height: level.height }).toEqual({ width: abyss.width, height: abyss.height });
    expect(level.buildSlots.filter((slot) => slot.clearCost === undefined)).toHaveLength(14);
    expect(level.buildSlots.flatMap((slot) => slot.clearCost ?? [])).toEqual([150, 200, 250, 300, 350, 400]);
  });

  it('keeps stretches of road that do not meet a road and its edges apart', () => {
    const ROAD_AND_EDGES = 46 + 8;
    const stretches = paths.flatMap(({ points }) => points.slice(1).map((to, index) => ({ from: points[index], to })));
    const sample = ({ from, to }: (typeof stretches)[number]) =>
      Array.from({ length: 61 }, (_, t) => ({ x: from.x + ((to.x - from.x) * t) / 60, y: from.y + ((to.y - from.y) * t) / 60 }));
    for (const a of stretches) {
      for (const b of stretches) {
        const touching = [a.from, a.to].some((p) => [b.from, b.to].some((q) => samePoint(p, q)));
        if (touching) continue;
        const other = sample(b);
        const nearest = Math.min(...sample(a).flatMap((p) => other.map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
        expect(nearest, `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBeGreaterThan(ROAD_AND_EDGES);
      }
    }
  });

  it('has branches and a health growth of its own', () => {
    expect(level.towerBranches).toBe(true);
    for (const other of MAPS.filter((candidate) => candidate !== map)) {
      expect(level.waveHpGrowth, other.id).not.toBe(other.level.waveHpGrowth);
    }
  });

  it('mixes every enemy up to the citadel ones with its own, and leaves the abyss its own', () => {
    const sent = sentBy(waves);
    for (const enemy of ['soldier', 'runner', 'armored', 'flyer', 'boss', ...NEW_ENEMIES, ...FROST_ENEMIES, ...CITADEL_ENEMIES, ...own]) {
      expect(sent.has(enemy), enemy).toBe(true);
    }
    for (const enemy of [...ABYSS_ENEMIES, 'raised_skeleton', 'portal_lord']) expect(sent.has(enemy), enemy).toBe(false);
  });

  it('brings its own two in between waves 5 and 12, a few at first and more later', () => {
    for (const enemy of id === 'cursed_dunes' ? DUNES_ENEMIES : WOODS_ENEMIES) {
      const counts = countsOf(waves, enemy);
      const first = counts.findIndex((count) => count > 0);
      expect(first + 1, enemy).toBeGreaterThanOrEqual(5);
      expect(first + 1, enemy).toBeLessThanOrEqual(12);
      expect(counts[first], enemy).toBeLessThanOrEqual(3);
      expect(Math.max(...counts), enemy).toBeGreaterThanOrEqual(3 * counts[first]);
      expect(waves[first].some((group) => !own.includes(group.enemy)), enemy).toBe(true);
    }
  });

  it('sends its first boss on wave 10, one at least every fifth wave after, and ends with a siege down every road', () => {
    const bossWaves = countsOf(waves, 'boss').flatMap((count, index) => (count > 0 ? [index + 1] : []));
    expect(bossWaves[0]).toBe(10);
    for (let wave = 10; wave <= waves.length; wave += 5) expect(bossWaves, `wave ${wave}`).toContain(wave);
    const finale = waves[waves.length - 1];
    expect(countsOf([finale], 'boss')[0]).toBeGreaterThanOrEqual(4);
    expect(roadsOf(finale.filter((group) => group.enemy === 'boss'))).toEqual(everyRoad);
    const escort = new Set(finale.filter((group) => group.enemy !== 'boss').map((group) => group.enemy));
    for (const enemy of [...FROST_ENEMIES, ...CITADEL_ENEMIES, ...own]) expect(escort.has(enemy), enemy).toBe(true);
  });

  it('sends every wave from the third on down both roads', () => {
    for (let index = 2; index < waves.length; index++) expect(roadsOf(waves[index]), `wave ${index + 1}`).toEqual(everyRoad);
  });

  it('adds its own crowd to endless mode, down both roads, growing faster than its campaign', () => {
    const added = new Set((map.endlessExtras ?? []).map((group) => group.enemy));
    for (const enemy of [...CITADEL_ENEMIES, ...FROST_ENEMIES, ...NEW_ENEMIES, ...own, 'boss']) expect(added.has(enemy), enemy).toBe(true);
    expect(map.endlessHpGrowth).toBeGreaterThan(level.waveHpGrowth);
    const endless = playerLevel(id, 'normal', 'endless', {});
    const roads = new Set<number>();
    for (let index = 0; index < 30; index++) for (const group of waveAt(endless, index)) roads.add(group.path ?? 0);
    expect(roads).toEqual(everyRoad);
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

  it('is the last map, and opens once the withered woods are won, and not before', () => {
    expect(MAP_IDS[MAP_IDS.length - 1]).toBe('abyss_heart');
    let progress = emptyProgress();
    for (const id of MAP_IDS.slice(0, 8)) progress = recordVictory(progress, id, 'easy', 1);
    expect(isUnlocked(progress, MAP_IDS, 'abyss_heart')).toBe(false);
    progress = recordVictory(progress, 'withered_woods', 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'abyss_heart')).toBe(true);
  });

  it('stays open for whoever won it when it came right after the citadel', () => {
    let progress = emptyProgress();
    for (const id of [...MAP_IDS.slice(0, 7), 'abyss_heart']) progress = recordVictory(progress, id, 'normal', 1);
    expect(isUnlocked(progress, MAP_IDS, 'abyss_heart')).toBe(true);
    expect(isUnlocked(progress, MAP_IDS, 'cursed_dunes')).toBe(true);
    expect(isUnlocked(progress, MAP_IDS, 'withered_woods')).toBe(false);
  });

  it('is played on a landscape world of 2.4 to 2.8 screens, and none is larger', () => {
    const area = (level.width * level.height) / (GAME_WIDTH * GAME_HEIGHT);
    expect(area).toBeGreaterThanOrEqual(2.4);
    expect(area).toBeLessThanOrEqual(2.8);
    expect(level.width).toBeGreaterThan(level.height);
    for (const map of MAPS.filter((candidate) => candidate !== abyss)) {
      expect(level.width * level.height, map.id).toBeGreaterThanOrEqual(map.level.width * map.level.height);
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
        const join = one.find((p) => two.some((q) => samePoint(p, q)));
        const before = (points: readonly { x: number; y: number }[]) =>
          join ? points.slice(0, points.findIndex((p) => samePoint(p, join)) + 1) : points;
        const other = sample(before(two));
        for (const p of sample(before(one))) {
          if (join && Math.hypot(p.x - join.x, p.y - join.y) < 2 * ROAD_AND_EDGES) continue;
          const nearest = Math.min(...other.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
          expect(nearest, `road ${a} at ${Math.round(p.x)},${Math.round(p.y)} near road ${b}`).toBeGreaterThan(ROAD_AND_EDGES);
        }
      }
    }
  });

  it('has fourteen open and six blocked build slots, each blocked one dearer, and no map has more', () => {
    const open = level.buildSlots.filter((slot) => slot.clearCost === undefined);
    const blocked = level.buildSlots.flatMap((slot) => (slot.clearCost === undefined ? [] : [slot.clearCost]));
    expect(open).toHaveLength(14);
    expect(blocked).toHaveLength(6);
    // The open ones first, so slot numbers 0 to 13 are open, like the bots expect.
    expect(level.buildSlots.slice(0, 14).every((slot) => slot.clearCost === undefined)).toBe(true);
    for (let index = 1; index < blocked.length; index++) expect(blocked[index]).toBeGreaterThan(blocked[index - 1]);
    for (const map of MAPS.filter((candidate) => candidate !== abyss)) {
      expect(level.buildSlots.length, map.id).toBeGreaterThanOrEqual(map.level.buildSlots.length);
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
  it('stay out of every map before the abyss, in their campaigns and in endless mode', () => {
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

describe('the monsters of the dunes and the woods', () => {
  const homes: Record<string, string[]> = {
    sand_worm: ['cursed_dunes', 'withered_woods'],
    drummer: ['cursed_dunes', 'withered_woods'],
    forest_troll: ['withered_woods'],
    swamp_witch: ['withered_woods'],
  };

  it('are sent only by the maps built around them, in their campaigns and in endless mode', () => {
    for (const map of MAPS) {
      const endless = playerLevel(map.id, 'normal', 'endless', {});
      const endlessWaves = Array.from({ length: 80 }, (_, index) => waveAt(endless, index));
      for (const [enemy, maps] of Object.entries(homes)) {
        expect(sentBy(map.level.waves).has(enemy), `${map.id} ${enemy}`).toBe(maps.includes(map.id));
        expect(sentBy(endlessWaves).has(enemy), `${map.id} endless ${enemy}`).toBe(maps.includes(map.id));
      }
    }
  });

  it('are not part of the shared endless schedule', () => {
    for (const group of endlessRules.groups) expect(Object.keys(homes)).not.toContain(group.enemy);
  });
});

describe('the buildings and special towers of a map', () => {
  const NEW_MAPS = ['cursed_dunes', 'withered_woods'];

  it('exist only on the dunes and the woods', () => {
    for (const map of MAPS) {
      const isNew = NEW_MAPS.includes(map.id);
      expect(map.level.structures !== undefined, map.id).toBe(isNew);
      expect(map.level.specialTowers, map.id).toEqual(isNew ? ['fire', 'seismic'] : undefined);
    }
  });

  it.each(NEW_MAPS)('%s: one or two of each kind, clear of roads, slots, heroes, each other and the edges', (id) => {
    const { level } = findMap(id);
    const structures = level.structures!;
    for (const kind of ['shrine', 'nest']) {
      const count = structures.filter((structure) => structure.kind === kind).length;
      expect(count, kind).toBeGreaterThanOrEqual(1);
      expect(count, kind).toBeLessThanOrEqual(2);
    }
    for (const at of structures) {
      const label = `${at.kind} at ${at.x},${at.y}`;
      const away = (p: { x: number; y: number }) => Math.hypot(p.x - at.x, p.y - at.y);
      for (const road of level.paths) expect(nearestOnPath(road, at).away, label).toBeGreaterThanOrEqual(90);
      for (const slot of level.buildSlots) expect(away(slot), label).toBeGreaterThanOrEqual(90);
      for (const hero of level.heroes) expect(away(hero), label).toBeGreaterThanOrEqual(90);
      for (const other of structures) if (other !== at) expect(away(other), label).toBeGreaterThanOrEqual(150);
      expect(Math.min(at.x, level.width - at.x), label).toBeGreaterThanOrEqual(60);
      expect(Math.min(at.y, level.height - at.y), label).toBeGreaterThanOrEqual(60);
    }
  });

  it.each(NEW_MAPS)('%s: a nest is out of reach of where the heroes start, so tearing it down means sending one', (id) => {
    const { level } = findMap(id);
    for (const nest of nestsOf(level)) {
      for (const hero of level.heroes) {
        const reach = level.heroTypes[hero.type].range;
        expect(Math.hypot(hero.x - nest.x, hero.y - nest.y), hero.type).toBeGreaterThan(reach + 100);
      }
      // The first waves teach the map before it wakes.
      expect(nest.fromWave).toBeGreaterThanOrEqual(4);
    }
    // What it sends still has to walk past the crossing the heroes and the first slots guard.
    for (const spot of nestSpots(level)) expect(level.paths[spot.path].length - spot.distance).toBeGreaterThan(1500);
  });

  it('nests send only their own hatchling, which no wave sends and which pays nothing', () => {
    for (const map of MAPS) {
      for (const nest of nestsOf(map.level)) {
        expect(nest.enemy).toBe('hatchling');
        expect(map.level.enemyTypes[nest.enemy]).toMatchObject({ bounty: 0, xp: 0, summoned: true });
      }
      expect(sentBy(map.level.waves).has('hatchling'), map.id).toBe(false);
      for (const group of map.endlessExtras ?? []) expect(group.enemy, map.id).not.toBe('hatchling');
    }
  });
});
