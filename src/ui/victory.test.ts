import { describe, expect, it } from 'vitest';
import {
  BURST_TICKS,
  POP_MS,
  burstAge,
  celebrationEndMs,
  popScale,
  sparkOffsets,
  starPopTimes,
  starRate,
  victoryStars,
} from './victory';

describe('starPopTimes', () => {
  it('pops nothing when no star was earned', () => {
    expect(starPopTimes(0)).toEqual([]);
  });

  it('pops each earned star after the previous one, after the sting has had its moment', () => {
    const times = starPopTimes(3);
    expect(times).toHaveLength(3);
    expect(times[0]).toBeGreaterThan(300);
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1]);
  });

  it('never pops more than three stars', () => {
    expect(starPopTimes(5)).toHaveLength(3);
  });
});

describe('celebrationEndMs', () => {
  it('ends once the last star has settled', () => {
    const times = starPopTimes(3);
    expect(celebrationEndMs(3)).toBeGreaterThanOrEqual(times[2] + POP_MS);
  });

  it('still lets the opening bursts play without stars', () => {
    expect(celebrationEndMs(0)).toBeGreaterThan(0);
  });

  it('is over in under two seconds, so the end screen is never held back', () => {
    expect(celebrationEndMs(3)).toBeLessThan(2000);
  });
});

describe('popScale', () => {
  it('hides the star before it pops', () => {
    expect(popScale(-1)).toBe(0);
  });

  it('grows past its size, then settles at it', () => {
    const peak = Math.max(...Array.from({ length: POP_MS }, (_, ms) => popScale(ms)));
    expect(peak).toBeGreaterThan(1.2);
    expect(popScale(POP_MS)).toBe(1);
    expect(popScale(POP_MS * 10)).toBe(1);
  });
});

describe('starRate', () => {
  it('raises the pitch of each star over the one before', () => {
    expect(starRate(0)).toBe(1);
    expect(starRate(1)).toBeGreaterThan(starRate(0));
    expect(starRate(2)).toBeGreaterThan(starRate(1));
  });
});

describe('burstAge', () => {
  it('counts game-speed ticks (60 a second) from the start of the burst', () => {
    expect(burstAge(1000, 500)).toBe(30);
    expect(burstAge(400, 500)).toBeLessThan(0);
  });

  it('lasts as long as the burst sheet plays', () => {
    expect(BURST_TICKS).toBeGreaterThan(0);
  });
});

describe('sparkOffsets', () => {
  it('stays put before it starts and spreads out after, in whole pixels', () => {
    const early = sparkOffsets(1, 8);
    const late = sparkOffsets(BURST_TICKS - 1, 8);
    expect(early).toHaveLength(8);
    for (const [i, spark] of late.entries()) {
      expect(Number.isInteger(spark.x) && Number.isInteger(spark.y)).toBe(true);
      expect(Math.hypot(spark.x, spark.y)).toBeGreaterThan(Math.hypot(early[i].x, early[i].y));
    }
  });
});

describe('victoryStars', () => {
  it('splits the title into its word and its stars', () => {
    expect(victoryStars('Victoria ★★☆')).toEqual({ word: 'Victoria', stars: ['★', '★', '☆'] });
  });

  it('finds no stars in a title without them', () => {
    expect(victoryStars('Derrota')).toBeNull();
  });
});
