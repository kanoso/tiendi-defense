import { describe, expect, it } from 'vitest';
import type { HeroType } from '../core/simulation';
import { MAPS } from './maps';
import { findTalent, TALENTS } from './talents';

const heroTypes = MAPS[0].level.heroTypes;
const apply = (hero: string, id: string): HeroType => findTalent(hero, id)!.apply(heroTypes[hero]);

describe('the talents of the heroes', () => {
  it('are two for every hero, each with a name and a short line', () => {
    expect(Object.keys(TALENTS).sort()).toEqual(Object.keys(heroTypes).sort());
    const all = Object.values(TALENTS).flat();
    expect(new Set(all.map((talent) => talent.id)).size).toBe(8);
    for (const pair of Object.values(TALENTS)) expect(pair).toHaveLength(2);
    for (const { name, blurb } of all) {
      expect(name).not.toBe('');
      expect(blurb.length).toBeLessThanOrEqual(90);
    }
  });

  it('change their hero and never the values they were given', () => {
    const before = structuredClone(heroTypes);
    for (const [hero, pair] of Object.entries(TALENTS)) {
      for (const talent of pair) expect(talent.apply(heroTypes[hero]), talent.id).not.toEqual(heroTypes[hero]);
    }
    expect(heroTypes).toEqual(before);
  });

  it('do what they say', () => {
    expect(apply('warrior', 'wall').blockCount).toBe(3);
    expect(apply('warrior', 'thorns').thorns).toBeGreaterThan(0);
    expect(apply('archer', 'hawk_eye').range).toBeGreaterThan(heroTypes.archer.range);
    expect(apply('archer', 'piercing_arrow').armorPierce).toBe(1);
    expect(apply('mage', 'embers').abilities[0].zone?.burn?.damage).toBeGreaterThan(0);
    expect(apply('mage', 'embers').abilities[1]).toEqual(heroTypes.mage.abilities[1]);
    expect(apply('mage', 'overload').chainJumps).toBe(1);
    expect(apply('support', 'blessing').blessing!.haste).toBeGreaterThan(0);
    expect(apply('support', 'second_life').fasterReturn).toBeGreaterThan(0);
  });

  it('are found only by the hero that has them, whatever the names asked for', () => {
    expect(findTalent('warrior', 'wall')?.name).toBe('Muralla');
    for (const [hero, id] of [['archer', 'wall'], ['warrior', 'nope'], ['dragon', 'wall'], ['constructor', 'name'], ['warrior', '']]) {
      expect(findTalent(hero, id)).toBeNull();
    }
  });
});
