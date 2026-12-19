import { describe, expect, it } from 'vitest';
import {
  fromMinimap,
  insideMinimap,
  minimapLayout,
  minimapViewRect,
  REDRAW_TICKS,
  toMinimap,
  ViewAidRedraws,
  type MinimapLayout,
} from './minimap';

const SCREEN = { width: 960, height: 540 };
const BIG = { width: 1344, height: 756 };

describe('where the minimap goes', () => {
  const layout = minimapLayout(BIG, SCREEN);

  it('keeps the shape of the world', () => {
    expect(layout.width / layout.height).toBeCloseTo(BIG.width / BIG.height, 1);
    expect(layout.width).toBeCloseTo(BIG.width * layout.scale, 5);
  });

  it('is small: it fits the bottom left corner beside the hero cards', () => {
    expect(layout.width).toBeLessThanOrEqual(112);
    expect(layout.left).toBeGreaterThanOrEqual(4);
    expect(layout.left + layout.width).toBeLessThan(126);
    expect(layout.top + layout.height).toBeLessThanOrEqual(SCREEN.height - 4);
    expect(layout.top).toBeGreaterThan(SCREEN.height / 2);
  });

  it('stays as small for a world of another shape', () => {
    const tall = minimapLayout({ width: 1000, height: 1400 }, SCREEN);
    expect(tall.height).toBeLessThanOrEqual(76);
    expect(tall.width).toBeLessThanOrEqual(112);
  });
});

describe('going between the world and the minimap', () => {
  const layout: MinimapLayout = { left: 10, top: 460, width: 112, height: 63, scale: 112 / 1344 };

  it('puts the corners of the world on the corners of the minimap', () => {
    expect(toMinimap({ x: 0, y: 0 }, layout)).toEqual({ x: 10, y: 460 });
    const far = toMinimap({ x: 1344, y: 756 }, layout);
    expect(far.x).toBeCloseTo(122, 5);
    expect(far.y).toBeCloseTo(523, 5);
  });

  it('turns a point on the minimap back into the world point it shows', () => {
    const world = { x: 700, y: 300 };
    const back = fromMinimap(toMinimap(world, layout), layout, BIG);
    expect(back.x).toBeCloseTo(700, 5);
    expect(back.y).toBeCloseTo(300, 5);
  });

  it('keeps a tap on its border inside the world', () => {
    expect(fromMinimap({ x: 0, y: 0 }, layout, BIG)).toEqual({ x: 0, y: 0 });
    expect(fromMinimap({ x: 500, y: 900 }, layout, BIG)).toEqual({ x: 1344, y: 756 });
  });

  it('tells taps on it from taps beside it', () => {
    expect(insideMinimap({ x: 50, y: 480 }, layout)).toBe(true);
    expect(insideMinimap({ x: 130, y: 480 }, layout)).toBe(false);
    expect(insideMinimap({ x: 50, y: 400 }, layout)).toBe(false);
  });

  it('frames the part of the world on screen', () => {
    const rect = minimapViewRect({ x: 192, y: 108 }, SCREEN, layout);
    expect(rect.left).toBeCloseTo(10 + 192 * layout.scale, 5);
    expect(rect.top).toBeCloseTo(460 + 108 * layout.scale, 5);
    expect(rect.right - rect.left).toBeCloseTo(960 * layout.scale, 5);
    expect(rect.bottom - rect.top).toBeCloseTo(540 * layout.scale, 5);
  });
});

describe('when the minimap and the edge marks are redrawn', () => {
  it('redraws the first time, then every few game ticks', () => {
    const redraws = new ViewAidRedraws();
    expect(redraws.due(100, { x: 10, y: 20 })).toBe(true);
    expect(redraws.due(100, { x: 10, y: 20 })).toBe(false);
    expect(redraws.due(100 + REDRAW_TICKS - 1, { x: 10, y: 20 })).toBe(false);
    expect(redraws.due(100 + REDRAW_TICKS, { x: 10, y: 20 })).toBe(true);
  });

  it('stays still in a pause, unless the view moves', () => {
    const redraws = new ViewAidRedraws();
    redraws.due(100, { x: 10, y: 20 });
    for (let frame = 0; frame < 30; frame++) expect(redraws.due(100, { x: 10, y: 20 })).toBe(false);
    expect(redraws.due(100, { x: 11, y: 20 })).toBe(true);
    expect(redraws.due(100, { x: 11, y: 20 })).toBe(false);
  });

  it('redraws when the game went back in time, as after a shared game is rewound', () => {
    const redraws = new ViewAidRedraws();
    redraws.due(100, { x: 0, y: 0 });
    expect(redraws.due(99, { x: 0, y: 0 })).toBe(true);
  });

  it('can be told to redraw on the next call, as when a signal is added', () => {
    const redraws = new ViewAidRedraws();
    redraws.due(100, { x: 0, y: 0 });
    redraws.invalidate();
    expect(redraws.due(100, { x: 0, y: 0 })).toBe(true);
  });
});
