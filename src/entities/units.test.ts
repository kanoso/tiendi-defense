import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bodyCenterRise,
  FOOT_DROP,
  frameCount,
  FRAME_SPACING,
  headRise,
  HIT_FLASH_TICKS,
  IDLE_TICKS_PER_FRAME,
  BURST_DEPTH,
  remainsDepth,
  RUN_TICKS_PER_FRAME,
  tapsUnit,
  ticksSinceHit,
  towerDepths,
  trackHit,
  UNIT_SHEETS,
  unitDepth,
  unitFrame,
  type UnitSheet,
} from './units';

const knight: UnitSheet = { frameWidth: 16, frameHeight: 28, bodyRows: 22, hasHit: true };
const goblin: UnitSheet = { frameWidth: 16, frameHeight: 16, bodyRows: 12, hasHit: false };
const standing = { moving: false, ticksSinceHit: null };
const walking = { moving: true, ticksSinceHit: null };

describe('unitFrame', () => {
  it('loops the four idle frames while the unit stands', () => {
    const frames = [0, 1, 2, 3, 4].map((step) => unitFrame(knight, standing, step * IDLE_TICKS_PER_FRAME, 0));
    expect(frames).toEqual([0, 1, 2, 3, 0]);
  });

  it('loops the four run frames, faster, while the unit moves', () => {
    expect(RUN_TICKS_PER_FRAME).toBeLessThan(IDLE_TICKS_PER_FRAME);
    const frames = [0, 1, 2, 3, 4].map((step) => unitFrame(knight, walking, step * RUN_TICKS_PER_FRAME, 0));
    expect(frames).toEqual([4, 5, 6, 7, 4]);
  });

  it('holds a frame for as long as the game tick does not advance', () => {
    // Frames follow game ticks, not the clock, so a paused game holds still.
    expect(unitFrame(knight, walking, 123, 2)).toBe(unitFrame(knight, walking, 123, 2));
    expect(unitFrame(knight, walking, RUN_TICKS_PER_FRAME - 1, 0)).toBe(unitFrame(knight, walking, 0, 0));
  });

  it('puts units with different seeds out of step', () => {
    const frames = new Set([0, 1, 2, 3].map((seed) => unitFrame(goblin, walking, 0, seed)));
    expect(frames.size).toBeGreaterThan(1);
  });

  it('flashes the hit frame for a moment after a hit, where the sheet has one', () => {
    expect(unitFrame(knight, { moving: true, ticksSinceHit: 0 }, 50, 0)).toBe(8);
    expect(unitFrame(knight, { moving: false, ticksSinceHit: HIT_FLASH_TICKS - 1 }, 50, 0)).toBe(8);
    expect(unitFrame(knight, { moving: false, ticksSinceHit: HIT_FLASH_TICKS }, 50, 0)).toBe(
      unitFrame(knight, standing, 50, 0),
    );
  });

  it('ignores hits on sheets without a hit frame', () => {
    expect(unitFrame(goblin, { moving: false, ticksSinceHit: 0 }, 50, 0)).toBe(unitFrame(goblin, standing, 50, 0));
  });

  it('ignores a hit from the future, as after the game is replaced by an older copy', () => {
    expect(unitFrame(knight, { moving: false, ticksSinceHit: -3 }, 50, 0)).toBe(unitFrame(knight, standing, 50, 0));
  });
});

describe('trackHit', () => {
  it('records the tick when health drops', () => {
    expect(trackHit({ hp: 100, hitTick: null }, 90, 40)).toEqual({ hp: 90, hitTick: 40 });
  });

  it('keeps the previous hit when health stays or rises', () => {
    expect(trackHit({ hp: 90, hitTick: 12 }, 90, 40)).toEqual({ hp: 90, hitTick: 12 });
    expect(trackHit({ hp: 90, hitTick: 12 }, 100, 40)).toEqual({ hp: 100, hitTick: 12 });
  });

  it('forgets a hit later than the game, so a rewound shared game does not replay it', () => {
    // The server sent tick 900 after this copy had seen a hit at 995.
    expect(trackHit({ hp: 90, hitTick: 995 }, 90, 900)).toEqual({ hp: 90, hitTick: null });
  });

  it('feeds unitFrame a hit that shows, then wears off', () => {
    let state = trackHit({ hp: 100, hitTick: null }, 80, 50);
    const frameAt = (tick: number) => {
      state = trackHit(state, 80, tick);
      return unitFrame(knight, { moving: false, ticksSinceHit: ticksSinceHit(state, tick) }, tick, 0);
    };
    expect(frameAt(50)).toBe(8);
    expect(frameAt(50 + HIT_FLASH_TICKS - 1)).toBe(8);
    expect(frameAt(50 + HIT_FLASH_TICKS)).not.toBe(8);
  });

  it('has no time since a hit before the first one', () => {
    expect(ticksSinceHit({ hp: 100, hitTick: null }, 50)).toBeNull();
  });
});

describe('tapsUnit', () => {
  const at = { x: 100, y: 200 };
  // A hero: a 15 px body, taps up to 10 px away still count.
  const tap = (x: number, y: number, sheet: UnitSheet = knight) => tapsUnit({ x, y }, at, sheet, 2, 15, 10);

  it('counts a tap on the very top of a tall head', () => {
    expect(tap(100, 200 - headRise(knight, 2) + 1)).toBe(true);
  });

  it('counts a tap on the feet and anywhere the old circle reached', () => {
    expect(tap(100, 200 + FOOT_DROP)).toBe(true);
    expect(tap(100, 225)).toBe(true);
    expect(tap(125, 200)).toBe(true);
  });

  it('misses a tap well above the head, below the feet or to the side', () => {
    expect(tap(100, 200 - headRise(knight, 2) - 11)).toBe(false);
    expect(tap(100, 226)).toBe(false);
    expect(tap(126, 200)).toBe(false);
    expect(tap(126, 190)).toBe(false);
  });

  it('is the old circle for a unit whose head stays inside it', () => {
    expect(tap(100, 175, goblin)).toBe(true);
    expect(tap(100, 174, goblin)).toBe(false);
  });
});

describe('unit layout', () => {
  it('stands the feet a fixed distance below the map point', () => {
    // 22 rows drawn twice as large reach 44 px up from the feet.
    expect(headRise(knight, 2)).toBe(44 - FOOT_DROP);
    expect(bodyCenterRise(knight, 2)).toBe(22 - FOOT_DROP);
  });
});

describe('unitDepth', () => {
  const height = 540;

  it('draws a unit lower on the screen in front of one higher up', () => {
    expect(unitDepth(300, false, height)).toBeGreaterThan(unitDepth(299, false, height));
  });

  it('gives the same depth to feet on the same pixel, so slow drift does not reorder units', () => {
    expect(unitDepth(300.1, false, height)).toBe(unitDepth(300.4, false, height));
    expect(unitDepth(300.2, true, height)).toBe(unitDepth(299.8, true, height));
  });

  it('keeps flyers above every unit on the ground', () => {
    expect(unitDepth(0, true, height)).toBeGreaterThan(unitDepth(height, false, height));
  });

  it('stays above the shadows and below the hero labels and the marks', () => {
    for (const flying of [false, true]) {
      for (const feet of [-50, 0, height, height + 50]) {
        expect(unitDepth(feet, flying, height)).toBeGreaterThan(2);
        expect(unitDepth(feet, flying, height)).toBeLessThan(3);
      }
    }
  });
});

describe('towerDepths', () => {
  const height = 540;

  it('draws a tower among the walking units by where it stands: in front of one higher up, behind one lower down', () => {
    const tower = towerDepths(300, height);
    for (const part of [tower.base, tower.banner, tower.icon]) {
      expect(part).toBeGreaterThan(unitDepth(299, false, height));
      expect(part).toBeLessThan(unitDepth(301, false, height));
    }
  });

  it('puts a unit standing on the same row as its foot in front of it', () => {
    const tower = towerDepths(300, height);
    expect(Math.max(tower.base, tower.banner, tower.icon)).toBeLessThan(unitDepth(300, false, height));
  });

  it('draws the banner over the tower and the icon over both', () => {
    const tower = towerDepths(300, height);
    expect(tower.banner).toBeGreaterThan(tower.base);
    expect(tower.icon).toBeGreaterThan(tower.banner);
  });

  it('keeps every part of a tower in front of the bodies and bursts on the ground, and behind every flyer', () => {
    for (const feet of [-50, 0, 300, height, height + 50]) {
      const tower = towerDepths(feet, height);
      expect(tower.base).toBeGreaterThan(remainsDepth(height, height));
      expect(tower.base).toBeGreaterThan(BURST_DEPTH);
      expect(tower.icon).toBeLessThan(unitDepth(0, true, height));
    }
  });
});

describe('UNIT_SHEETS', () => {
  // The PNG header holds the size: width and height at bytes 16 and 20.
  const pngSize = (name: string) => {
    const file = readFileSync(new URL(`../../public/assets/sprites/${name}.png`, import.meta.url));
    return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
  };

  it.each(Object.entries(UNIT_SHEETS))('matches the strip in %s.png', (name, sheet) => {
    const count = frameCount(sheet);
    expect(pngSize(name)).toEqual({
      width: count * sheet.frameWidth + (count - 1) * FRAME_SPACING,
      height: sheet.frameHeight,
    });
  });
});
