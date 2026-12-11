import { describe, expect, it } from 'vitest';
import { centerWithin, fitFontSize } from './textFit';

/** A font whose every character is as wide as `perChar` times the size. */
const widthOf = (characters: number, perChar: number) => (size: number) => characters * size * perChar;

describe('fitFontSize', () => {
  it('keeps the largest size when the text already fits', () => {
    expect(fitFontSize(widthOf(20, 0.5), 400, 32, 24)).toEqual({ fontSize: 32, wrap: false });
  });

  it('steps the size down until the text fits', () => {
    // 20 characters at 0.5 of the size: 300 wide at 30, 310 at 31.
    expect(fitFontSize(widthOf(20, 0.5), 300, 32, 24)).toEqual({ fontSize: 30, wrap: false });
  });

  it('a wider font gets a smaller size for the same space', () => {
    const narrow = fitFontSize(widthOf(28, 0.55), 560, 32, 20);
    const wide = fitFontSize(widthOf(28, 0.7), 560, 32, 20);
    expect(wide.fontSize).toBeLessThan(narrow.fontSize);
    expect(28 * wide.fontSize * 0.7).toBeLessThanOrEqual(560);
  });

  it('stops at the smallest size and asks to wrap when even that is too wide', () => {
    expect(fitFontSize(widthOf(100, 0.6), 300, 17, 13)).toEqual({ fontSize: 13, wrap: true });
  });

  it('accepts a text exactly as wide as the space', () => {
    expect(fitFontSize(() => 300, 300, 14, 11)).toEqual({ fontSize: 14, wrap: false });
  });

  it('refuses a smallest size above the largest', () => {
    expect(() => fitFontSize(() => 0, 100, 12, 14)).toThrow();
  });
});

describe('centerWithin', () => {
  it('keeps the preferred center when the text fits around it', () => {
    expect(centerWithin(480, 400, 166, 774)).toBe(480);
  });

  it('slides away from the side that is too close', () => {
    // 500 wide around 480 would reach 730, past the right edge at 704.
    expect(centerWithin(480, 500, 166, 704)).toBe(454);
    expect(centerWithin(480, 500, 300, 900)).toBe(550);
  });

  it('centers in the space when the text fills it', () => {
    expect(centerWithin(480, 600, 166, 704)).toBe(435);
  });
});
