import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { APP_SHORT_NAME, BOSS_NOTICE, ENDING_LINE, endingLine, GAME_SUBTITLE, GAME_TITLE } from './setting';

describe('the setting', () => {
  it('names the game, with a short name a phone home screen does not cut', () => {
    expect(GAME_TITLE.length).toBeGreaterThan(0);
    // Home screens cut labels at about 12 characters.
    expect(APP_SHORT_NAME.length).toBeLessThanOrEqual(12);
    expect(GAME_TITLE).toContain(APP_SHORT_NAME);
  });

  it('keeps its story to single short lines', () => {
    const mapLines = MAPS.flatMap((map) => (map.endingLine ? [map.endingLine] : []));
    for (const line of [GAME_SUBTITLE, BOSS_NOTICE, ...mapLines, ...Object.values(ENDING_LINE)]) {
      expect(line).not.toContain('\n');
      expect(line.length).toBeLessThanOrEqual(70);
    }
  });
});

describe('the end of the story', () => {
  it('ends a won game with the map\'s own line when it has one, and every other game as before', () => {
    const sealed = 'El portal se cierra.';
    expect(endingLine('won', false, sealed)).toBe(sealed);
    expect(endingLine('won', false, undefined)).toBe(ENDING_LINE.won);
    expect(endingLine('lost', false, sealed)).toBe(ENDING_LINE.lost);
    expect(endingLine('lost', true, sealed)).toBe(ENDING_LINE.endless);
  });

  it('gives only the last map a line of its own: the portal closes for good', () => {
    const withLine = MAPS.filter((map) => map.endingLine !== undefined).map((map) => map.id);
    expect(withLine).toEqual(['abyss_heart']);
    expect(MAPS.find((map) => map.id === 'abyss_heart')!.endingLine).toContain('portal');
  });
});
