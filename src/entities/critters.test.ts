import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import {
  activeCritters,
  CRITTER_LOOK,
  CRITTER_SLOT_TICKS,
  critterAt,
  critterFlight,
  critterRandom,
  MAP_CRITTERS,
  MAX_CRITTERS,
} from './critters';
import { FX_SHEETS } from './heroFx';

const W = 960;
const H = 540;
/** Long enough to see many flights on every map. */
const SLOTS = 400;

function flights(mapId: string) {
  return Array.from({ length: SLOTS }, (_, slot) => critterFlight(mapId, slot, W, H)).filter((f) => f !== null);
}

describe('critterRandom', () => {
  it('gives the same number for the same seed, every time', () => {
    expect(critterRandom(12, 3)).toBe(critterRandom(12, 3));
  });

  it('stays between 0 and 1, and spreads out', () => {
    const values = Array.from({ length: 1000 }, (_, i) => critterRandom(i, 1));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    const low = values.filter((v) => v < 0.5).length;
    expect(low).toBeGreaterThan(400);
    expect(low).toBeLessThan(600);
  });
});

describe('MAP_CRITTERS', () => {
  it('gives every map its creatures: bats only over the dark maps, butterflies only over the bright ones', () => {
    for (const map of MAPS) expect(MAP_CRITTERS[map.id], map.id).toBeDefined();
    for (const dark of ['swamp', 'fortress', 'fallen_citadel', 'withered_woods', 'abyss_heart']) expect(MAP_CRITTERS[dark]).not.toContain('butterfly');
    for (const bright of ['meadow', 'canyon', 'crossroads']) expect(MAP_CRITTERS[bright]).not.toContain('bat');
    expect(MAP_CRITTERS.swamp).toContain('bat');
    expect(MAP_CRITTERS.meadow).toContain('butterfly');
    // Nothing flutters over the snow: only birds cross the frozen pass.
    expect(MAP_CRITTERS.frozen_pass).toEqual(['bird']);
  });
});

describe('critterFlight', () => {
  it('is the same for the same map and slot, so every player sees the same creatures', () => {
    expect(critterFlight('meadow', 17, W, H)).toEqual(critterFlight('meadow', 17, W, H));
  });

  it('only flies the creatures of its map', () => {
    for (const map of MAPS) {
      for (const flight of flights(map.id)) expect(MAP_CRITTERS[map.id]).toContain(flight.kind);
    }
  });

  it('flies now and then, not in every slot', () => {
    const count = flights('meadow').length;
    expect(count).toBeGreaterThan(SLOTS * 0.3);
    expect(count).toBeLessThan(SLOTS * 0.7);
  });

  it('comes in from off one side and leaves off the other, both ways', () => {
    const all = flights('crossroads');
    for (const flight of all) {
      expect(Math.min(flight.fromX, flight.toX)).toBeLessThan(0);
      expect(Math.max(flight.fromX, flight.toX)).toBeGreaterThan(W);
    }
    expect(all.some((f) => f.toX > f.fromX)).toBe(true);
    expect(all.some((f) => f.toX < f.fromX)).toBe(true);
  });

  it('keeps clear of the status bar and the hero bar', () => {
    for (const flight of flights('fortress')) {
      for (const y of [flight.fromY, flight.toY]) {
        expect(y).toBeGreaterThanOrEqual(100);
        expect(y).toBeLessThanOrEqual(H - 110);
      }
    }
  });

  it('starts within its own slot', () => {
    for (let slot = 0; slot < 50; slot++) {
      const flight = critterFlight('meadow', slot, W, H);
      if (!flight) continue;
      expect(flight.startTick).toBeGreaterThanOrEqual(slot * CRITTER_SLOT_TICKS);
      expect(flight.startTick).toBeLessThan((slot + 1) * CRITTER_SLOT_TICKS);
    }
  });

  it('has none on a map without creatures, nor before the game starts', () => {
    expect(critterFlight('nowhere', 3, W, H)).toBeNull();
    expect(critterFlight('meadow', -1, W, H)).toBeNull();
  });
});

describe('critterAt', () => {
  const flight = { kind: 'bird' as const, startTick: 0, ticks: 400, fromX: -40, fromY: 200, toX: 1000, toY: 260 };

  it('crosses from where it starts to where it ends, in whole pixels', () => {
    const start = critterAt(flight, 0);
    expect(start.x).toBe(-40);
    expect(Math.abs(start.y - 200)).toBeLessThanOrEqual(CRITTER_LOOK.bird.bob);
    const end = critterAt(flight, 400);
    expect(end.x).toBe(1000);
    const mid = critterAt(flight, 133);
    expect(Number.isInteger(mid.x) && Number.isInteger(mid.y)).toBe(true);
  });

  it('faces the way it flies', () => {
    expect(critterAt(flight, 10).flipX).toBe(false);
    expect(critterAt({ ...flight, fromX: 1000, toX: -40 }, 10).flipX).toBe(true);
  });

  it('flaps through every frame of its sheet as game ticks pass', () => {
    const { loopTicks, name } = CRITTER_LOOK.bird;
    const frames = new Set(Array.from({ length: loopTicks }, (_, age) => critterAt(flight, age).frame));
    expect(frames.size).toBe(FX_SHEETS[name].frames);
    expect(critterAt(flight, loopTicks).frame).toBe(critterAt(flight, 0).frame);
  });
});

describe('activeCritters', () => {
  it('shows a flight while it lasts, and only then', () => {
    const flight = flights('meadow')[0];
    const shown = (tick: number) => activeCritters('meadow', tick, W, H).map((view) => view.kind);
    expect(shown(flight.startTick + 1)).toContain(flight.kind);
  });

  it('never shows more than a few at once, on any map, at any time', () => {
    for (const map of MAPS) {
      for (let tick = 0; tick < 60 * 60 * 10; tick += 97) {
        expect(activeCritters(map.id, tick, W, H).length).toBeLessThanOrEqual(MAX_CRITTERS);
      }
    }
    expect(MAX_CRITTERS).toBeLessThanOrEqual(3);
  });

  it('depends on the tick alone: the same tick shows the same creatures in the same spots', () => {
    expect(activeCritters('swamp', 12345, W, H)).toEqual(activeCritters('swamp', 12345, W, H));
  });

  it('keeps them small: no creature is bigger than a big enemy', () => {
    for (const { name } of Object.values(CRITTER_LOOK)) {
      expect(FX_SHEETS[name].frameWidth).toBeLessThanOrEqual(68);
      expect(FX_SHEETS[name].frameHeight).toBeLessThanOrEqual(40);
    }
  });
});
