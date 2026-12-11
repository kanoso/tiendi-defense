import { describe, expect, it } from 'vitest';
import { overlaps, shiftClear, type Rect } from './hudLayout';

const box = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom });

describe('overlaps', () => {
  it('tells boxes that share area from those that only touch or lie apart', () => {
    expect(overlaps(box(0, 0, 10, 10), box(5, 5, 15, 15))).toBe(true);
    expect(overlaps(box(0, 0, 10, 10), box(10, 0, 20, 10))).toBe(false);
    expect(overlaps(box(0, 0, 10, 10), box(0, 20, 10, 30))).toBe(false);
  });

  it('counts boxes closer than a margin as touching', () => {
    expect(overlaps(box(0, 0, 10, 10), box(12, 0, 20, 10), 3)).toBe(true);
    expect(overlaps(box(0, 0, 10, 10), box(14, 0, 20, 10), 3)).toBe(false);
  });
});

describe('shiftClear', () => {
  const portal = box(896, 52, 957, 111);

  it('leaves a box that is already clear where it is', () => {
    expect(shiftClear(box(836, 10, 944, 30), [portal], 'right', 6)).toBe(0);
  });

  it('moves a box hung from the right edge leftwards, just clear of what it covered', () => {
    const shift = shiftClear(box(836, 50, 944, 69), [portal], 'right', 6);
    expect(shift).toBe(896 - 6 - 944);
  });

  it('moves a box hung from the left edge rightwards', () => {
    expect(shiftClear(box(16, 44, 491, 82), [box(4, 72, 65, 131)], 'left', 6)).toBe(65 + 6 - 16);
  });

  it('keeps moving past obstacles it runs into on the way', () => {
    const obstacles = [box(90, 0, 100, 10), box(70, 0, 88, 10)];
    const shift = shiftClear(box(80, 0, 95, 10), obstacles, 'right', 2);
    // Clear of both: its right edge ends 2 px left of the further one.
    expect(95 + shift).toBe(70 - 2);
  });

  it('ignores obstacles above or below it', () => {
    expect(shiftClear(box(836, 10, 944, 40), [portal], 'right', 6)).toBe(0);
  });
});
