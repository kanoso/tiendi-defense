import { describe, expect, it } from 'vitest';
import { createPath, pointAt } from '../core/path';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { findMap, MAPS } from '../data/maps';
import { FX_SHEETS } from './heroFx';
import {
  ARRIVAL_DARK_TICKS,
  arrivalDarkness,
  ENTRY_INSET,
  entryPoint,
  GATE_FLARE_TICKS,
  GATE_LOOP_TICKS,
  gateFlare,
  gateFrame,
  gateOfRoad,
  gateScale,
  isBossArrival,
  isFreshSpawn,
  portalRect,
} from './gates';
import { FOOT_DROP } from './units';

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

  it('is on every road of every map, inside its world, near the edge it comes from', () => {
    for (const map of MAPS) {
      const world = map.level;
      for (const road of world.paths) {
        const start = road.points[0];
        // The heart of the abyss's portal roads start inside the world: their gate is the portal.
        if (start.x >= 0 && start.x <= world.width && start.y >= 0 && start.y <= world.height) continue;
        const entry = entryPoint(road, world);
        const at = pointAt(road, entry.distance);
        expect(entry.x).toBeCloseTo(at.x, 5);
        expect(entry.y).toBeCloseTo(at.y, 5);
        expect(entry.x).toBeGreaterThanOrEqual(ENTRY_INSET - 1);
        expect(entry.x).toBeLessThanOrEqual(world.width - ENTRY_INSET + 1);
        const edge = Math.min(entry.x, world.width - entry.x, entry.y, world.height - entry.y);
        expect(edge, `${map.id}`).toBeLessThanOrEqual(ENTRY_INSET + 1);
      }
    }
  });

  it('is where the road starts when it starts at a portal inside the world', () => {
    const abyss = findMap('abyss_heart');
    for (const road of abyss.level.paths.slice(0, 2)) {
      const entry = entryPoint(road, abyss.level);
      expect(entry).toMatchObject({ x: road.points[0].x, y: road.points[0].y, distance: 0 });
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

describe('isFreshSpawn', () => {
  const entry = { x: 40, y: 100, distance: 70, facing: 1 as const };

  it('is an enemy first seen at its gate, not one first seen down the road (a zombie bursting, a catch-up)', () => {
    expect(isFreshSpawn(0, entry)).toBe(true);
    expect(isFreshSpawn(300, entry)).toBe(false);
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

describe('gateFrame', () => {
  const frames = FX_SHEETS['horde-portal'].frames;

  it('plays the whole loop over and over, following game ticks', () => {
    expect(gateFrame(0)).toBe(0);
    expect(gateFrame(GATE_LOOP_TICKS - 1)).toBe(frames - 1);
    expect(gateFrame(GATE_LOOP_TICKS)).toBe(0);
    expect(gateFrame(GATE_LOOP_TICKS * 7 + 1)).toBe(gateFrame(1));
  });

  it('starts each gate at its own point of the loop', () => {
    expect(gateFrame(0, 1)).not.toBe(gateFrame(0, 0));
  });

  it('turns slowly, as pixelfx plays it (15 frames a second)', () => {
    expect(GATE_LOOP_TICKS / frames).toBe(4);
  });
});

describe('gateFlare', () => {
  it('flares when the Horde comes through, then dies down', () => {
    expect(gateFlare(null)).toBe(0);
    expect(gateFlare(-1)).toBe(0);
    expect(gateFlare(0)).toBeGreaterThan(0.3);
    expect(gateFlare(GATE_FLARE_TICKS / 2)).toBeLessThan(gateFlare(0));
    expect(gateFlare(GATE_FLARE_TICKS)).toBe(0);
  });
});

describe('portalRect', () => {
  it('is the drawn part of the portal round the gate, standing on the floor under it', () => {
    const rect = portalRect({ x: 926, y: 90, distance: 0, facing: -1 });
    // Wider than a unit and about as tall as a big one, centred on the gate.
    expect(rect.right - rect.left).toBeGreaterThan(50);
    expect(rect.bottom - rect.top).toBeGreaterThan(50);
    expect((rect.left + rect.right) / 2).toBeCloseTo(926, -1);
    // The floor (where the units' feet are) is near its bottom.
    expect(rect.bottom).toBeGreaterThanOrEqual(90 + FOOT_DROP);
    expect(rect.bottom).toBeLessThan(90 + FOOT_DROP + 10);
  });

  it('fits within the frame of the portal sheet', () => {
    const sheet = FX_SHEETS['horde-portal'];
    const rect = portalRect({ x: 0, y: 0, distance: 0, facing: 1 });
    expect(rect.left).toBeGreaterThanOrEqual(-sheet.pivotX);
    expect(rect.right).toBeLessThanOrEqual(sheet.frameWidth - sheet.pivotX);
    expect(rect.top).toBeGreaterThanOrEqual(FOOT_DROP - sheet.pivotY);
    expect(rect.bottom).toBeLessThanOrEqual(FOOT_DROP + sheet.frameHeight - sheet.pivotY);
  });
});

describe('gates shared by roads', () => {
  it('stands one gate where several roads come out of the same spot, and one per road elsewhere', () => {
    const at = (x: number, y: number) => ({ x, y, distance: 0, facing: 1 as const });
    expect(gateOfRoad([at(768, 400), at(768, 400), at(-10, 130), at(970, 130)])).toEqual([0, 0, 1, 2]);
    expect(gateOfRoad([at(1, 2), at(3, 4)])).toEqual([0, 1]);
  });

  it('draws the Horde\'s own portal, out on the map, larger than a gate at its edge', () => {
    expect(gateScale({ x: 768, y: 400, distance: 0, facing: 1 })).toBeGreaterThan(1);
    expect(gateScale({ x: 34, y: 130, distance: 64, facing: 1 })).toBe(1);
  });

  it('greets the Lord of the Portal like a boss when he comes through', () => {
    const entry = { x: 0, y: 0, distance: 0, facing: 1 as const };
    expect(isBossArrival('portal_lord', 0, entry)).toBe(true);
    expect(isBossArrival('shield_bearer', 0, entry)).toBe(false);
  });
});
