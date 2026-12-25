import type Phaser from 'phaser';
import type { Point } from '../core/path';

/**
 * The bar over a hero, an enemy or a nest. `radius` sets the width; the bar
 * sits `above` px higher than `at`, plus a small gap.
 */
export function drawHealthBar(
  g: Phaser.GameObjects.Graphics,
  at: Point,
  radius: number,
  above: number,
  fraction: number,
  color: number,
): void {
  const width = radius * 2 + 4;
  const left = at.x - width / 2;
  const top = at.y - above - 9;
  g.fillStyle(0x1b1b1b, 0.85);
  g.fillRect(left - 1, top - 1, width + 2, 6);
  g.fillStyle(color, 1);
  g.fillRect(left, top, width * Math.max(0, fraction), 4);
}
