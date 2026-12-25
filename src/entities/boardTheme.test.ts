import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findMap, MAPS } from '../data/maps';
import { ABYSS_THEME, boardTheme, CITADEL_THEME, decorationAttempts, DUNES_THEME, fleckCount, GRASS_THEME, roadJunctions, SNOW_THEME, WOODS_THEME } from './boardTheme';

// How each map's ground, road and scenery look. Only the frozen pass is snowy,
// only the fallen citadel is ash and ruins, only the cursed dunes are sand, only
// the withered woods are dead forest, and only the heart of the abyss is cracked
// dark rock.

describe('boardTheme', () => {
  it('keeps the green fields for the first five maps', () => {
    for (const map of MAPS.slice(0, 5)) {
      expect(boardTheme(map.id), map.id).toBe(GRASS_THEME);
    }
    expect(boardTheme('nowhere')).toBe(GRASS_THEME);
  });

  it('covers the frozen pass in snow, with an icy road and frosted scenery', () => {
    const theme = boardTheme('frozen_pass');
    expect(theme).toBe(SNOW_THEME);
    expect(theme.cover).not.toBeNull();
    expect(theme.plazas).toBe(false);
    expect(theme.roadColor).not.toBe(GRASS_THEME.roadColor);
    // Mostly snowy pines, rocks and drifts, drawn rather than taken from the grassy sprites.
    const shapes = new Set(theme.decorations.flatMap((decoration) => (decoration.kind === 'drawn' ? [decoration.shape] : [])));
    expect(shapes).toEqual(new Set(['pine', 'rock', 'drift']));
    // Nothing that grows in a meadow, or stands on a patch of grass, pokes out of the snow.
    const sprites = theme.decorations.flatMap((decoration) => (decoration.kind === 'sprite' ? [decoration.sprite] : []));
    for (const grassy of ['grass-flowers', 'mushrooms', 'grass-tuft', 'stones', 'bush']) expect(sprites).not.toContain(grassy);
  });

  it('covers the fallen citadel in ash, with a road of old stone, plazas where roads meet, and ruins and braziers', () => {
    const theme = boardTheme('fallen_citadel');
    expect(theme).toBe(CITADEL_THEME);
    expect(theme.cover).not.toBeNull();
    expect(theme.cover?.color).not.toBe(SNOW_THEME.cover?.color);
    expect(theme.roadColor).not.toBe(GRASS_THEME.roadColor);
    expect(theme.roadColor).not.toBe(SNOW_THEME.roadColor);
    expect(theme.plazas).toBe(true);
    const shapes = new Set(theme.decorations.flatMap((decoration) => (decoration.kind === 'drawn' ? [decoration.shape] : [])));
    for (const shape of ['pillar', 'rubble', 'brazier'] as const) expect(shapes.has(shape), shape).toBe(true);
    // Nothing green grows in the ash.
    const sprites = theme.decorations.flatMap((decoration) => (decoration.kind === 'sprite' ? [decoration.sprite] : []));
    for (const green of ['grass-flowers', 'mushrooms', 'grass-tuft', 'bush', 'tree-round', 'tree-pine']) expect(sprites).not.toContain(green);
  });

  /** How far apart two colors are, over their three channels. */
  const contrast = (a: number, b: number) =>
    [16, 8, 0].reduce((sum, shift) => sum + Math.abs(((a >> shift) & 0xff) - ((b >> shift) & 0xff)), 0);

  it('covers the cursed dunes in sand, with ripples, cacti, bones and half-buried ruins', () => {
    const theme = boardTheme('cursed_dunes');
    expect(theme).toBe(DUNES_THEME);
    expect(theme.cover).not.toBeNull();
    expect(new Set(theme.decorations.map((decoration) => (decoration.kind === 'drawn' ? decoration.shape : decoration.sprite)))).toEqual(
      new Set(['ripple', 'cactus', 'bones', 'buried']),
    );
    expect(theme.plazas).toBe(false);
  });

  it('covers the withered woods in dark moss, with dead trees, glowing mushrooms and roots, and a clearing where the roads cross', () => {
    const theme = boardTheme('withered_woods');
    expect(theme).toBe(WOODS_THEME);
    expect(theme.cover).not.toBeNull();
    expect(new Set(theme.decorations.map((decoration) => (decoration.kind === 'drawn' ? decoration.shape : decoration.sprite)))).toEqual(
      new Set(['deadTree', 'glowshroom', 'root']),
    );
    expect(theme.plazas).toBe(true);
    expect(roadJunctions(findMap('withered_woods').level.paths)).toHaveLength(1);
  });

  it('keeps every covered map apart from the others, and its road apart from its ground', () => {
    const covered = [SNOW_THEME, CITADEL_THEME, DUNES_THEME, WOODS_THEME, ABYSS_THEME];
    for (const theme of covered) {
      expect(contrast(theme.roadColor, theme.cover!.color)).toBeGreaterThanOrEqual(60);
      for (const other of covered.filter((candidate) => candidate !== theme)) {
        expect(contrast(theme.cover!.color, other.cover!.color)).toBeGreaterThanOrEqual(30);
        expect(theme.roadColor).not.toBe(other.roadColor);
      }
    }
  });

  it('covers the heart of the abyss in cracked dark rock, with glowing fissures, rock spires and ruined banners', () => {
    const theme = boardTheme('abyss_heart');
    expect(theme).toBe(ABYSS_THEME);
    expect(theme.cover).not.toBeNull();
    for (const other of [SNOW_THEME, CITADEL_THEME]) {
      expect(theme.cover?.color).not.toBe(other.cover?.color);
      expect(theme.roadColor).not.toBe(other.roadColor);
    }
    expect(theme.roadColor).not.toBe(GRASS_THEME.roadColor);
    // Darker than the ash: the ground is cracked rock, lit only by the fissures.
    const brightness = (color: number) => ((color >> 16) & 0xff) + ((color >> 8) & 0xff) + (color & 0xff);
    expect(brightness(theme.cover!.color)).toBeLessThan(brightness(CITADEL_THEME.cover!.color));
    expect(theme.plazas).toBe(true);
    const shapes = new Set(theme.decorations.flatMap((decoration) => (decoration.kind === 'drawn' ? [decoration.shape] : [])));
    for (const shape of ['fissure', 'spire', 'banner'] as const) expect(shapes.has(shape), shape).toBe(true);
    const sprites = theme.decorations.flatMap((decoration) => (decoration.kind === 'sprite' ? [decoration.sprite] : []));
    expect(sprites).toEqual([]);
  });

  it('keeps plazas to the citadel, the woods and the abyss: the other maps draw their roads as they always did', () => {
    for (const map of MAPS.filter((candidate) => !['fallen_citadel', 'withered_woods', 'abyss_heart'].includes(candidate.id))) {
      expect(boardTheme(map.id).plazas, map.id).toBe(false);
    }
  });

  it('finds where roads meet: the first point each pair of roads shares', () => {
    expect(roadJunctions(findMap('fallen_citadel').level.paths)).toEqual([{ x: 672, y: 300 }]);
    expect(roadJunctions(findMap('crossroads').level.paths)).toEqual([{ x: 330, y: 320 }]);
    expect(roadJunctions(findMap('meadow').level.paths)).toEqual([]);
    // The portal, where its two roads start, and the plazas where each gate's road joins one.
    expect(roadJunctions(findMap('abyss_heart').level.paths)).toEqual([
      { x: 768, y: 400 },
      { x: 660, y: 250 },
      { x: 876, y: 250 },
    ]);
  });

  it('scatters as much scenery for each part of a larger world as on a screen-sized one', () => {
    expect(decorationAttempts({ width: 960, height: 540 })).toBe(150);
    expect(decorationAttempts({ width: 1344, height: 756 })).toBe(Math.round(150 * 1.96));
    // The snow's flecks stay exactly as many on a screen-sized map.
    for (const fleck of SNOW_THEME.cover!.flecks) expect(fleckCount(fleck.count, { width: 960, height: 540 })).toBe(fleck.count);
    expect(fleckCount(700, { width: 1344, height: 756 })).toBe(Math.round(700 * 1.96));
  });

  it('only scatters sprites the game has', () => {
    for (const theme of [GRASS_THEME, SNOW_THEME, CITADEL_THEME, DUNES_THEME, WOODS_THEME, ABYSS_THEME]) {
      for (const decoration of theme.decorations) {
        if (decoration.kind !== 'sprite') continue;
        expect(existsSync(`public/assets/sprites/${decoration.sprite}.png`), decoration.sprite).toBe(true);
      }
      expect(theme.decorations.every((decoration) => decoration.weight > 0)).toBe(true);
    }
  });
});
