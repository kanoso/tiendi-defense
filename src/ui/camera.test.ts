import { describe, expect, it } from 'vitest';
import {
  canScroll,
  centerViewOn,
  clampView,
  DOUBLE_PRESS_MS,
  DRAG_THRESHOLD,
  isDoublePress,
  KEY_PAN_SPEED,
  keyPan,
  PointerPan,
  STALE_PRESS_MS,
  startView,
} from './camera';

const SCREEN = { width: 960, height: 540 };
const BIG = { width: 1344, height: 756 };

describe('whether a map scrolls', () => {
  it('does not when its world is the screen', () => {
    expect(canScroll(SCREEN, SCREEN)).toBe(false);
  });

  it('does when its world is larger in either direction', () => {
    expect(canScroll(BIG, SCREEN)).toBe(true);
    expect(canScroll({ width: 960, height: 700 }, SCREEN)).toBe(true);
    expect(canScroll({ width: 1200, height: 540 }, SCREEN)).toBe(true);
  });
});

describe('keeping the view inside the world', () => {
  it('leaves a view that is already inside alone', () => {
    expect(clampView({ x: 100, y: 50 }, BIG, SCREEN)).toEqual({ x: 100, y: 50 });
  });

  it('stops at every edge of the world', () => {
    expect(clampView({ x: -40, y: -10 }, BIG, SCREEN)).toEqual({ x: 0, y: 0 });
    expect(clampView({ x: 5000, y: 5000 }, BIG, SCREEN)).toEqual({ x: 384, y: 216 });
  });

  it('never moves on a world no larger than the screen', () => {
    expect(clampView({ x: 30, y: -30 }, SCREEN, SCREEN)).toEqual({ x: 0, y: 0 });
  });

  it('keeps whole pixels, so the board never blurs', () => {
    expect(clampView({ x: 10.6, y: 3.2 }, BIG, SCREEN)).toEqual({ x: 11, y: 3 });
  });
});

describe('centering the view on a point', () => {
  it('puts the point in the middle of the screen', () => {
    expect(centerViewOn({ x: 672, y: 378 }, BIG, SCREEN)).toEqual({ x: 192, y: 108 });
  });

  it('stops at the edges rather than show past the world', () => {
    expect(centerViewOn({ x: 10, y: 10 }, BIG, SCREEN)).toEqual({ x: 0, y: 0 });
    expect(centerViewOn({ x: 1340, y: 750 }, BIG, SCREEN)).toEqual({ x: 384, y: 216 });
  });

  it('starts a game on the middle of the heroes', () => {
    const heroes = [
      { x: 600, y: 400 },
      { x: 700, y: 420 },
      { x: 650, y: 380 },
      { x: 690, y: 440 },
    ];
    expect(startView(heroes, BIG, SCREEN)).toEqual(centerViewOn({ x: 660, y: 410 }, BIG, SCREEN));
    expect(startView([], BIG, SCREEN)).toEqual(centerViewOn({ x: 672, y: 378 }, BIG, SCREEN));
  });
});

describe('panning with the arrow keys', () => {
  it('moves the view at a steady speed, whatever the frame rate', () => {
    const second = keyPan({ x: 100, y: 100 }, 1, 0, 1000, BIG, SCREEN);
    expect(second.x).toBe(Math.min(384, 100 + KEY_PAN_SPEED));
    const frames = [16, 17, 16, 17].reduce((view, ms) => keyPan(view, 0, 1, ms, BIG, SCREEN), { x: 0, y: 0 });
    expect(frames.y).toBeCloseTo((66 * KEY_PAN_SPEED) / 1000, -1);
  });

  it('stops at the edges', () => {
    expect(keyPan({ x: 2, y: 2 }, -1, -1, 1000, BIG, SCREEN)).toEqual({ x: 0, y: 0 });
  });
});

describe('telling a drag from a tap', () => {
  const view = { x: 100, y: 100 };
  /** Every pointer the tests press is still down. */
  const down = () => true;

  it('is a tap when the pointer barely moves', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, false, 0, down);
    expect(pan.move(1, 300 + DRAG_THRESHOLD.mouse - 1, 200, BIG, SCREEN)).toBeNull();
    expect(pan.release(1)?.kind).toBe('tap');
  });

  it('becomes a drag past the threshold, and the view follows the pointer the other way', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, false, 0, down);
    expect(pan.move(1, 300 + DRAG_THRESHOLD.mouse, 200, BIG, SCREEN)).toEqual({ x: 100 - DRAG_THRESHOLD.mouse, y: 100 });
    expect(pan.move(1, 250, 150, BIG, SCREEN)).toEqual({ x: 150, y: 150 });
    // Back over its starting point, it is still a drag: it never turns into a tap.
    expect(pan.move(1, 300, 200, BIG, SCREEN)).toEqual({ x: 100, y: 100 });
    expect(pan.release(1)?.kind).toBe('drag');
  });

  it('gives a finger more room than a mouse before it drags', () => {
    expect(DRAG_THRESHOLD.touch).toBeGreaterThan(DRAG_THRESHOLD.mouse);
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, true, 0, down);
    expect(pan.move(1, 300, 200 + DRAG_THRESHOLD.mouse + 1, BIG, SCREEN)).toBeNull();
    expect(pan.release(1)?.kind).toBe('tap');
  });

  it('keeps the dragged view inside the world', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, false, 0, down);
    expect(pan.move(1, 900, 500, BIG, SCREEN)).toEqual({ x: 0, y: 0 });
  });

  it('follows only the first finger: a second one neither drags nor taps', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, true, 0, down);
    pan.press(2, 500, 300, view, true, 100, down);
    expect(pan.move(2, 700, 300, BIG, SCREEN)).toBeNull();
    expect(pan.release(2)).toBeNull();
    expect(pan.release(1)?.kind).toBe('tap');
  });

  it('lands a tap where the pointer came down, in the view as it was then', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, { x: 100.4, y: 50 }, false, 0, down);
    pan.move(1, 303, 201, BIG, SCREEN);
    expect(pan.release(1)).toEqual({ kind: 'tap', x: 400, y: 250 });
  });

  it('lets a new press take over from one whose pointer is no longer down', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, true, 0, down);
    // The first finger's lift never arrived: the browser cancelled the touch.
    pan.press(2, 500, 300, view, true, 100, (id) => id !== 1);
    expect(pan.release(1)).toBeNull();
    expect(pan.release(2)?.kind).toBe('tap');
  });

  it('lets a new press take over from one held too long to be a tap or a drag still going', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, true, 0, down);
    pan.press(2, 500, 300, view, true, STALE_PRESS_MS + 1, down);
    expect(pan.release(2)?.kind).toBe('tap');
  });

  it('keeps following a drag in progress, however long, against a second finger', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, true, 0, down);
    pan.move(1, 200, 200, BIG, SCREEN);
    pan.press(2, 500, 300, view, true, STALE_PRESS_MS + 1, down);
    expect(pan.release(2)).toBeNull();
    expect(pan.release(1)?.kind).toBe('drag');
  });

  it('knows nothing of a release it never saw pressed', () => {
    expect(new PointerPan().release(1)).toBeNull();
  });

  it('can be called off, so a press that turned into something else never taps', () => {
    const pan = new PointerPan();
    pan.press(1, 300, 200, view, false, 0, down);
    pan.cancel();
    expect(pan.pressed).toBe(false);
    expect(pan.release(1)).toBeNull();
  });
});

describe('pressing a hero key twice', () => {
  it('counts as a double press when quick and on the same key', () => {
    expect(isDoublePress({ key: 'ONE', at: 1000 }, 'ONE', 1000 + DOUBLE_PRESS_MS - 1)).toBe(true);
  });

  it('does not when slow, on another key, or the first time', () => {
    expect(isDoublePress({ key: 'ONE', at: 1000 }, 'ONE', 1000 + DOUBLE_PRESS_MS + 1)).toBe(false);
    expect(isDoublePress({ key: 'ONE', at: 1000 }, 'TWO', 1100)).toBe(false);
    expect(isDoublePress(null, 'ONE', 1100)).toBe(false);
  });
});
