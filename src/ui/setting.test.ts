import { describe, expect, it } from 'vitest';
import { APP_SHORT_NAME, BOSS_NOTICE, ENDING_LINE, GAME_SUBTITLE, GAME_TITLE } from './setting';

describe('the setting', () => {
  it('names the game, with a short name a phone home screen does not cut', () => {
    expect(GAME_TITLE.length).toBeGreaterThan(0);
    // Home screens cut labels at about 12 characters.
    expect(APP_SHORT_NAME.length).toBeLessThanOrEqual(12);
    expect(GAME_TITLE).toContain(APP_SHORT_NAME);
  });

  it('keeps its story to single short lines', () => {
    for (const line of [GAME_SUBTITLE, BOSS_NOTICE, ...Object.values(ENDING_LINE)]) {
      expect(line).not.toContain('\n');
      expect(line.length).toBeLessThanOrEqual(70);
    }
  });
});
