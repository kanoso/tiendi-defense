import { FX_SHEETS, type FxName } from './heroFx';

// Small creatures crossing the map now and then: butterflies and birds over the
// bright maps, bats over the dark ones. Only drawn, never touched by the game:
// when and where they fly comes from the tick alone (not from the game's random
// numbers, which belong to the rules), so a pause holds them and double speed
// hurries them, and every player of a shared game sees the same ones.

export type CritterKind = 'butterfly' | 'bird' | 'bat';

/** Which creatures each map has, by map id. A map missing here has none. */
export const MAP_CRITTERS: Readonly<Record<string, readonly CritterKind[]>> = {
  meadow: ['butterfly', 'bird'],
  canyon: ['bird', 'butterfly'],
  crossroads: ['butterfly', 'bird'],
  swamp: ['bat'],
  fortress: ['bat', 'bird'],
  frozen_pass: ['bird'],
  fallen_citadel: ['bat'],
  cursed_dunes: ['bird'],
  withered_woods: ['bat'],
  abyss_heart: ['bat'],
};

interface CritterLook {
  name: FxName;
  /** How fast it crosses, in px per game tick. */
  speed: number;
  /** Ticks one loop of its sheet takes: 15 frames a second, like it was exported. */
  loopTicks: number;
  /** How far it bobs up and down as it goes, and in how many ticks. */
  bob: number;
  bobTicks: number;
}

export const CRITTER_LOOK: Record<CritterKind, CritterLook> = {
  butterfly: { name: 'butterfly', speed: 1.1, loopTicks: 192, bob: 10, bobTicks: 90 },
  bird: { name: 'bird', speed: 2.5, loopTicks: 144, bob: 3, bobTicks: 120 },
  bat: { name: 'bat', speed: 1.8, loopTicks: 144, bob: 6, bobTicks: 50 },
};

/** A creature may set off once in each slot of this many ticks. */
export const CRITTER_SLOT_TICKS = 480;
/** The chance that one does. */
const CRITTER_CHANCE = 0.5;
/** Never more than this many on the map at once. */
export const MAX_CRITTERS = 2;
/** How far outside the map a flight starts and ends, so it comes and goes off screen. */
const OFF_MAP = 40;
/** The band of the map they fly over: clear of the status bar at the top and the hero bar at the bottom. */
const TOP_MARGIN = 100;
const BOTTOM_MARGIN = 110;
/** How far up or down a flight may drift from one side to the other. */
const DRIFT = 60;

export interface CritterFlight {
  kind: CritterKind;
  startTick: number;
  ticks: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface CritterView {
  kind: CritterKind;
  x: number;
  y: number;
  /** Mirrored to face left, the way it flies. */
  flipX: boolean;
  frame: number;
}

/** A number from 0 to 1 that depends only on `seed` and `salt`: the same everywhere, every time. */
export function critterRandom(seed: number, salt: number): number {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(salt | 0, 0x85ebca77)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

/** A number for a map id, so each map has its own creatures at its own times. */
function mapSeed(mapId: string): number {
  let seed = 7;
  for (const char of mapId) seed = Math.imul(seed, 31) + char.charCodeAt(0);
  return seed;
}

/** The flight that sets off in slot `slot` of map `mapId` (`width` × `height`), or null for none. */
export function critterFlight(mapId: string, slot: number, width: number, height: number): CritterFlight | null {
  const kinds = MAP_CRITTERS[mapId];
  if (!kinds || kinds.length === 0 || slot < 0) return null;
  const seed = mapSeed(mapId) + slot * 101;
  const roll = (salt: number) => critterRandom(seed, salt);
  if (roll(1) >= CRITTER_CHANCE) return null;
  const kind = kinds[Math.floor(roll(2) * kinds.length)];
  const leftToRight = roll(3) < 0.5;
  const top = TOP_MARGIN;
  const bottom = height - BOTTOM_MARGIN;
  const fromY = Math.round(top + roll(4) * (bottom - top));
  const toY = Math.round(Math.min(bottom, Math.max(top, fromY + (roll(5) * 2 - 1) * DRIFT)));
  const fromX = leftToRight ? -OFF_MAP : width + OFF_MAP;
  const toX = leftToRight ? width + OFF_MAP : -OFF_MAP;
  const ticks = Math.round(Math.hypot(toX - fromX, toY - fromY) / CRITTER_LOOK[kind].speed);
  const startTick = slot * CRITTER_SLOT_TICKS + Math.floor(roll(6) * CRITTER_SLOT_TICKS * 0.5);
  return { kind, startTick, ticks, fromX, fromY, toX, toY };
}

/** Where a flight is `age` ticks after it set off, and which frame it shows. */
export function critterAt(flight: CritterFlight, age: number): CritterView {
  const look = CRITTER_LOOK[flight.kind];
  const t = Math.min(1, Math.max(0, age / flight.ticks));
  const bob = Math.sin((age / look.bobTicks) * Math.PI * 2) * look.bob;
  const frames = FX_SHEETS[look.name].frames;
  const inLoop = ((age % look.loopTicks) + look.loopTicks) % look.loopTicks;
  return {
    kind: flight.kind,
    // Whole pixels, like the rest of the pixel art.
    x: Math.round(flight.fromX + (flight.toX - flight.fromX) * t),
    y: Math.round(flight.fromY + (flight.toY - flight.fromY) * t + bob),
    flipX: flight.toX < flight.fromX,
    frame: Math.floor((inLoop * frames) / look.loopTicks),
  };
}

/** The longest any flight can last, in ticks: to know how far back to look for one still going. */
function longestFlight(width: number): number {
  const slowest = Math.min(...Object.values(CRITTER_LOOK).map((look) => look.speed));
  return Math.ceil(Math.hypot(width + 2 * OFF_MAP, DRIFT) / slowest);
}

/** The creatures over map `mapId` at `tick`, at most `MAX_CRITTERS`, the earliest first. */
export function activeCritters(mapId: string, tick: number, width: number, height: number): CritterView[] {
  if (!MAP_CRITTERS[mapId]) return [];
  const last = Math.floor(tick / CRITTER_SLOT_TICKS);
  const first = Math.floor((tick - longestFlight(width)) / CRITTER_SLOT_TICKS);
  const views: CritterView[] = [];
  for (let slot = Math.max(0, first); slot <= last && views.length < MAX_CRITTERS; slot++) {
    const flight = critterFlight(mapId, slot, width, height);
    if (!flight) continue;
    const age = tick - flight.startTick;
    if (age >= 0 && age < flight.ticks) views.push(critterAt(flight, age));
  }
  return views;
}
