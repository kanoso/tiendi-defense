import Phaser from 'phaser';
import { pointAt, type Point } from '../core/path';
import { createRng, nextFloat } from '../core/rng';
import type { Level } from '../core/simulation';
import { GRASS_THEME, SNOWY_SCENERY, type BoardTheme, type DrawnShape, type SnowCover } from './boardTheme';
import { GROUND_SCALE, PATH_WIDTH, SLOT_RADIUS } from './styles';

/** Room kept clear at the top and bottom for the status bar and the hero cards. */
const INTERFACE_TOP = 78;
const INTERFACE_BOTTOM = 84;

const DECORATION_ATTEMPTS = 150;
/** A fixed seed: the map looks the same in every game. */
const DECORATION_SEED = 20;

/** Another fixed seed for the flecks on the snow. */
const SNOW_SEED = 7;

/**
 * Draws the parts of the map that never change: ground, scenery, road and build
 * slots, in the map's look (see `boardTheme`).
 */
export function drawBoard(scene: Phaser.Scene, level: Level, theme: BoardTheme = GRASS_THEME): void {
  const ground = scene.add
    .tileSprite(0, 0, level.width, level.height, 'grass')
    .setOrigin(0)
    .setTileScale(GROUND_SCALE)
    .setDepth(-3);
  if (theme.snow) {
    // The grass lies under the snow; the flecks give it some texture.
    ground.setTintFill(theme.snow.color);
    drawSnowFlecks(scene, level, theme.snow);
  }
  scatterDecorations(scene, level, theme);
  drawPath(scene, level, theme);
  drawBuildSlots(scene, level);
}

/** Pixel-sized flecks of shade and glitter, the same in every game. */
function drawSnowFlecks(scene: Phaser.Scene, level: Level, snow: SnowCover): void {
  const rng = createRng(SNOW_SEED);
  const graphics = scene.add.graphics().setDepth(-3);
  for (const fleck of snow.flecks) {
    graphics.fillStyle(fleck.color, fleck.alpha);
    for (let i = 0; i < fleck.count; i++) {
      const x = Math.floor(nextFloat(rng) * level.width / GROUND_SCALE) * GROUND_SCALE;
      const y = Math.floor(nextFloat(rng) * level.height / GROUND_SCALE) * GROUND_SCALE;
      graphics.fillRect(x, y, GROUND_SCALE, GROUND_SCALE);
    }
  }
}

/** Scenery only goes where nothing happens: off the road, the slots and the interface. */
function scatterDecorations(scene: Phaser.Scene, level: Level, theme: BoardTheme): void {
  const rng = createRng(DECORATION_SEED);
  const roadSamples: Point[] = [];
  for (const path of level.paths) {
    for (let distance = 0; distance <= path.length; distance += 12) {
      roadSamples.push(pointAt(path, distance));
    }
  }
  const isClear = (x: number, y: number): boolean => {
    if (y < INTERFACE_TOP || y > level.height - INTERFACE_BOTTOM) return false;
    if (roadSamples.some((p) => Math.hypot(p.x - x, p.y - y) < PATH_WIDTH / 2 + 26)) return false;
    if (level.buildSlots.some((p) => Math.hypot(p.x - x, p.y - y) < SLOT_RADIUS + 26)) return false;
    return !level.heroes.some((p) => Math.hypot(p.x - x, p.y - y) < 34);
  };

  const decorations = theme.decorations;
  const shapes = scene.add.graphics().setDepth(-1);
  const totalWeight = decorations.reduce((sum, decoration) => sum + decoration.weight, 0);
  for (let attempt = 0; attempt < DECORATION_ATTEMPTS; attempt++) {
    const x = Math.round(nextFloat(rng) * level.width);
    const y = Math.round(nextFloat(rng) * level.height);
    let roll = nextFloat(rng) * totalWeight;
    const decoration = decorations.find((candidate) => (roll -= candidate.weight) < 0)!;
    if (!isClear(x, y)) continue;
    if (decoration.kind === 'drawn') drawShape(shapes, decoration.shape, x, y, decoration.scale);
    else scene.add.image(x, y, decoration.sprite).setScale(decoration.scale).setDepth(-1);
  }
}

/** Each bough of a pine, from the bottom up, in px at scale 1: how high its base sits, its half width and its height. */
const PINE_BOUGHS: readonly { base: number; half: number; height: number }[] = [
  { base: 6, half: 14, height: 16 },
  { base: 15, half: 11, height: 14 },
  { base: 24, half: 8, height: 13 },
];
/** How much of each bough, from its tip, is white with snow. */
const PINE_SNOW_CAP = 0.45;
/** The soft shadow on the snow under each piece of scenery, in px at scale 1. */
const SHADOW = { width: 30, height: 9, alpha: 0.8 };

/** Snowy scenery, standing on (`x`, `y`) at scale `s`, over a soft shadow. */
function drawShape(g: Phaser.GameObjects.Graphics, shape: DrawnShape, x: number, y: number, s: number): void {
  g.fillStyle(SNOWY_SCENERY.snowShade, SHADOW.alpha);
  g.fillEllipse(x, y, SHADOW.width * s, SHADOW.height * s);
  if (shape === 'pine') drawPine(g, x, y, s);
  else if (shape === 'rock') drawRock(g, x, y, s);
  else drawDrift(g, x, y, s);
}

/** A pine with snow on its boughs: a trunk and three boughs, widest at the bottom. */
function drawPine(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = SNOWY_SCENERY;
  g.fillStyle(colors.bark, 1);
  g.fillRect(x - 2 * s, y - 7 * s, 4 * s, 7 * s);
  for (const { base, half, height } of PINE_BOUGHS) {
    const bottom = y - base * s;
    const top = bottom - height * s;
    g.fillStyle(colors.pineShade, 1);
    g.fillTriangle(x - half * s, bottom, x + half * s, bottom, x, top);
    // The lit side, a little narrower, over the shade.
    g.fillStyle(colors.pineGreen, 1);
    g.fillTriangle(x - half * s, bottom, x + (half - 3) * s, bottom - 2 * s, x, top);
    g.fillStyle(colors.snow, 1);
    const capBottom = top + height * PINE_SNOW_CAP * s;
    const capHalf = half * PINE_SNOW_CAP * s;
    g.fillTriangle(x - capHalf, capBottom, x + capHalf, capBottom, x, top);
  }
}

/** A rock, lit on one side and capped with snow. */
function drawRock(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = SNOWY_SCENERY;
  g.fillStyle(colors.rock, 1);
  g.fillEllipse(x, y - 7 * s, 24 * s, 15 * s);
  g.fillStyle(colors.rockLight, 1);
  g.fillEllipse(x - 3 * s, y - 8 * s, 12 * s, 8 * s);
  g.fillStyle(colors.snow, 1);
  g.fillEllipse(x, y - 12 * s, 18 * s, 6 * s);
}

/** A drift: a low mound of snow, shaded underneath. */
function drawDrift(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = SNOWY_SCENERY;
  g.fillStyle(colors.snowShade, 1);
  g.fillEllipse(x + 2 * s, y - 3 * s, 34 * s, 11 * s);
  g.fillStyle(colors.snow, 1);
  g.fillEllipse(x, y - 5 * s, 30 * s, 9 * s);
}

function drawPath(scene: Phaser.Scene, level: Level, theme: BoardTheme): void {
  const roads = level.paths.map((path) =>
    path.points.map((p) => new Phaser.Math.Vector2(p.x, p.y)),
  );
  const graphics = scene.add.graphics().setDepth(-2);
  // Every border first, then every road on top, so roads that meet join cleanly.
  for (const points of roads) strokeRoad(graphics, points, PATH_WIDTH + 8, theme.roadEdgeColor);
  for (const points of roads) strokeRoad(graphics, points, PATH_WIDTH, theme.roadColor);
}

function strokeRoad(
  graphics: Phaser.GameObjects.Graphics,
  points: Phaser.Math.Vector2[],
  width: number,
  color: number,
): void {
  graphics.lineStyle(width, color, 1);
  graphics.strokePoints(points);
  // Circles round the corners that thick line joins leave open.
  graphics.fillStyle(color, 1);
  for (const point of points) graphics.fillCircle(point.x, point.y, width / 2);
}

/** Only the slots open from the start: the blocked ones change as they are cleared, so they are drawn apart. */
function drawBuildSlots(scene: Phaser.Scene, level: Level): void {
  const graphics = scene.add.graphics().setDepth(1);
  for (const slot of level.buildSlots) {
    if (slot.clearCost === undefined) drawOpenSlot(graphics, slot);
  }
}

/** The ring with a "+" that marks where a tower can go. */
export function drawOpenSlot(graphics: Phaser.GameObjects.Graphics, point: Point): void {
  graphics.fillStyle(0x2f4a22, 0.45);
  graphics.fillCircle(point.x, point.y, SLOT_RADIUS);
  graphics.lineStyle(2, 0xf4f1e8, 0.75);
  graphics.strokeCircle(point.x, point.y, SLOT_RADIUS);
  graphics.lineBetween(point.x - 6, point.y, point.x + 6, point.y);
  graphics.lineBetween(point.x, point.y - 6, point.x, point.y + 6);
}
