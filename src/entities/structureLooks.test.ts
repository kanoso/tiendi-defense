import { describe, expect, it } from 'vitest';
import { createGame, nestsOf, shrinesOf, type Level } from '../core/simulation';
import { MAPS } from '../data/maps';
import { fallenNests, flameTongues, fallenNestNotice, nestLook, shrinePulse } from './structureLooks';

// How a map's own buildings show what they are doing. Drawing only.

const dunes = MAPS.find((map) => map.id === 'cursed_dunes')!;
const woods = MAPS.find((map) => map.id === 'withered_woods')!;

describe('the look of a shrine', () => {
  it('is an oasis on the dunes and a ring of old stones in the woods', () => {
    expect(shrinesOf(dunes.level).map((shrine) => shrine.look)).toEqual(['oasis']);
    expect(shrinesOf(woods.level).map((shrine) => shrine.look)).toEqual(['stones']);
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

describe('the notice when a nest falls', () => {
  // Two nests that pay differently, so the wrong one shows.
  const level: Level = {
    ...woods.level,
    structures: nestsOf(woods.level).map((nest, index) => ({ ...nest, bounty: index === 0 ? 100 : 250 })),
  };

  it('says nothing while no other nest has fallen', () => {
    const game = createGame(level, 1);
    expect(fallenNests(game, level)).toEqual([]);
    expect(fallenNestNotice([], game, level)).toBeNull();
    game.nests![0].hp = 0;
    expect(fallenNestNotice(fallenNests(game, level), game, level)).toBeNull();
  });

  it('tells of the one that just fell, whichever fell before it', () => {
    const game = createGame(level, 1);
    game.nests![0].hp = 0;
    const before = fallenNests(game, level);
    game.nests![1].hp = 0;
    expect(fallenNestNotice(before, game, level)).toBe('¡Nido destruido! +250 de oro');
    expect(fallenNestNotice([1], game, level)).toBe('¡Nido destruido! +100 de oro');
  });

  it('tells of both when they fall at once', () => {
    const game = createGame(level, 1);
    for (const nest of game.nests!) nest.hp = 0;
    expect(fallenNestNotice([], game, level)).toBe('¡2 nidos destruidos! +350 de oro');
  });

  it('has nothing to tell on a map without nests', () => {
    const game = createGame(MAPS[0].level, 1);
    expect(fallenNests(game, MAPS[0].level)).toEqual([]);
    expect(fallenNestNotice([], game, MAPS[0].level)).toBeNull();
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
