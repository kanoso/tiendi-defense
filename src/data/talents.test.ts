import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND, type HeroType } from '../core/simulation';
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

  it('say in their line the very numbers they apply', () => {
    const line = (hero: string, id: string): string => findTalent(hero, id)!.blurb.replaceAll('\u00a0', ' ');
    const { warrior, archer } = heroTypes;
    expect(line('warrior', 'wall')).toContain(`Frena a ${apply('warrior', 'wall').blockCount} enemigos`);
    expect(line('warrior', 'wall')).toContain(`en lugar de ${warrior.blockCount}`);
    expect(line('warrior', 'thorns')).toContain(`${apply('warrior', 'thorns').thorns! * 100} %`);
    const further = Math.round((apply('archer', 'hawk_eye').range / archer.range - 1) * 100);
    expect(line('archer', 'hawk_eye')).toContain(`${further} %`);
    const { zone } = apply('mage', 'embers').abilities[0];
    expect(line('mage', 'embers')).toContain(`${zone!.durationTicks / TICKS_PER_SECOND} segundos`);
    // "Un enemigo más".
    expect(apply('mage', 'overload').chainJumps).toBe(1);
    expect(line('support', 'blessing')).toContain(`${Math.round(apply('support', 'blessing').blessing!.haste * 100)} %`);
    expect(line('support', 'second_life')).toContain(`${apply('support', 'second_life').fasterReturn! * 100} %`);
  });

  it('warn that the thorns are cut down by magic resistance and shields', () => {
    const { blurb } = findTalent('warrior', 'thorns')!;
    expect(blurb).toMatch(/resistencia mágica/);
    expect(blurb).toMatch(/escudos/);
  });

  it('are found only by the hero that has them, whatever the names asked for', () => {
    expect(findTalent('warrior', 'wall')?.name).toBe('Muralla');
    for (const [hero, id] of [['archer', 'wall'], ['warrior', 'nope'], ['dragon', 'wall'], ['constructor', 'name'], ['warrior', '']]) {
      expect(findTalent(hero, id)).toBeNull();
    }
  });
});
