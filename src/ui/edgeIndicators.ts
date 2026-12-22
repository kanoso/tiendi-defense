import type { Point } from '../core/path';
import { TICKS_PER_SECOND, type GameState } from '../core/simulation';
import type { Size, View } from './camera';

// Arrows at the edge of the screen pointing at what is happening off it, on a
// map larger than the screen. Pure arithmetic; the scene draws them.

/** How far from each edge of the screen the arrows sit: clear of the status bar at the top and the hero cards below. */
export const EDGE_INSETS = { left: 22, right: 22, top: 96, bottom: 84 } as const;

/** Where an arrow is drawn, in screen pixels, and the way it points, in radians (0 to the right). */
export interface EdgeArrow {
  x: number;
  y: number;
  angle: number;
}

/**
 * The arrow pointing at `target`, a world point: on the line from the middle of
 * the screen towards it, where that line meets the edge (moved in by
 * `EDGE_INSETS`). Writes it into `out` and returns true, or returns false when
 * the target is on screen and needs no arrow. Makes nothing new, so it can run
 * for every arrow on every frame.
 */
export function edgeArrow(target: Point, view: View, screen: Size, out: EdgeArrow): boolean {
  const sx = target.x - view.x;
  const sy = target.y - view.y;
  if (sx >= 0 && sx <= screen.width && sy >= 0 && sy <= screen.height) return false;

  // From the middle of the area the arrows may use, towards the target.
  const left = EDGE_INSETS.left;
  const right = screen.width - EDGE_INSETS.right;
  const top = EDGE_INSETS.top;
  const bottom = screen.height - EDGE_INSETS.bottom;
  const cx = screen.width / 2;
  const cy = screen.height / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const tx = dx > 0 ? (right - cx) / dx : dx < 0 ? (left - cx) / dx : Infinity;
  const ty = dy > 0 ? (bottom - cy) / dy : dy < 0 ? (top - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  out.x = Math.min(right, Math.max(left, cx + dx * t));
  out.y = Math.min(bottom, Math.max(top, cy + dy * t));
  out.angle = Math.atan2(dy, dx);
  return true;
}

/** How long into a wave its gates keep their arrows, in game ticks. */
export const GATE_MARK_TICKS = 5 * TICKS_PER_SECOND;

/** Whether the gates of the coming wave get arrows: while it is prepared and through its first seconds. */
export function showsGateMarks(phase: GameState['phase'], waveTick: number): boolean {
  return phase === 'preparing' || (phase === 'wave' && waveTick < GATE_MARK_TICKS);
}

/**
 * Where the gates of `roads` stand, each spot once: roads that come out of the
 * same gate, as the two out of the portal in the heart of the abyss, get one
 * arrow between them. `entries` is each road's gate, by road.
 */
export function gateMarkSpots(entries: readonly (Point | undefined)[], roads: readonly number[]): Point[] {
  const spots: Point[] = [];
  for (const road of roads) {
    const entry = entries[road];
    if (entry && !spots.some((spot) => spot.x === entry.x && spot.y === entry.y)) spots.push(entry);
  }
  return spots;
}
