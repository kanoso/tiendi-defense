import type { Enemy } from '../core/types';
import { FX_SHEETS, type FxName } from './heroFx';

// Overlays that loop on an enemy while a status lasts: frost while it is slowed
// or frozen, stars round its head while it is stunned by anything else. Drawn
// only: everything is read from the game state. There is no lasting shock,
// poison or burn in the game (the Rayo's chain and the storm's zone hit and
// are gone), so there is nothing else to show.

export type EnemyStatus = 'chill' | 'daze';

/**
 * What an enemy shows now. `icy` is whether its stun is a freeze (an ice tower's
 * or Grajo's Congelación): that is frost too. A stun outranks a slow.
 */
export function enemyStatus(enemy: Pick<Enemy, 'stunTicks' | 'slowTicks'>, icy: boolean): EnemyStatus | null {
  if (enemy.stunTicks > 0) return icy ? 'chill' : 'daze';
  if (enemy.slowTicks > 0) return 'chill';
  return null;
}

interface StatusLook {
  name: FxName;
  /** Game ticks one loop of the sheet takes: 15 frames a second, like it was exported. */
  loopTicks: number;
  /** Where its point goes: the enemy's feet, or above its head. */
  anchor: 'feet' | 'head';
}

export const STATUS_FX: Record<EnemyStatus, StatusLook> = {
  chill: { name: 'chill', loopTicks: 120, anchor: 'feet' },
  daze: { name: 'daze', loopTicks: 120, anchor: 'head' },
};

/**
 * At most this many overlays are drawn at once, one per enemy: past it the
 * rest keep only their ring. A crowded wave never makes more images than this.
 */
export const MAX_STATUS_OVERLAYS = 40;

/**
 * How far below the top of the head the stars' point goes: their ring then
 * circles round the top of the head, under the health bar over it.
 */
export const DAZE_HEAD_DROP = 42;

/**
 * The frame to show at `tick`, each enemy (`seed`) at its own place in the loop
 * so a frozen crowd does not twinkle in unison. It follows game ticks, so it
 * holds still in a pause. With reduced motion it holds one frame: the status
 * still shows, it just does not move.
 */
export function statusFrame(status: EnemyStatus, tick: number, seed: number, reduced: boolean): number {
  const { name, loopTicks } = STATUS_FX[status];
  const frames = FX_SHEETS[name].frames;
  if (reduced) return 0;
  const age = (((tick + seed * 37) % loopTicks) + loopTicks) % loopTicks;
  return Math.floor((age * frames) / loopTicks);
}

/** Where an overlay's point goes, for an enemy with its feet at `feet` and the top of its head at `headTopY`. */
export function statusAnchor(status: EnemyStatus, feet: { x: number; y: number }, headTopY: number): { x: number; y: number } {
  if (STATUS_FX[status].anchor === 'feet') return feet;
  return { x: feet.x, y: headTopY + DAZE_HEAD_DROP };
}
