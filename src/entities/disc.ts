import type Phaser from 'phaser';

/**
 * A filled circle for what is drawn many times a frame. Phaser's own is cut
 * into a hundred points whatever its size, and works all of them out again on
 * every frame; at a few pixels across, `points` of them look the same.
 */
export function drawDisc(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, points = 14): void {
  g.fillEllipse(x, y, radius * 2, radius * 2, points);
}
