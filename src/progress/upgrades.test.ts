import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { TALENTS } from '../data/talents';
import { applyHeroRanks, applyHeroTalents, RANK_BONUS } from './upgrades';

const level = MAPS[0].level;

describe('applyHeroRanks', () => {
  it('leaves heroes without ranks as they are', () => {
    expect(applyHeroRanks(level, {}).heroTypes).toEqual(level.heroTypes);
  });

  it('raises the damage and health of a ranked hero', () => {
    const upgraded = applyHeroRanks(level, { warrior: 2 }).heroTypes.warrior;
    const base = level.heroTypes.warrior;
    expect(upgraded.damage).toBeCloseTo(base.damage * (1 + 2 * RANK_BONUS.damage));
    expect(upgraded.maxHp).toBe(Math.round(base.maxHp * (1 + 2 * RANK_BONUS.health)));
  });

  it('raises the damage of its abilities, zones included', () => {
    const upgraded = applyHeroRanks(level, { mage: 1 }).heroTypes.mage;
    const base = level.heroTypes.mage;
    const boost = 1 + RANK_BONUS.damage;
    expect(upgraded.abilities[0].damage).toBeCloseTo(base.abilities[0].damage * boost);
    expect(upgraded.abilities[1].zone?.damage).toBeCloseTo(base.abilities[1].zone!.damage * boost);
  });

  it('shortens the cooldown of its abilities', () => {
    const upgraded = applyHeroRanks(level, { archer: 3 }).heroTypes.archer;
    const base = level.heroTypes.archer;
    expect(upgraded.abilities[0].cooldownTicks).toBe(
      Math.round(base.abilities[0].cooldownTicks * (1 - 3 * RANK_BONUS.cooldown)),
    );
    expect(upgraded.abilities[0].cooldownTicks).toBeLessThan(base.abilities[0].cooldownTicks);
  });

  it('touches only the heroes that have ranks', () => {
    const upgraded = applyHeroRanks(level, { warrior: 3 });
    expect(upgraded.heroTypes.mage).toEqual(level.heroTypes.mage);
  });

  it('ignores ranks for heroes the level does not have', () => {
    expect(applyHeroRanks(level, { dragon: 3 }).heroTypes).toEqual(level.heroTypes);
  });

  it('does not change the level it was given', () => {
    const before = structuredClone(level.heroTypes);
    applyHeroRanks(level, { warrior: 3, mage: 3 });
    expect(level.heroTypes).toEqual(before);
  });
});

describe('applyHeroTalents', () => {
  it('leaves every map as it is when none was chosen', () => {
    for (const map of MAPS) expect(applyHeroTalents(map.level, {})).toBe(map.level);
  });

  it('changes only the hero whose talent it is, and not the level it was given', () => {
    const before = structuredClone(level.heroTypes);
    const talented = applyHeroTalents(level, { warrior: 'wall' });
    expect(talented.heroTypes).toEqual({ ...level.heroTypes, warrior: { ...level.heroTypes.warrior, blockCount: 3 } });
    expect(level.heroTypes).toEqual(before);
  });

  it('ignores a talent or a hero nobody has', () => {
    const nobodys: Record<string, string>[] = [{ warrior: 'nope' }, { dragon: 'wall' }, { warrior: 'embers' }];
    for (const talents of nobodys) {
      expect(applyHeroTalents(level, talents).heroTypes).toEqual(level.heroTypes);
    }
  });

  it('ranks make the burning ground stronger too', () => {
    const talented = applyHeroTalents(level, { mage: 'embers' });
    const burn = talented.heroTypes.mage.abilities[0].zone!.burn!;
    const ranked = applyHeroRanks(talented, { mage: 3 }).heroTypes.mage.abilities[0].zone!.burn!;
    expect(ranked.damage).toBeCloseTo(burn.damage * (1 + 3 * RANK_BONUS.damage));
    expect(ranked.durationTicks).toBe(burn.durationTicks);
  });

  it('a rank keeps every trait a talent gave', () => {
    for (const [hero, pair] of Object.entries(TALENTS)) {
      for (const { id } of pair) {
        const talented = applyHeroTalents(level, { [hero]: id }).heroTypes[hero];
        const ranked = applyHeroRanks(applyHeroTalents(level, { [hero]: id }), { [hero]: 3 }).heroTypes[hero];
        expect(Object.keys(ranked).sort(), id).toEqual(Object.keys(talented).sort());
      }
    }
  });
});
