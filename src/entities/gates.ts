import { pointAt, type Path } from '../core/path';

/**
 * Where the Horde comes onto the map: each road starts off screen, and its
 * gate is drawn where it first comes in, a little way inside the edge.
 */
export interface EntryPoint {
  x: number;
  y: number;
  /** How far along the road that is. */
  distance: number;
  /** Which way the road runs there: 1 to the right, -1 to the left. */
  facing: 1 | -1;
}

/** How far inside the edge of the screen a gate stands. */
export const ENTRY_INSET = 34;

export function entryPoint(road: Path, screen: { width: number; height: number }): EntryPoint {
  const inside = ({ x, y }: { x: number; y: number }) =>
    x >= ENTRY_INSET && x <= screen.width - ENTRY_INSET && y >= ENTRY_INSET && y <= screen.height - ENTRY_INSET;
  let distance = 0;
  while (distance < road.length && !inside(pointAt(road, distance))) distance++;
  const at = pointAt(road, distance);
  const ahead = pointAt(road, distance + 1);
  return { x: at.x, y: at.y, distance, facing: ahead.x < at.x ? -1 : 1 };
}

/** How far past its gate a boss may be and still be arriving: a boss first seen further on is not announced. */
const ARRIVAL_WINDOW = 60;

export function isBossArrival(enemyType: string, distance: number, entry: EntryPoint): boolean {
  return enemyType === 'boss' && distance <= entry.distance + ARRIVAL_WINDOW;
}

/** How long the map stays darkened when a boss arrives, in game ticks. */
export const ARRIVAL_DARK_TICKS = 120;
const ARRIVAL_DARK_MOST = 0.25;
const ARRIVAL_DARK_IN = 20;

/** How dark the map is `age` ticks after a boss arrives: quickly darker, then slowly back. */
export function arrivalDarkness(age: number): number {
  if (age < 0 || age >= ARRIVAL_DARK_TICKS) return 0;
  if (age < ARRIVAL_DARK_IN) return (ARRIVAL_DARK_MOST * (age + 1)) / ARRIVAL_DARK_IN;
  return (ARRIVAL_DARK_MOST * (ARRIVAL_DARK_TICKS - age)) / (ARRIVAL_DARK_TICKS - ARRIVAL_DARK_IN);
}
