import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { HERO_SHORT_NAME_MAX, HERO_STYLE } from './styles';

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
