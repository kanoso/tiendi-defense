import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { existsSync, readFileSync } from 'node:fs';
import { BRANCH_STYLE, HERO_SHORT_NAME_MAX, HERO_STYLE, TOWER_SPRITES, TOWER_STYLE, towerArt } from './styles';

describe('hero names', () => {
  const heroTypes = new Set(MAPS.flatMap((map) => Object.keys(map.level.heroTypes)));

  it('cover every hero type the maps use, and only those', () => {
    expect(new Set(Object.keys(HERO_STYLE))).toEqual(heroTypes);
  });

  for (const [type, style] of Object.entries(HERO_STYLE)) {
    it(`${type}: has a full name, a short name and a role`, () => {
      expect(style.name.trim().length).toBeGreaterThan(0);
      expect(style.shortName.trim().length).toBeGreaterThan(0);
      expect(style.role.trim().length).toBeGreaterThan(0);
      // The short name is the same hero, so a player can tell them apart anywhere.
      expect(style.name).toContain(style.shortName);
    });

    it(`${type}: the short name fits the hero bar`, () => {
      expect(style.shortName.length).toBeLessThanOrEqual(HERO_SHORT_NAME_MAX);
    });
  }

  it('gives every hero a short name of its own', () => {
    const shortNames = Object.values(HERO_STYLE).map((style) => style.shortName);
    expect(new Set(shortNames).size).toBe(shortNames.length);
  });
});

describe('towerArt', () => {
  const kinds = Object.keys(TOWER_STYLE);
  const levels = [0, 1, 2, 3, 4];
  // Every kind's branches, as the maps offer them.
  const branchesOf = (kind: string) => [
    ...new Set(MAPS.flatMap((map) => map.level.towerTypes[kind]?.branches?.map((branch) => branch.id) ?? [])),
  ];
  // The PNG header holds the size: width and height at bytes 16 and 20.
  const size = (name: string) => {
    const file = readFileSync(`public/assets/sprites/${name}.png`);
    return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
  };

  it('has art for every kind of tower the maps build, and only those', () => {
    const built = new Set(MAPS.flatMap((map) => Object.keys(map.level.towerTypes)));
    expect(new Set(kinds)).toEqual(built);
  });

  it('gives every kind at every level a body of its own, so both read at a glance', () => {
    const bodies = kinds.flatMap((kind) => levels.map((level) => towerArt(kind, level, null).body));
    expect(new Set(bodies).size).toBe(kinds.length * levels.length);
  });

  it('only names sprites the game loads, all of them drawn', () => {
    const loaded = new Set<string>(TOWER_SPRITES);
    for (const kind of kinds) {
      for (const level of levels) {
        for (const branch of [null, ...branchesOf(kind)]) {
          const art = towerArt(kind, level, branch);
          expect(loaded.has(art.body)).toBe(true);
          if (art.banner !== null) expect(loaded.has(art.banner)).toBe(true);
        }
      }
    }
    for (const name of TOWER_SPRITES) expect(existsSync(`public/assets/sprites/${name}.png`)).toBe(true);
  });

  it('hangs no banner on the base levels, and its branch banner on both branch levels', () => {
    for (const kind of kinds) {
      for (const level of [0, 1, 2]) expect(towerArt(kind, level, null).banner).toBeNull();
      for (const branch of branchesOf(kind)) {
        const fourth = towerArt(kind, 3, branch);
        const fifth = towerArt(kind, 4, branch);
        expect(fourth.banner).toBe(`banner-${branch}`);
        expect(fifth.banner).toBe(`banner5-${branch}`);
        expect(fifth.body).not.toBe(fourth.body);
      }
    }
  });

  it('gives every branch of every kind a banner of its own', () => {
    const banners = kinds.flatMap((kind) =>
      branchesOf(kind).flatMap((branch) => [towerArt(kind, 3, branch).banner, towerArt(kind, 4, branch).banner]),
    );
    expect(new Set(banners).size).toBe(banners.length);
    expect(banners.length).toBe(2 * Object.keys(BRANCH_STYLE).length);
  });

  it('stands every tower on the same footprint, the floor on its bottom row, each level taller than the last', () => {
    const width = size(towerArt(kinds[0], 0, null).body).width;
    for (const kind of kinds) {
      let height = 0;
      for (const level of levels) {
        const body = size(towerArt(kind, level, null).body);
        expect(body.width).toBe(width);
        // Every level a visible step up; the branch levels may keep the height and grow otherwise.
        if (level <= 2) expect(body.height).toBeGreaterThan(height);
        else expect(body.height).toBeGreaterThanOrEqual(height);
        height = body.height;
        // The banner is drawn over the body from the same floor, so it is the same size.
        for (const branch of branchesOf(kind)) {
          const banner = towerArt(kind, level, branch).banner;
          if (banner !== null) expect(size(banner)).toEqual(body);
        }
      }
    }
  });
});
