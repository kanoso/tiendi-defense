import { pointAt, type Path } from '../core/path';
import { isBossLike } from './enemyLooks';
import { FX_SHEETS } from './heroFx';
import { FOOT_DROP } from './units';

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

/** The portal at each gate loops every 2.4 s, as pixelfx plays it at 15 frames a second. */
export const GATE_LOOP_TICKS = 144;
/** Gates start their loops this many frames apart, so two on one map do not turn in step. */
const GATE_PHASE_FRAMES = 13;

/** The frame of the portal at gate number `gate` on `tick`. It follows game ticks: still in a pause. */
export function gateFrame(tick: number, gate = 0): number {
  const frames = FX_SHEETS['horde-portal'].frames;
  const frame = Math.floor((tick * frames) / GATE_LOOP_TICKS) + gate * GATE_PHASE_FRAMES;
  return ((frame % frames) + frames) % frames;
}

/** How long a portal flares after an enemy comes through it. */
export const GATE_FLARE_TICKS = 24;
const GATE_FLARE_MOST = 0.6;

/** How bright the flare over a portal is `age` ticks after an enemy came through; null for never. */
export function gateFlare(age: number | null): number {
  if (age === null || age < 0 || age >= GATE_FLARE_TICKS) return 0;
  return GATE_FLARE_MOST * (1 - age / GATE_FLARE_TICKS);
}

/** How far past its gate a boss may be and still be arriving: a boss first seen further on is not announced. */
const ARRIVAL_WINDOW = 60;

export function isBossArrival(enemyType: string, distance: number, entry: EntryPoint): boolean {
  return isBossLike(enemyType) && isFreshSpawn(distance, entry);
}

/**
 * Which gate each road comes out of: roads that start at the same spot, as the
 * two out of the portal in the heart of the abyss, share one. Gates are
 * numbered in the order their first road is listed.
 */
export function gateOfRoad(entries: readonly EntryPoint[]): number[] {
  const spots: EntryPoint[] = [];
  return entries.map((entry) => {
    const found = spots.findIndex((spot) => spot.x === entry.x && spot.y === entry.y);
    if (found >= 0) return found;
    spots.push(entry);
    return spots.length - 1;
  });
}

/** How much larger than a gate the Horde's own portal is drawn, out on the map. */
export const PORTAL_SCALE = 2;

/** How large a portal is drawn: the Horde's own, where a road starts out on the map (at its very start), or a gate. */
export function gateScale(entry: EntryPoint): number {
  return entry.distance === 0 ? PORTAL_SCALE : 1;
}

/** Whether an enemy first seen `distance` along its road has only just come through its gate. */
export function isFreshSpawn(distance: number, entry: EntryPoint): boolean {
  return distance <= entry.distance + ARRIVAL_WINDOW;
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

/**
 * The visible part of a portal frame round its pivot, in screen px: the
 * faint glow at the edges of the sheet's frames left out. Measured from
 * public/assets/fx/horde-portal.png (alpha 40 and up, over all its frames).
 */
const PORTAL_BODY = { left: -30, right: 31, top: -54, bottom: 5 };

/** Where the portal at `entry` is drawn on screen: it stands on the floor, `FOOT_DROP` under the gate. */
export function portalRect(entry: EntryPoint): { left: number; top: number; right: number; bottom: number } {
  const floorY = entry.y + FOOT_DROP;
  return {
    left: entry.x + PORTAL_BODY.left,
    right: entry.x + PORTAL_BODY.right,
    top: floorY + PORTAL_BODY.top,
    bottom: floorY + PORTAL_BODY.bottom,
  };
}
