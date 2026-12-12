import { describe, expect, it } from 'vitest';
import { FX_SHEETS } from './heroFx';
import { DAZE_HEAD_DROP, enemyStatus, MAX_STATUS_OVERLAYS, STATUS_FX, statusAnchor, statusFrame } from './statusFx';

describe('enemyStatus', () => {
  it('shows nothing on an enemy neither slowed nor stunned', () => {
    expect(enemyStatus({ stunTicks: 0, slowTicks: 0 }, false)).toBeNull();
  });

  it('frosts a slowed enemy', () => {
    expect(enemyStatus({ stunTicks: 0, slowTicks: 30 }, false)).toBe('chill');
  });

  it('frosts an enemy frozen by ice, and puts stars round one stunned by anything else', () => {
    expect(enemyStatus({ stunTicks: 30, slowTicks: 30 }, true)).toBe('chill');
    expect(enemyStatus({ stunTicks: 30, slowTicks: 0 }, false)).toBe('daze');
  });

  it('lets a stun outrank a slow', () => {
    expect(enemyStatus({ stunTicks: 1, slowTicks: 90 }, false)).toBe('daze');
  });

  it('goes away the moment the status runs out', () => {
    expect(enemyStatus({ stunTicks: 0, slowTicks: 0 }, true)).toBeNull();
  });
});

describe('statusFrame', () => {
  it('loops through every frame of its sheet in its loop', () => {
    for (const status of ['chill', 'daze'] as const) {
      const { name, loopTicks } = STATUS_FX[status];
      const seen = new Set(Array.from({ length: loopTicks }, (_, tick) => statusFrame(status, tick, 0, false)));
      expect(seen.size).toBe(FX_SHEETS[name].frames);
      expect(statusFrame(status, loopTicks, 0, false)).toBe(statusFrame(status, 0, 0, false));
    }
  });

  it('follows game ticks: the same tick shows the same frame, so a pause holds it', () => {
    expect(statusFrame('chill', 500, 3, false)).toBe(statusFrame('chill', 500, 3, false));
  });

  it('runs twice as fast when the game does: twice the ticks a frame is twice as far along', () => {
    const { loopTicks } = STATUS_FX.chill;
    const frames = FX_SHEETS.chill.frames;
    expect(statusFrame('chill', loopTicks / 2, 0, false)).toBe(frames / 2);
  });

  it('sets each enemy at its own place in the loop', () => {
    expect(statusFrame('chill', 0, 1, false)).not.toBe(statusFrame('chill', 0, 2, false));
  });

  it('holds one frame with reduced motion', () => {
    expect(new Set([0, 17, 63, 200].map((tick) => statusFrame('daze', tick, 5, true)))).toEqual(new Set([0]));
  });

  it('never asks for a frame the sheet does not have, even for negative ticks', () => {
    for (const tick of [-1, -121, 0, 119, 120, 9999]) {
      const frame = statusFrame('daze', tick, 7, false);
      expect(frame).toBeGreaterThanOrEqual(0);
      expect(frame).toBeLessThan(FX_SHEETS.daze.frames);
    }
  });
});

describe('statusAnchor', () => {
  const feet = { x: 100, y: 200 };

  it('puts the frost at the feet', () => {
    expect(statusAnchor('chill', feet, 160)).toEqual(feet);
  });

  it('puts the stars over the head, whatever the height of the enemy', () => {
    expect(statusAnchor('daze', feet, 160)).toEqual({ x: 100, y: 160 + DAZE_HEAD_DROP });
    expect(statusAnchor('daze', feet, 130)).toEqual({ x: 100, y: 130 + DAZE_HEAD_DROP });
  });

  it('circles the stars round the top of the head, not down over the body', () => {
    const sheet = FX_SHEETS.daze;
    const top = 160 + DAZE_HEAD_DROP - sheet.pivotY;
    const bottom = top + sheet.frameHeight;
    expect(top).toBeLessThan(160);
    expect(bottom).toBeLessThanOrEqual(160 + 20);
  });
});

describe('the overlay sheets', () => {
  it('are no wider than a big enemy, so the frost stays round the unit', () => {
    for (const { name } of Object.values(STATUS_FX)) expect(FX_SHEETS[name].frameWidth).toBeLessThanOrEqual(64);
  });

  it('are capped, one per enemy at most', () => {
    expect(MAX_STATUS_OVERLAYS).toBeGreaterThan(0);
    expect(MAX_STATUS_OVERLAYS).toBeLessThanOrEqual(60);
  });
});
