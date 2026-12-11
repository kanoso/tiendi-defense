import { describe, expect, it } from 'vitest';
import { createPath, pointAt } from '../core/path';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { MAPS } from '../data/maps';
import {
  ARRIVAL_DARK_TICKS,
  arrivalDarkness,
  ENTRY_INSET,
  entryPoint,
  isBossArrival,
} from './gates';

const SCREEN = { width: GAME_WIDTH, height: GAME_HEIGHT };

describe('entryPoint', () => {
  it('is where a road from off the left edge is first a little way inside the screen', () => {
    const road = createPath([{ x: -30, y: 100 }, { x: 300, y: 100 }]);
    const entry = entryPoint(road, SCREEN);
    expect(entry.x).toBeCloseTo(ENTRY_INSET, 0);
    expect(entry.y).toBe(100);
    expect(entry.distance).toBeCloseTo(30 + ENTRY_INSET, 0);
    // Facing the way the road goes: right.
    expect(entry.facing).toBe(1);
  });

  it('faces left on a road from off the right edge', () => {
    const road = createPath([{ x: GAME_WIDTH + 30, y: 200 }, { x: 500, y: 200 }]);
    const entry = entryPoint(road, SCREEN);
    expect(entry.x).toBeCloseTo(GAME_WIDTH - ENTRY_INSET, 0);
    expect(entry.facing).toBe(-1);
  });

  it('is on every road of every map, inside the screen, near the edge it comes from', () => {
    for (const map of MAPS) {
      for (const road of map.level.paths) {
        const entry = entryPoint(road, SCREEN);
        const at = pointAt(road, entry.distance);
        expect(entry.x).toBeCloseTo(at.x, 5);
        expect(entry.y).toBeCloseTo(at.y, 5);
        expect(entry.x).toBeGreaterThanOrEqual(ENTRY_INSET - 1);
        expect(entry.x).toBeLessThanOrEqual(GAME_WIDTH - ENTRY_INSET + 1);
        const edge = Math.min(entry.x, GAME_WIDTH - entry.x, entry.y, GAME_HEIGHT - entry.y);
        expect(edge, `${map.id}`).toBeLessThanOrEqual(ENTRY_INSET + 1);
      }
    }
  });
});

describe('isBossArrival', () => {
  const entry = { x: 40, y: 100, distance: 70, facing: 1 as const };

  it('is a boss that has only just come in', () => {
    expect(isBossArrival('boss', 0, entry)).toBe(true);
    expect(isBossArrival('boss', 90, entry)).toBe(true);
  });

  it('is not one already well on its way (a game picked up, a shared game catching up)', () => {
    expect(isBossArrival('boss', 400, entry)).toBe(false);
  });

  it('is only a boss', () => {
    expect(isBossArrival('ogre', 0, entry)).toBe(false);
  });
});

describe('arrivalDarkness', () => {
  it('darkens the map a little, then lets go', () => {
    expect(arrivalDarkness(-1)).toBe(0);
    expect(arrivalDarkness(ARRIVAL_DARK_TICKS)).toBe(0);
    let most = 0;
    for (let age = 0; age < ARRIVAL_DARK_TICKS; age++) most = Math.max(most, arrivalDarkness(age));
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThanOrEqual(0.3);
    expect(arrivalDarkness(ARRIVAL_DARK_TICKS - 2)).toBeLessThan(most);
  });
});
