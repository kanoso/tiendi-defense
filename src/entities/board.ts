import Phaser from 'phaser';
import { pointAt, type Point } from '../core/path';
import { createRng, nextFloat } from '../core/rng';
import type { Level } from '../core/simulation';
import {
  ABYSS_SCENERY,
  decorationAttempts,
  DESERT_SCENERY,
  fleckCount,
  GRASS_THEME,
  roadJunctions,
  RUINED_SCENERY,
  SNOWY_SCENERY,
  WITHERED_SCENERY,
  type BoardTheme,
  type DrawnShape,
  type GroundCover,
} from './boardTheme';
import { GROUND_SCALE, PATH_WIDTH, SLOT_RADIUS } from './styles';

/** Room kept clear at the top and bottom for the status bar and the hero cards. */
const INTERFACE_TOP = 78;
const INTERFACE_BOTTOM = 84;

/** How far scenery keeps from the middle of a map's own buildings. */
const STRUCTURE_CLEARANCE = 70;

/** A fixed seed: the map looks the same in every game. */
const DECORATION_SEED = 20;

/** Another fixed seed for the flecks on the ground cover. */
const COVER_SEED = 7;

/** How far a plaza reaches round the spot where roads meet. */
const PLAZA_RADIUS = 52;

/**
 * Draws the parts of the map that never change: ground, scenery, road and build
 * slots, in the map's look (see `boardTheme`), over the whole world.
 */
export function drawBoard(scene: Phaser.Scene, level: Level, theme: BoardTheme = GRASS_THEME): void {
  const ground = scene.add
    .tileSprite(0, 0, level.width, level.height, 'grass')
    .setOrigin(0)
    .setTileScale(GROUND_SCALE)
    .setDepth(-3);
  if (theme.cover) {
    // The grass lies under the snow or the ash; the flecks give it some texture.
    ground.setTintFill(theme.cover.color);
    drawCoverFlecks(scene, level, theme.cover);
  }
  scatterDecorations(scene, level, theme);
  drawPath(scene, level, theme);
  drawBuildSlots(scene, level);
}

/**
 * Draws `graphics` once into a picture of the world and drops it. A graphics
 * object is drawn again from its shapes on every frame, which for thousands
 * of flecks and strokes costs more than the rest of the frame on a slow
 * machine; a picture costs one quad.
 */
/** Just under the sprite decorations (depth -1), above the roads (-2). */
const DRAWN_DECORATION_DEPTH = -1.1;

function bake(scene: Phaser.Scene, level: Level, graphics: Phaser.GameObjects.Graphics): void {
  scene.add
    .renderTexture(0, 0, level.width, level.height)
    .setOrigin(0)
    .setDepth(graphics.depth)
    .draw(graphics);
  graphics.destroy();
}

/** Pixel-sized flecks of shade and glitter, the same in every game. */
function drawCoverFlecks(scene: Phaser.Scene, level: Level, cover: GroundCover): void {
  const rng = createRng(COVER_SEED);
  const graphics = scene.add.graphics().setDepth(-3);
  for (const fleck of cover.flecks) {
    graphics.fillStyle(fleck.color, fleck.alpha);
    for (let i = 0, count = fleckCount(fleck.count, level); i < count; i++) {
      const x = Math.floor(nextFloat(rng) * level.width / GROUND_SCALE) * GROUND_SCALE;
      const y = Math.floor(nextFloat(rng) * level.height / GROUND_SCALE) * GROUND_SCALE;
      graphics.fillRect(x, y, GROUND_SCALE, GROUND_SCALE);
    }
  }
  bake(scene, level, graphics);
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
    if (level.structures?.some((p) => Math.hypot(p.x - x, p.y - y) < STRUCTURE_CLEARANCE)) return false;
    return !level.heroes.some((p) => Math.hypot(p.x - x, p.y - y) < 34);
  };

  const decorations = theme.decorations;
  // Baked after the sprite decorations are added, so it sits a hair below them,
  // as the drawn shapes did when they were drawn live underneath.
  const shapes = scene.add.graphics().setDepth(DRAWN_DECORATION_DEPTH);
  const totalWeight = decorations.reduce((sum, decoration) => sum + decoration.weight, 0);
  for (let attempt = 0, attempts = decorationAttempts(level); attempt < attempts; attempt++) {
    const x = Math.round(nextFloat(rng) * level.width);
    const y = Math.round(nextFloat(rng) * level.height);
    let roll = nextFloat(rng) * totalWeight;
    const decoration = decorations.find((candidate) => (roll -= candidate.weight) < 0)!;
    if (!isClear(x, y)) continue;
    if (decoration.kind === 'drawn') drawShape(shapes, decoration.shape, x, y, decoration.scale);
    else scene.add.image(x, y, decoration.sprite).setScale(decoration.scale).setDepth(-1);
  }
  bake(scene, level, shapes);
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

/** Scenery drawn with shapes, standing on (`x`, `y`) at scale `s`, over a soft shadow. */
function drawShape(g: Phaser.GameObjects.Graphics, shape: DrawnShape, x: number, y: number, s: number): void {
  const { shadow, draw } = DRAWN_SHAPES[shape];
  if (shadow !== null) {
    g.fillStyle(shadow, SHADOW.alpha);
    g.fillEllipse(x, y, SHADOW.width * s, SHADOW.height * s);
  }
  draw(g, x, y, s);
}

/** How each shape is drawn, and the color of its shadow: null for what lies flat on the ground. */
const DRAWN_SHAPES: Record<
  DrawnShape,
  { shadow: number | null; draw: (g: Phaser.GameObjects.Graphics, x: number, y: number, s: number) => void }
> = {
  pine: { shadow: SNOWY_SCENERY.snowShade, draw: drawPine },
  rock: { shadow: SNOWY_SCENERY.snowShade, draw: drawRock },
  drift: { shadow: SNOWY_SCENERY.snowShade, draw: drawDrift },
  pillar: { shadow: RUINED_SCENERY.shadow, draw: drawPillar },
  rubble: { shadow: RUINED_SCENERY.shadow, draw: drawRubble },
  brazier: { shadow: RUINED_SCENERY.shadow, draw: drawBrazier },
  fissure: { shadow: null, draw: drawFissure },
  spire: { shadow: ABYSS_SCENERY.shadow, draw: drawSpire },
  banner: { shadow: ABYSS_SCENERY.shadow, draw: drawBanner },
  ripple: { shadow: null, draw: drawRipple },
  cactus: { shadow: DESERT_SCENERY.shadow, draw: drawCactus },
  bones: { shadow: null, draw: drawBones },
  buried: { shadow: DESERT_SCENERY.shadow, draw: drawBuried },
  deadTree: { shadow: WITHERED_SCENERY.shadow, draw: drawDeadTree },
  glowshroom: { shadow: WITHERED_SCENERY.shadow, draw: drawGlowshroom },
  root: { shadow: null, draw: drawRoot },
};

/** Two crests the wind left in the sand, lit on top and shaded under. */
function drawRipple(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = DESERT_SCENERY;
  for (const [dx, dy, half] of [[-6, -5, 20], [7, 5, 16]] as const) {
    for (const [lift, color] of [[2, colors.trough], [0, colors.crest]] as const) {
      g.lineStyle(2 * s, color, 0.9);
      g.beginPath();
      for (let step = 0; step <= 8; step++) {
        const along = (step / 8) * 2 - 1;
        const px = x + (dx + along * half) * s;
        const py = y + (dy + lift - 4 * Math.cos(along * Math.PI * 0.5)) * s;
        if (step === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    }
  }
}

/** A cactus with two arms and a flower. */
function drawCactus(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = DESERT_SCENERY;
  g.fillStyle(colors.cactusDark, 1);
  g.fillRoundedRect(x - 5 * s, y - 32 * s, 10 * s, 32 * s, 4 * s);
  g.fillRect(x - 13 * s, y - 17 * s, 9 * s, 5 * s);
  g.fillRoundedRect(x - 14 * s, y - 25 * s, 6 * s, 13 * s, 2 * s);
  g.fillRect(x + 4 * s, y - 13 * s, 9 * s, 5 * s);
  g.fillRoundedRect(x + 8 * s, y - 22 * s, 6 * s, 14 * s, 2 * s);
  g.fillStyle(colors.cactus, 1);
  g.fillRoundedRect(x - 5 * s, y - 32 * s, 8 * s, 32 * s, 3 * s);
  g.fillStyle(colors.cactusLight, 1);
  g.fillRect(x - 3 * s, y - 28 * s, 2 * s, 26 * s);
  g.fillStyle(colors.bloom, 1);
  g.fillCircle(x, y - 33 * s, 3 * s);
}

/** A skull and the ribs of something large, bleached by the sun. */
function drawBones(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = DESERT_SCENERY;
  g.lineStyle(3 * s, colors.boneShade, 1);
  g.lineBetween(x - 2 * s, y, x + 18 * s, y - 1 * s);
  for (let rib = 0; rib < 3; rib++) {
    const left = x + (3 + rib * 6) * s;
    g.lineStyle(2 * s, colors.bone, 1);
    g.lineBetween(left, y, left + 2 * s, y - (12 - rib * 2) * s);
    g.lineBetween(left + 2 * s, y - (12 - rib * 2) * s, left + 5 * s, y - (13 - rib * 2) * s);
  }
  g.fillStyle(colors.bone, 1);
  g.fillCircle(x - 9 * s, y - 5 * s, 6 * s);
  g.fillRect(x - 13 * s, y - 2 * s, 7 * s, 4 * s);
  g.fillStyle(colors.stoneDark, 1);
  g.fillCircle(x - 11 * s, y - 5 * s, 1.6 * s);
  g.fillCircle(x - 7 * s, y - 5 * s, 1.6 * s);
}

/** An arch of an old building, sunk to its shoulders in the sand. */
function drawBuried(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = DESERT_SCENERY;
  g.fillStyle(colors.stoneDark, 1);
  g.fillRect(x - 15 * s, y - 17 * s, 9 * s, 17 * s);
  g.fillRect(x + 6 * s, y - 24 * s, 9 * s, 24 * s);
  g.fillStyle(colors.stone, 1);
  g.fillRect(x - 15 * s, y - 17 * s, 7 * s, 17 * s);
  g.fillRect(x + 6 * s, y - 24 * s, 7 * s, 24 * s);
  g.fillStyle(colors.stoneLight, 1);
  g.fillRect(x - 16 * s, y - 19 * s, 11 * s, 3 * s);
  g.fillRect(x + 3 * s, y - 27 * s, 14 * s, 4 * s);
  // The sand heaped up against it.
  g.fillStyle(colors.trough, 1);
  g.fillEllipse(x, y + 1 * s, 40 * s, 11 * s);
  g.fillStyle(colors.crest, 1);
  g.fillEllipse(x - 3 * s, y, 32 * s, 6 * s);
}

/** A bare tree: a crooked trunk and branches with nothing left on them. */
function drawDeadTree(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = WITHERED_SCENERY;
  const limbs = [
    [0, 0, 1, -18, 7],
    [1, -18, -3, -32, 5],
    [0, -14, 12, -26, 4],
    [12, -26, 13, -37, 2.5],
    [12, -26, 20, -30, 2],
    [-1, -22, -12, -30, 3],
    [-12, -30, -13, -39, 2],
    [-3, -32, 3, -43, 2.5],
    [-3, -32, -8, -44, 2],
  ] as const;
  for (const [offset, color] of [[1, colors.barkDark], [0, colors.bark]] as const) {
    for (const [fromX, fromY, toX, toY, width] of limbs) {
      g.lineStyle(width * s, color, 1);
      g.lineBetween(x + (fromX + offset) * s, y + fromY * s, x + (toX + offset) * s, y + toY * s);
    }
  }
  g.lineStyle(1.5 * s, colors.barkLight, 1);
  g.lineBetween(x - 2 * s, y - 1 * s, x - 1 * s, y - 17 * s);
  g.fillStyle(colors.barkDark, 1);
  g.fillTriangle(x - 8 * s, y, x + 9 * s, y, x, y - 8 * s);
}

/** Three mushrooms that glow in the dark. */
function drawGlowshroom(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = WITHERED_SCENERY;
  g.fillStyle(colors.glow, 0.1);
  g.fillCircle(x, y - 7 * s, 24 * s);
  g.fillStyle(colors.glow, 0.14);
  g.fillCircle(x, y - 7 * s, 15 * s);
  for (const [dx, height, cap] of [[-8, 8, 6], [8, 6, 5], [0, 14, 8]] as const) {
    g.fillStyle(colors.stem, 1);
    g.fillRect(x + (dx - 1.5) * s, y - height * s, 3 * s, height * s);
    g.fillStyle(colors.cap, 1);
    g.fillEllipse(x + dx * s, y - height * s, cap * 2 * s, cap * 1.1 * s);
    g.fillStyle(colors.capLight, 1);
    g.fillCircle(x + (dx - 2) * s, y - (height + 1) * s, 1.4 * s);
  }
}

/** Roots breaking out of the ground and back into it. */
function drawRoot(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = WITHERED_SCENERY;
  for (const [dx, dy, half, rise] of [[-8, 0, 13, 9], [10, 4, 10, 6]] as const) {
    for (const [offset, color, width] of [[1.5, colors.barkDark, 5], [0, colors.bark, 3.5], [-1, colors.barkLight, 1]] as const) {
      g.lineStyle(width * s, color, 1);
      g.beginPath();
      for (let step = 0; step <= 8; step++) {
        const along = (step / 8) * 2 - 1;
        const px = x + (dx + along * half) * s;
        const py = y + (dy + offset - rise * (1 - along * along)) * s;
        if (step === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    }
  }
}

/** A crack in the rock, glowing with lava, with violet light at its ends. */
function drawFissure(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = ABYSS_SCENERY;
  // A zigzag of short strokes, lit from inside.
  const points = [
    { x: x - 18 * s, y: y - 2 * s },
    { x: x - 8 * s, y: y + 3 * s },
    { x: x + 1 * s, y: y - 3 * s },
    { x: x + 10 * s, y: y + 2 * s },
    { x: x + 19 * s, y: y - 1 * s },
  ];
  g.fillStyle(colors.lava, 0.12);
  g.fillEllipse(x, y, 46 * s, 16 * s);
  for (const [width, color, alpha] of [
    [6 * s, colors.rockDark, 1],
    [3 * s, colors.lava, 1],
    [1 * s, colors.lavaCore, 1],
  ] as const) {
    g.lineStyle(width, color, alpha);
    for (let i = 1; i < points.length; i++) g.lineBetween(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  }
  g.fillStyle(colors.violet, 0.8);
  g.fillCircle(points[0].x, points[0].y, 2 * s);
  g.fillCircle(points[points.length - 1].x, points[points.length - 1].y, 2 * s);
}

/** A jagged spire of dark rock, lit on one side. */
function drawSpire(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = ABYSS_SCENERY;
  g.fillStyle(colors.rockDark, 1);
  g.fillTriangle(x - 11 * s, y, x + 11 * s, y, x + 2 * s, y - 34 * s);
  g.fillStyle(colors.rock, 1);
  g.fillTriangle(x - 11 * s, y, x + 3 * s, y, x + 2 * s, y - 34 * s);
  g.fillStyle(colors.rockLight, 1);
  g.fillTriangle(x - 9 * s, y, x - 4 * s, y, x + 1 * s, y - 26 * s);
  // A smaller shard leaning on it.
  g.fillStyle(colors.rock, 1);
  g.fillTriangle(x + 6 * s, y, x + 15 * s, y, x + 13 * s, y - 15 * s);
}

/** One of the Horde's banners on a crooked pole, torn and hanging. */
function drawBanner(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = ABYSS_SCENERY;
  g.fillStyle(colors.pole, 1);
  g.fillRect(x - 1 * s, y - 36 * s, 3 * s, 36 * s);
  g.fillRect(x - 1 * s, y - 36 * s, 15 * s, 2 * s);
  g.fillStyle(colors.clothDark, 1);
  g.fillRect(x + 2 * s, y - 34 * s, 12 * s, 18 * s);
  g.fillStyle(colors.cloth, 1);
  g.fillRect(x + 2 * s, y - 34 * s, 10 * s, 16 * s);
  // Its torn hem.
  g.fillTriangle(x + 2 * s, y - 18 * s, x + 7 * s, y - 18 * s, x + 4 * s, y - 12 * s);
  g.fillTriangle(x + 8 * s, y - 18 * s, x + 14 * s, y - 16 * s, x + 12 * s, y - 10 * s);
  // The Horde's mark: a violet eye.
  g.fillStyle(colors.violet, 1);
  g.fillEllipse(x + 7 * s, y - 27 * s, 6 * s, 3 * s);
}

/** A broken pillar: a stub of fluted stone on its base, its top snapped off. */
function drawPillar(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = RUINED_SCENERY;
  g.fillStyle(colors.stoneDark, 1);
  g.fillRect(x - 10 * s, y - 5 * s, 20 * s, 5 * s);
  g.fillStyle(colors.stone, 1);
  g.fillRect(x - 7 * s, y - 26 * s, 14 * s, 21 * s);
  g.fillStyle(colors.stoneLight, 1);
  g.fillRect(x - 7 * s, y - 26 * s, 4 * s, 21 * s);
  g.fillStyle(colors.stoneDark, 1);
  g.fillRect(x + 1 * s, y - 24 * s, 2 * s, 19 * s);
  // The jagged break at the top.
  g.fillStyle(colors.stone, 1);
  g.fillTriangle(x - 7 * s, y - 26 * s, x + 7 * s, y - 26 * s, x - 2 * s, y - 32 * s);
  g.fillTriangle(x + 1 * s, y - 26 * s, x + 7 * s, y - 26 * s, x + 5 * s, y - 30 * s);
}

/** A heap of fallen blocks. */
function drawRubble(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = RUINED_SCENERY;
  g.fillStyle(colors.stoneDark, 1);
  g.fillRect(x - 13 * s, y - 7 * s, 11 * s, 7 * s);
  g.fillRect(x + 2 * s, y - 6 * s, 10 * s, 6 * s);
  g.fillStyle(colors.stone, 1);
  g.fillRect(x - 6 * s, y - 13 * s, 12 * s, 8 * s);
  g.fillStyle(colors.stoneLight, 1);
  g.fillRect(x - 6 * s, y - 13 * s, 12 * s, 2 * s);
  g.fillRect(x - 13 * s, y - 7 * s, 11 * s, 2 * s);
}

/** An iron brazier on three legs, still burning, its glow on the ash round it. */
function drawBrazier(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number): void {
  const colors = RUINED_SCENERY;
  g.fillStyle(colors.glow, 0.16);
  g.fillCircle(x, y - 12 * s, 26 * s);
  g.fillStyle(colors.iron, 1);
  g.fillRect(x - 7 * s, y - 9 * s, 2 * s, 9 * s);
  g.fillRect(x + 5 * s, y - 9 * s, 2 * s, 9 * s);
  g.fillRect(x - 1 * s, y - 9 * s, 2 * s, 9 * s);
  g.fillEllipse(x, y - 11 * s, 18 * s, 7 * s);
  g.fillStyle(colors.flame, 1);
  g.fillTriangle(x - 6 * s, y - 13 * s, x + 6 * s, y - 13 * s, x, y - 27 * s);
  g.fillStyle(colors.flameCore, 1);
  g.fillTriangle(x - 3 * s, y - 13 * s, x + 3 * s, y - 13 * s, x, y - 21 * s);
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
  const plazas = theme.plazas ? roadJunctions(level.paths) : [];
  // Every border first, then every road on top, so roads that meet join cleanly.
  for (const points of roads) strokeRoad(graphics, points, PATH_WIDTH + 8, theme.roadEdgeColor);
  for (const plaza of plazas) {
    graphics.fillStyle(theme.roadEdgeColor, 1);
    graphics.fillCircle(plaza.x, plaza.y, PLAZA_RADIUS + 4);
  }
  for (const points of roads) strokeRoad(graphics, points, PATH_WIDTH, theme.roadColor);
  for (const plaza of plazas) drawPlaza(graphics, plaza, theme);
  bake(scene, level, graphics);
}

/** A round plaza paved in rings of slabs, where roads meet. */
function drawPlaza(graphics: Phaser.GameObjects.Graphics, center: Point, theme: BoardTheme): void {
  graphics.fillStyle(theme.roadColor, 1);
  graphics.fillCircle(center.x, center.y, PLAZA_RADIUS);
  graphics.lineStyle(2, theme.roadEdgeColor, 0.55);
  for (const radius of [PLAZA_RADIUS * 0.4, PLAZA_RADIUS * 0.75]) graphics.strokeCircle(center.x, center.y, radius);
  // The joints between the slabs, like spokes.
  for (let spoke = 0; spoke < 8; spoke++) {
    const angle = (spoke * Math.PI) / 4 + Math.PI / 8;
    graphics.lineBetween(
      center.x + Math.cos(angle) * PLAZA_RADIUS * 0.4,
      center.y + Math.sin(angle) * PLAZA_RADIUS * 0.4,
      center.x + Math.cos(angle) * PLAZA_RADIUS,
      center.y + Math.sin(angle) * PLAZA_RADIUS,
    );
  }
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
