import { pointAt, type Path } from '../core/path';
import { FX_SHEETS } from './heroFx';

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
  return enemyType === 'boss' && isFreshSpawn(distance, entry);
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
