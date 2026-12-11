import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { existsSync, readFileSync } from 'node:fs';
import { BRANCH_STYLE, HERO_SHORT_NAME_MAX, HERO_STYLE, TOWER_SPRITES, towerArt } from './styles';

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
  it('grows the tower with each level', () => {
    expect(towerArt(0, null).body).toBe('tower-1');
    expect(towerArt(1, null).body).toBe('tower-2');
    expect(towerArt(2, null).body).toBe('tower-3');
  });

  it('keeps the biggest tower for the first branch level, and flies the branch banner on it', () => {
    for (const branch of Object.keys(BRANCH_STYLE)) {
      expect(towerArt(3, branch)).toMatchObject({ body: 'tower-3', banner: `banner-${branch}` });
    }
    expect(towerArt(2, null).banner).toBeNull();
  });

  it('gives the last level (5) a look of its own, still flying its branch', () => {
    for (const branch of Object.keys(BRANCH_STYLE)) {
      const fourth = towerArt(3, branch);
      const fifth = towerArt(4, branch);
      expect(fifth.body).not.toBe(fourth.body);
      expect(fifth.banner).not.toBe(fourth.banner);
      expect(fifth.banner).toContain(branch);
    }
  });

  it('lifts the icon onto the front of the wall, higher on a taller tower', () => {
    expect(towerArt(1, null).iconRise).toBeGreaterThan(towerArt(0, null).iconRise);
  });

  it('only names sprites the game loads, all of them drawn', () => {
    const loaded = new Set<string>(TOWER_SPRITES);
    for (const level of [0, 1, 2, 3, 4]) {
      for (const branch of [null, ...Object.keys(BRANCH_STYLE)]) {
        const art = towerArt(level, branch);
        expect(loaded.has(art.body)).toBe(true);
        if (art.banner !== null) expect(loaded.has(art.banner)).toBe(true);
      }
    }
    for (const name of TOWER_SPRITES) expect(existsSync(`public/assets/sprites/${name}.png`)).toBe(true);
  });

  it('stands every tower on the same footprint: as wide as the first, the floor on its bottom row', () => {
    // The PNG header holds the size: width and height at bytes 16 and 20.
    const size = (name: string) => {
      const file = readFileSync(`public/assets/sprites/${name}.png`);
      return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
    };
    const first = size('tower-1');
    for (const level of [0, 1, 2, 3, 4]) {
      const art = towerArt(level, 'ballesta');
      expect(size(art.body).width).toBe(first.width);
      // The banner is drawn over the body from the same floor, so it is the same size.
      if (art.banner !== null) expect(size(art.banner)).toEqual(size(art.body));
    }
  });
});
