import type Phaser from 'phaser';
import type { Point } from '../core/path';
import { towerHaste, type GameState, type Level, type Zone } from '../core/simulation';
import { drawDisc } from './disc';

// How the traits a talent gives show on the map: towers a hero quickens, spikes
// that answer a blow and ground left burning. Rendering only, and all of it a
// function of game ticks, so it freezes with a pause.

type Graphics = Phaser.GameObjects.Graphics;

export const BLESSING_COLOR = 0xffe28a;
const MOTES = 4;
const MOTE_TICKS = 70;
/** How high a mote gets over the tower's foot. */
const MOTE_RISE = 46;

/** The slots of the towers firing faster because of a hero near them. */
export function blessedSlots(game: GameState, level: Level): number[] {
  return game.towers.filter((tower) => towerHaste(game, level, tower.slot) > 0).map((tower) => tower.slot);
}

export interface Mote {
  dx: number;
  rise: number;
  alpha: number;
}

/** The specks of light going up around blessed tower `slot`. */
export function blessingMotes(tick: number, slot: number): Mote[] {
  return Array.from({ length: MOTES }, (_, index) => {
    const along = ((tick + slot * 13 + (index * MOTE_TICKS) / MOTES) % MOTE_TICKS) / MOTE_TICKS;
    const angle = index * 2.4 + slot;
    return { dx: Math.cos(angle) * 20, rise: along * MOTE_RISE, alpha: Math.sin(along * Math.PI) };
  });
}

/** A ring of light at the foot of every blessed tower. Goes under the units. */
export function drawBlessedGround(g: Graphics, game: GameState, level: Level, foot: number): void {
  for (const slot of blessedSlots(game, level)) {
    const { x, y } = level.buildSlots[slot];
    g.fillStyle(BLESSING_COLOR, 0.16);
    g.fillEllipse(x, y + foot, 62, 30, 24);
    g.lineStyle(2, BLESSING_COLOR, 0.6);
    g.strokeEllipse(x, y + foot, 62, 30, 24);
  }
}

export function drawBlessingMotes(g: Graphics, game: GameState, level: Level, foot: number): void {
  for (const slot of blessedSlots(game, level)) {
    const { x, y } = level.buildSlots[slot];
    for (const mote of blessingMotes(game.tick, slot)) {
      g.fillStyle(BLESSING_COLOR, mote.alpha);
      g.fillRect(x + mote.dx - 1.5, y + foot - mote.rise - 1.5, 3, 3);
    }
  }
}

export const THORN_COUNT = 10;
const THORN_COLOR = 0xb7e07a;
const THORN_EDGE_COLOR = 0x2f4a1c;

/** The spikes around a hero, `t` of the way through their flash: out and back in. `reach` is in parts of their full length. */
export function thornSpikes(t: number): { angle: number; reach: number }[] {
  const reach = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
  return Array.from({ length: THORN_COUNT }, (_, index) => ({ angle: (index / THORN_COUNT) * Math.PI * 2, reach }));
}

export function drawThorns(g: Graphics, at: Point, radius: number, t: number): void {
  for (const { angle, reach } of thornSpikes(t)) {
    const along = { x: Math.cos(angle), y: Math.sin(angle) };
    const tip = radius + 16 * reach;
    const [x, y] = [at.x + along.x * radius, at.y + along.y * radius];
    for (const [color, half] of [[THORN_EDGE_COLOR, 5], [THORN_COLOR, 3]] as const) {
      g.fillStyle(color, 0.95);
      g.fillTriangle(
        x - along.y * half, y + along.x * half,
        x + along.y * half, y - along.x * half,
        at.x + along.x * (tip + half - 3), at.y + along.y * (tip + half - 3),
      );
    }
  }
}

const EMBERS = 11;
export const EMBER_COLOR = 0xff7a1f;
const EMBER_COLORS = [0xd8402a, 0xff8a1f, 0xffd84a] as const;

/** Where the little fires of burning ground are: spread evenly from its middle out. */
export function emberSpots({ x, y, radius }: Pick<Zone, 'x' | 'y' | 'radius'>): Point[] {
  return Array.from({ length: EMBERS }, (_, index) => {
    const angle = index * 2.39996;
    const distance = Math.sqrt((index + 0.5) / EMBERS) * radius * 0.88;
    return { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
  });
}

export function drawEmbers(g: Graphics, zone: Zone, tick: number, alpha: number): void {
  emberSpots(zone).forEach((spot, index) => {
    const flicker = Math.sin(tick / 6 + index * 1.7);
    const height = 11 + 4 * flicker;
    g.fillStyle(EMBER_COLORS[0], 0.5 * alpha);
    drawDisc(g, spot.x, spot.y, 7);
    for (const [color, half, tall] of [[EMBER_COLORS[1], 5, height], [EMBER_COLORS[2], 2.5, height * 0.6]] as const) {
      g.fillStyle(color, 0.9 * alpha);
      g.fillTriangle(spot.x - half, spot.y + 3, spot.x + half, spot.y + 3, spot.x + flicker * 2, spot.y + 3 - tall);
    }
  });
}
