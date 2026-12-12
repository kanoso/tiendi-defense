import { describe, expect, it } from 'vitest';
import {
  BURST_TICKS,
  POP_MS,
  burstAge,
  celebrationEndMs,
  FIREWORK_TICKS,
  fireworkBursts,
  fireworksEndMs,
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

describe('fireworkBursts', () => {
  // The end screen of the 960 x 540 game: the title in the middle, the two buttons under it.
  const centerX = 480;
  const titleY = 214;
  /** Half the width of the widest title («Victoria ★★★» at 60 px), and the buttons' half span. */
  const TITLE_HALF_WIDTH = 230;
  const BUTTONS_HALF_WIDTH = 180;
  /** How far a firework's sparks fly from where it bursts (pixelfx's sheet reaches 91 px). */
  const REACH = 92;

  it('goes off a few times, one after another', () => {
    const bursts = fireworkBursts(centerX, titleY);
    expect(bursts.length).toBeGreaterThanOrEqual(3);
    expect(bursts.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < bursts.length; i++) expect(bursts[i].atMs).toBeGreaterThan(bursts[i - 1].atMs);
  });

  it('bursts to both sides', () => {
    const bursts = fireworkBursts(centerX, titleY);
    expect(bursts.some((b) => b.x < centerX)).toBe(true);
    expect(bursts.some((b) => b.x > centerX)).toBe(true);
  });

  it('never reaches the title or the buttons under it', () => {
    for (const burst of fireworkBursts(centerX, titleY)) {
      expect(Math.abs(burst.x - centerX) - REACH).toBeGreaterThan(Math.max(TITLE_HALF_WIDTH, BUTTONS_HALF_WIDTH));
    }
  });

  it('stays on the screen', () => {
    for (const burst of fireworkBursts(centerX, titleY)) {
      expect(burst.x - REACH).toBeGreaterThanOrEqual(0);
      expect(burst.x + REACH).toBeLessThanOrEqual(960);
      expect(burst.y - REACH).toBeGreaterThanOrEqual(0);
    }
  });

  it('ends once the last one has faded', () => {
    const last = Math.max(...fireworkBursts(0, 0).map((b) => b.atMs));
    expect(fireworksEndMs()).toBe(last + (FIREWORK_TICKS * 1000) / 60);
  });
});
