import { describe, expect, it } from 'vitest';
import { APP_SHORT_NAME, BOSS_NOTICE, ENDING_LINE, endingLine, GAME_SUBTITLE, GAME_TITLE, LORD_NOTICE, SEALED_LINE } from './setting';

describe('the setting', () => {
  it('names the game, with a short name a phone home screen does not cut', () => {
    expect(GAME_TITLE.length).toBeGreaterThan(0);
    // Home screens cut labels at about 12 characters.
    expect(APP_SHORT_NAME.length).toBeLessThanOrEqual(12);
    expect(GAME_TITLE).toContain(APP_SHORT_NAME);
  });

  it('keeps its story to single short lines', () => {
    for (const line of [GAME_SUBTITLE, BOSS_NOTICE, LORD_NOTICE, SEALED_LINE, ...Object.values(ENDING_LINE)]) {
      expect(line).not.toContain('\n');
      expect(line.length).toBeLessThanOrEqual(70);
    }
  });
});

describe('the end of the story', () => {
  it('closes the portal for good when the heart of the abyss is won, and ends every other game as before', () => {
    expect(endingLine('won', false, 'abyss_heart')).toBe(SEALED_LINE);
    expect(endingLine('won', false, 'fallen_citadel')).toBe(ENDING_LINE.won);
    expect(endingLine('lost', false, 'abyss_heart')).toBe(ENDING_LINE.lost);
    expect(endingLine('lost', true, 'abyss_heart')).toBe(ENDING_LINE.endless);
    expect(LORD_NOTICE).not.toBe(BOSS_NOTICE);
  });
});
