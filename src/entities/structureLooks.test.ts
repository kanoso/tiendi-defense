import { describe, expect, it } from 'vitest';
import { createGame, nestsOf } from '../core/simulation';
import { MAPS } from '../data/maps';
import { flameTongues, nestLook, shrineLook, shrinePulse } from './structureLooks';

// How a map's own buildings show what they are doing. Drawing only.

const dunes = MAPS.find((map) => map.id === 'cursed_dunes')!;

describe('the look of a shrine', () => {
  it('is an oasis on the dunes and a ring of old stones in the woods', () => {
    expect(shrineLook('cursed_dunes')).toBe('oasis');
    expect(shrineLook('withered_woods')).toBe('stones');
  });

  it('pulses once every time it heals, from game time alone', () => {
    expect(shrinePulse(120, 60)).toBe(0);
    expect(shrinePulse(150, 60)).toBe(0.5);
    expect(shrinePulse(179, 60)).toBeLessThan(1);
  });
});

describe('the look of a nest', () => {
  const nest = nestsOf(dunes.level)[0];

  it('shows no bar while whole, a bar once hurt, and ruins once destroyed', () => {
    const game = createGame(dunes.level, 1);
    expect(nestLook(game, nest, 0)).toEqual({ standing: true, awake: false, health: null });
    game.nests![0].hp = nest.maxHp / 2;
    game.waveIndex = nest.fromWave! - 1;
    expect(nestLook(game, nest, 0)).toEqual({ standing: true, awake: true, health: 0.5 });
    game.nests![0].hp = 0;
    expect(nestLook(game, nest, 0)).toEqual({ standing: false, awake: false, health: null });
  });
});

describe('the flames on a burning enemy', () => {
  it('flicker with game time, still in a pause, each enemy on its own', () => {
    expect(flameTongues(40, 3, 12)).toEqual(flameTongues(40, 3, 12));
    expect(flameTongues(40, 3, 12)).not.toEqual(flameTongues(48, 3, 12));
    expect(flameTongues(40, 3, 12)).not.toEqual(flameTongues(40, 4, 12));
    for (const { dx, height } of flameTongues(40, 3, 12)) {
      expect(Math.abs(dx)).toBeLessThanOrEqual(12);
      expect(height).toBeGreaterThan(0);
    }
  });
});
