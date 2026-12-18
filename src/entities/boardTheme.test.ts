import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAPS } from '../data/maps';
import { boardTheme, GRASS_THEME, SNOW_THEME } from './boardTheme';

// How each map's ground, road and scenery look. Only the frozen pass is snowy.

describe('boardTheme', () => {
  it('keeps the green fields for every map but the frozen pass', () => {
    for (const map of MAPS.filter((candidate) => candidate.id !== 'frozen_pass')) {
      expect(boardTheme(map.id), map.id).toBe(GRASS_THEME);
    }
    expect(boardTheme('nowhere')).toBe(GRASS_THEME);
  });

  it('covers the frozen pass in snow, with an icy road and frosted scenery', () => {
    const theme = boardTheme('frozen_pass');
    expect(theme).toBe(SNOW_THEME);
    expect(theme.snow).not.toBeNull();
    expect(theme.roadColor).not.toBe(GRASS_THEME.roadColor);
    // Mostly snowy pines, rocks and drifts, drawn rather than taken from the grassy sprites.
    const shapes = new Set(theme.decorations.flatMap((decoration) => (decoration.kind === 'drawn' ? [decoration.shape] : [])));
    expect(shapes).toEqual(new Set(['pine', 'rock', 'drift']));
    // Nothing that grows in a meadow, or stands on a patch of grass, pokes out of the snow.
    const sprites = theme.decorations.flatMap((decoration) => (decoration.kind === 'sprite' ? [decoration.sprite] : []));
    for (const grassy of ['grass-flowers', 'mushrooms', 'grass-tuft', 'stones', 'bush']) expect(sprites).not.toContain(grassy);
  });

  it('only scatters sprites the game has', () => {
    for (const theme of [GRASS_THEME, SNOW_THEME]) {
      for (const decoration of theme.decorations) {
        if (decoration.kind !== 'sprite') continue;
        expect(existsSync(`public/assets/sprites/${decoration.sprite}.png`), decoration.sprite).toBe(true);
      }
      expect(theme.decorations.every((decoration) => decoration.weight > 0)).toBe(true);
    }
  });
});
