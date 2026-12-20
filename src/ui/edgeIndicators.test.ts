import { describe, expect, it } from 'vitest';
import { edgeArrow, EDGE_INSETS, GATE_MARK_TICKS, gateMarkSpots, showsGateMarks, type EdgeArrow } from './edgeIndicators';

const SCREEN = { width: 960, height: 540 };
const view = { x: 200, y: 100 };

function arrowTo(x: number, y: number): EdgeArrow | null {
  const out: EdgeArrow = { x: 0, y: 0, angle: 0 };
  return edgeArrow({ x, y }, view, SCREEN, out) ? out : null;
}

describe('arrows at the edge of the screen', () => {
  it('are not needed for something on screen', () => {
    expect(arrowTo(200 + 480, 100 + 270)).toBeNull();
    expect(arrowTo(205, 105)).toBeNull();
  });

  it('point right from the right edge at something to the right', () => {
    const arrow = arrowTo(200 + 960 + 300, 100 + 270)!;
    expect(arrow.x).toBe(SCREEN.width - EDGE_INSETS.right);
    expect(arrow.y).toBeCloseTo(270, 5);
    expect(arrow.angle).toBeCloseTo(0, 5);
  });

  it('point left from the left edge, up from the top and down from the bottom', () => {
    const left = arrowTo(0, 100 + 270)!;
    expect(left.x).toBe(EDGE_INSETS.left);
    expect(Math.abs(left.angle)).toBeCloseTo(Math.PI, 5);
    const up = arrowTo(200 + 480, -400)!;
    expect(up.y).toBe(EDGE_INSETS.top);
    expect(up.angle).toBeCloseTo(-Math.PI / 2, 5);
    const down = arrowTo(200 + 480, 2000)!;
    expect(down.y).toBe(SCREEN.height - EDGE_INSETS.bottom);
    expect(down.angle).toBeCloseTo(Math.PI / 2, 5);
  });

  it('sit on the line from the middle of the screen to the target, clear of the interface', () => {
    const arrow = arrowTo(200 + 960 + 500, 100 + 540 + 500)!;
    const toTarget = Math.atan2(540 + 500 - 270, 960 + 500 - 480);
    expect(arrow.angle).toBeCloseTo(toTarget, 5);
    expect(Math.atan2(arrow.y - 270, arrow.x - 480)).toBeCloseTo(toTarget, 5);
    expect(arrow.x).toBeLessThanOrEqual(SCREEN.width - EDGE_INSETS.right);
    expect(arrow.y).toBeLessThanOrEqual(SCREEN.height - EDGE_INSETS.bottom);
    expect(arrow.x).toBeGreaterThanOrEqual(EDGE_INSETS.left);
    expect(arrow.y).toBeGreaterThanOrEqual(EDGE_INSETS.top);
  });

  it('write into the object they are given, so drawing them every frame makes nothing new', () => {
    const out: EdgeArrow = { x: 0, y: 0, angle: 0 };
    expect(edgeArrow({ x: 5000, y: 370 }, view, SCREEN, out)).toBe(true);
    expect(out.x).toBe(SCREEN.width - EDGE_INSETS.right);
    expect(edgeArrow({ x: 600, y: 300 }, view, SCREEN, out)).toBe(false);
  });
});

describe('when the gates get arrows', () => {
  it('points at the gates while the next wave is prepared and through its first seconds', () => {
    expect(showsGateMarks('preparing', 0)).toBe(true);
    expect(showsGateMarks('wave', 0)).toBe(true);
    expect(showsGateMarks('wave', GATE_MARK_TICKS - 1)).toBe(true);
  });

  it('stops once the wave is under way, and once the game is over', () => {
    expect(showsGateMarks('wave', GATE_MARK_TICKS)).toBe(false);
    expect(showsGateMarks('won', 0)).toBe(false);
    expect(showsGateMarks('lost', 0)).toBe(false);
  });
});

describe('gateMarkSpots', () => {
  const portal = { x: 768, y: 400 };
  const entries = [portal, { ...portal }, { x: 34, y: 700 }, { x: 1502, y: 700 }];

  it('marks a gate several roads of the wave share once', () => {
    expect(gateMarkSpots(entries, [0, 1, 2])).toEqual([portal, { x: 34, y: 700 }]);
    expect(gateMarkSpots(entries, [1, 3])).toEqual([portal, { x: 1502, y: 700 }]);
  });

  it('skips roads with no gate', () => {
    expect(gateMarkSpots(entries, [7])).toEqual([]);
  });
});
