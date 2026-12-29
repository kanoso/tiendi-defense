import { describe, expect, it } from 'vitest';
import { DIFFICULTY_IDS } from '../data/difficulty';
import { MAPS } from '../data/maps';
import { mergeProgress, sameProgress } from './merge';
import {
  availableStars,
  buyHeroRank,
  chooseTalent,
  chosenTalents,
  emptyProgress,
  heroTalent,
  MAX_TALENT_TIME,
  parseProgress,
  recordVictory,
  serializeProgress,
  TALENT_COST,
  totalStars,
  unlockTalents,
  type Progress,
} from './progress';

/** Three stars on as many maps and difficulties as it takes to have `stars`, a multiple of three. */
function earned(stars: number): Progress {
  let progress = emptyProgress();
  for (const map of MAPS) {
    for (const difficulty of DIFFICULTY_IDS) {
      if (totalStars(progress) < stars) progress = recordVictory(progress, map.id, difficulty, 3);
    }
  }
  return progress;
}

function ranked(progress: Progress, ...heroes: string[]): Progress {
  return heroes.reduce((so, hero) => buyHeroRank(buyHeroRank(buyHeroRank(so, hero), hero), hero), progress);
}

const reread = (progress: unknown): Progress => parseProgress(JSON.stringify(progress));

describe('unlocking and choosing talents', () => {
  it('takes rank 3 and six stars, once', () => {
    const twelve = earned(12);
    expect(unlockTalents(twelve, 'warrior', 1)).toBe(twelve);
    const rank2 = buyHeroRank(buyHeroRank(twelve, 'warrior'), 'warrior');
    expect(unlockTalents(rank2, 'warrior', 1)).toBe(rank2);

    const ready = ranked(twelve, 'warrior');
    expect(availableStars(ready)).toBe(TALENT_COST);
    const unlocked = unlockTalents(ready, 'warrior', 1);
    expect(availableStars(unlocked)).toBe(0);
    expect(heroTalent(unlocked, 'warrior')).toEqual({ chosen: null, at: 1 });
    expect(unlockTalents(unlocked, 'warrior', 2)).toBe(unlocked);
  });

  it('is refused without the stars', () => {
    const nine = ranked(earned(9), 'warrior');
    expect(unlockTalents(nine, 'warrior', 1)).toBe(nine);
  });

  it('lets the player pick one of the two, and change for free', () => {
    const unlocked = unlockTalents(ranked(earned(12), 'warrior'), 'warrior', 1);
    const wall = chooseTalent(unlocked, 'warrior', 'wall', 2);
    expect(chosenTalents(wall)).toEqual({ warrior: 'wall' });
    const thorns = chooseTalent(wall, 'warrior', 'thorns', 3);
    expect(chosenTalents(thorns)).toEqual({ warrior: 'thorns' });
    expect(availableStars(thorns)).toBe(0);
    expect(chosenTalents(unlocked)).toEqual({});
  });

  it('refuses a talent that is locked, unknown or of another hero', () => {
    const ready = ranked(earned(12), 'warrior');
    expect(chooseTalent(ready, 'warrior', 'wall', 1)).toBe(ready);
    const unlocked = unlockTalents(ready, 'warrior', 1);
    for (const id of ['hawk_eye', 'nope', 'constructor']) expect(chooseTalent(unlocked, 'warrior', id, 2)).toBe(unlocked);
  });

  it('picking the one already chosen changes nothing', () => {
    const wall = chooseTalent(unlockTalents(ranked(earned(12), 'warrior'), 'warrior', 1), 'warrior', 'wall', 2);
    expect(chooseTalent(wall, 'warrior', 'wall', 9)).toBe(wall);
  });

  it('a later pick always counts as later, even with a clock set back', () => {
    const wall = chooseTalent(unlockTalents(ranked(earned(12), 'warrior'), 'warrior', 5000), 'warrior', 'wall', 100);
    expect(heroTalent(wall, 'warrior')!.at).toBe(5001);
  });

  it('every talent and rank costs 48 of the 150 stars', () => {
    const heroes = ['warrior', 'archer', 'mage', 'support'];
    const all = heroes.reduce((progress, hero) => unlockTalents(progress, hero, 1), ranked(earned(150), ...heroes));
    expect(totalStars(all)).toBe(150);
    expect(availableStars(all)).toBe(102);
  });
});

describe('reading talents back', () => {
  const chosen = chooseTalent(unlockTalents(ranked(earned(12), 'warrior'), 'warrior', 1), 'warrior', 'wall', 2);

  it('gives back what was saved', () => {
    expect(parseProgress(serializeProgress(chosen))).toEqual(chosen);
  });

  it('finds none in a save from before talents, and keeps the rest', () => {
    const { heroTalents: _, ...old } = chosen;
    const read = reread(old);
    expect(read.heroTalents).toEqual({});
    expect(read.heroRanks).toEqual({ warrior: 3 });
    // The stars are free again, so the player can choose again.
    expect(availableStars(read)).toBe(TALENT_COST);
  });

  it.each<[string, Partial<Progress> | Record<string, unknown>]>([
    ['without rank 3', { heroRanks: { warrior: 2 } }],
    ['unknown', { heroTalents: { warrior: { chosen: 'flight', at: 2 } } }],
    ['of another hero', { heroTalents: { warrior: { chosen: 'embers', at: 2 } } }],
    ['of a hero nobody knows', { heroTalents: { dragon: { chosen: 'wall', at: 2 }, constructor: { chosen: null, at: 1 } } }],
    ['that is no talent at all', { heroTalents: { warrior: 'wall' } }],
    ['in a list', { heroTalents: ['wall'] }],
    ['not paid for', { stars: { meadow: { normal: 3, hard: 3 } } }],
  ])('drops one %s, and never the ranks', (_, change) => {
    const read = reread({ ...chosen, ...change });
    expect(read.heroTalents).toEqual({});
    expect(read.heroRanks).toEqual((change as Partial<Progress>).heroRanks ?? { warrior: 3 });
    expect(availableStars(read)).toBeGreaterThanOrEqual(0);
  });

  it('keeps the latest of those the stars pay for', () => {
    const read = reread({
      ...ranked(earned(18), 'warrior', 'archer'),
      heroTalents: { warrior: { chosen: 'wall', at: 5 }, archer: { chosen: 'hawk_eye', at: 9 } },
    });
    expect(chosenTalents(read)).toEqual({ archer: 'hawk_eye' });
    expect(read.heroRanks).toEqual({ warrior: 3, archer: 3 });
  });

  it.each([-1, 1.5, '5', null, undefined, MAX_TALENT_TIME + 1])('takes a time it cannot trust (%s) for the oldest', (at) => {
    const read = reread({ ...chosen, heroTalents: { warrior: { chosen: 'wall', at } } });
    expect(read.heroTalents).toEqual({ warrior: { chosen: 'wall', at: 0 } });
  });
});

describe('joining the talents of two devices', () => {
  const unlocked = unlockTalents(ranked(earned(12), 'warrior'), 'warrior', 1);
  const both = (a: Progress, b: Progress): Progress => {
    const merged = mergeProgress(a, b);
    expect(mergeProgress(b, a)).toEqual(merged);
    // Joining again changes nothing, so two devices settle.
    expect(sameProgress(mergeProgress(merged, a), merged)).toBe(true);
    expect(sameProgress(mergeProgress(merged, b), merged)).toBe(true);
    expect(availableStars(merged)).toBeGreaterThanOrEqual(0);
    expect(reread(merged)).toEqual(merged);
    return merged;
  };

  it('keeps the one picked last', () => {
    const wall = chooseTalent(unlocked, 'warrior', 'wall', 10);
    const thorns = chooseTalent(wall, 'warrior', 'thorns', 20);
    expect(chosenTalents(both(wall, thorns))).toEqual({ warrior: 'thorns' });
    expect(chosenTalents(both(unlocked, wall))).toEqual({ warrior: 'wall' });
  });

  it('settles a tie the same way on every device', () => {
    const at = (chosen: string | null): Progress => ({ ...unlocked, heroTalents: { warrior: { chosen, at: 7 } } });
    expect(chosenTalents(both(at('wall'), at('thorns')))).toEqual({ warrior: 'thorns' });
    expect(chosenTalents(both(at(null), at('wall')))).toEqual({ warrior: 'wall' });
  });

  it('a pick beats talents unlocked and not chosen, whenever each was', () => {
    // Unlocked again later on a device that had not heard of the pick.
    const picked = chooseTalent(unlocked, 'warrior', 'wall', 10);
    const later: Progress = { ...unlocked, heroTalents: { warrior: { chosen: null, at: 99 } } };
    expect(chosenTalents(both(picked, later))).toEqual({ warrior: 'wall' });
  });

  it('a pick is also the one kept when the stars pay for only one of two heroes', () => {
    const base = ranked(earned(18), 'warrior', 'archer');
    const picked: Progress = { ...base, heroTalents: { warrior: { chosen: 'wall', at: 3 } } };
    const unchosen: Progress = { ...base, heroTalents: { archer: { chosen: null, at: 50 } } };
    expect(both(picked, unchosen).heroTalents).toEqual({ warrior: { chosen: 'wall', at: 3 } });
  });

  it('keeps the talents of each when the stars pay for all', () => {
    const base = ranked(earned(24), 'warrior', 'archer');
    const phone = unlockTalents(base, 'warrior', 3);
    const computer = chooseTalent(unlockTalents(base, 'archer', 4), 'archer', 'hawk_eye', 5);
    expect(Object.keys(both(phone, computer).heroTalents).sort()).toEqual(['archer', 'warrior']);
  });

  it('keeps the latest when they do not, and the ranks of both', () => {
    const base = ranked(earned(18), 'warrior', 'archer');
    const phone = chooseTalent(unlockTalents(base, 'warrior', 3), 'warrior', 'wall', 8);
    const computer = chooseTalent(unlockTalents(base, 'archer', 4), 'archer', 'hawk_eye', 5);
    const merged = both(phone, computer);
    expect(chosenTalents(merged)).toEqual({ warrior: 'wall' });
    expect(merged.heroRanks).toEqual({ warrior: 3, archer: 3 });
  });

  it('a rank bought by a version without talents, with the stars of one, wins over the talent', () => {
    // An older game does not know those stars are spent.
    const talented = chooseTalent(unlocked, 'warrior', 'wall', 9);
    const { heroTalents: _, ...old } = talented;
    const older = ranked(reread(old), 'mage');
    const merged = both(talented, older);
    expect(merged.heroRanks).toEqual({ warrior: 3, mage: 3 });
    expect(merged.heroTalents).toEqual({});
  });

  it('a device that lost its talents gets them back from the other', () => {
    const talented = chooseTalent(unlocked, 'warrior', 'wall', 9);
    expect(both(talented, { ...talented, heroTalents: {} })).toEqual(talented);
  });
});

describe('joining three devices, in any order', () => {
  const talent = (chosen: string | null, at: number) => ({ chosen, at });
  const orders = [[0, 1, 2], [0, 2, 1], [1, 2, 0]] as const;
  const inEveryOrder = (devices: readonly Progress[]): Progress[] =>
    orders.map(([a, b, c]) => mergeProgress(mergeProgress(devices[a], devices[b]), devices[c]));

  it('gives the same talents when the stars pay for every one', () => {
    const base = ranked(earned(36), 'warrior', 'archer');
    const [first, ...rest] = inEveryOrder([
      { ...base, heroTalents: { warrior: talent('wall', 5) } },
      { ...base, heroTalents: { warrior: talent('thorns', 9), archer: talent(null, 20) } },
      { ...base, heroTalents: { archer: talent('hawk_eye', 2), warrior: talent(null, 30) } },
    ]);
    expect(chosenTalents(first)).toEqual({ warrior: 'thorns', archer: 'hawk_eye' });
    for (const other of rest) expect(sameProgress(other, first)).toBe(true);
  });

  it('may lack one the stars did not pay for halfway: the known limit', () => {
    // The first two devices pay for one talent between them; the third brings the stars for both.
    const poor = ranked(earned(18), 'warrior', 'archer');
    const rich = ranked(earned(24), 'warrior', 'archer');
    const results = inEveryOrder([
      { ...poor, heroTalents: { warrior: talent('wall', 5) } },
      { ...poor, heroTalents: { archer: talent('hawk_eye', 9) } },
      rich,
    ]);
    expect(results.map(chosenTalents)).toEqual([
      { archer: 'hawk_eye' },
      { warrior: 'wall', archer: 'hawk_eye' },
      { warrior: 'wall', archer: 'hawk_eye' },
    ]);
    // Nothing else depends on it, and the stars of the missing one are free to choose again.
    for (const { stars, heroRanks } of results) expect({ stars, heroRanks }).toEqual({ stars: rich.stars, heroRanks: rich.heroRanks });
    expect(results.map(availableStars)).toEqual([TALENT_COST, 0, 0]);
  });

  it('never touches ranks or stars, overspends, or puts an older pick over a newer one', () => {
    const heroes = ['warrior', 'archer', 'mage'];
    const picks: Record<string, (string | null)[]> = {
      warrior: ['wall', 'thorns', null],
      archer: ['hawk_eye', 'piercing_arrow', null],
      mage: ['embers', 'overload', null],
    };
    // A small generator of its own, so the devices are the same on every run.
    let seed = 7;
    const next = (below: number): number => (seed = (seed * 48271) % 2147483647) % below;
    const device = (): Progress => {
      const progress = ranked(earned(3 * next(15)), ...heroes.filter(() => next(3) > 0));
      const heroTalents = Object.fromEntries(
        heroes.filter(() => next(2) > 0).map((hero) => [hero, talent(picks[hero][next(3)], next(6))]),
      );
      return reread({ ...progress, heroTalents });
    };
    const without = (progress: Progress): Progress => ({ ...progress, heroTalents: {} });

    for (let round = 0; round < 400; round++) {
      const [a, b] = [device(), device()];
      const merged = mergeProgress(a, b);
      expect(sameProgress(mergeProgress(b, a), merged)).toBe(true);
      expect(sameProgress(without(merged), mergeProgress(without(a), without(b)))).toBe(true);
      expect(availableStars(merged)).toBeGreaterThanOrEqual(0);
      for (const [hero, kept] of Object.entries(merged.heroTalents)) {
        for (const side of [a, b]) {
          const had = heroTalent(side, hero);
          if (had?.chosen) expect(kept.chosen).not.toBeNull();
          if (had?.chosen) expect(kept.at).toBeGreaterThanOrEqual(had.at);
        }
      }
    }
  });
});
