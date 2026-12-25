import { describe, expect, it } from 'vitest';
import { createGame, step } from '../core/simulation';
import { MAPS } from '../data/maps';
import { applyHeroTalents } from '../progress/upgrades';
import { blessedSlots, blessingMotes, emberSpots, THORN_COUNT, thornSpikes } from './talentLooks';

// How the talents show on the map. Drawing only, and all of it from game ticks.

describe('blessed towers', () => {
  const plain = MAPS[0].level;
  const level = applyHeroTalents({ ...plain, startingGold: 10_000 }, { support: 'blessing' });

  function withTower(of: typeof plain) {
    const game = createGame(of, 1);
    step(game, of, [{ type: 'buildTower', slot: 0, tower: 'archery' }]);
    const support = game.heroes.find((hero) => hero.type === 'support')!;
    Object.assign(support, of.buildSlots[0]);
    return { game, support };
  }

  it('are marked while the hero stands near them, and not once it falls or without the talent', () => {
    const { game, support } = withTower(level);
    expect(blessedSlots(game, level)).toEqual([0]);
    support.respawnTicks = 10;
    expect(blessedSlots(game, level)).toEqual([]);
    expect(blessedSlots(withTower(plain).game, plain)).toEqual([]);
  });

  it('have motes that rise and fade, the same ones at the same tick', () => {
    for (let tick = 0; tick < 200; tick += 7) {
      const motes = blessingMotes(tick, 3);
      expect(blessingMotes(tick, 3)).toEqual(motes);
      for (const { rise, alpha } of motes) {
        expect(rise).toBeGreaterThanOrEqual(0);
        expect(alpha).toBeGreaterThanOrEqual(0);
        expect(alpha).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('thorns', () => {
  it('shoot out all around the hero and end where they started', () => {
    expect(thornSpikes(0.5)).toHaveLength(THORN_COUNT);
    const reach = (t: number) => thornSpikes(t)[0].reach;
    expect(reach(0)).toBeCloseTo(0);
    expect(reach(0.5)).toBeGreaterThan(reach(0));
    expect(reach(1)).toBeCloseTo(0);
  });
});

describe('embers', () => {
  it('stay inside the burning ground, wherever it is', () => {
    for (const zone of [{ x: 100, y: 200, radius: 70 }, { x: 7, y: 9, radius: 20 }]) {
      for (const spot of emberSpots(zone)) {
        expect(Math.hypot(spot.x - zone.x, spot.y - zone.y)).toBeLessThanOrEqual(zone.radius);
      }
      expect(emberSpots(zone)).toEqual(emberSpots(zone));
    }
  });
});
