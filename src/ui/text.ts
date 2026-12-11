import type Phaser from 'phaser';
import { fitFontSize } from './textFit';

/**
 * Changes a text's color only when it is different. Phaser repaints the whole
 * text and uploads it to the graphics card on every `setColor`, even with the
 * same color, which is wasteful for something called on every frame.
 * (`setText` already skips the work when the text is unchanged.)
 */
export function setColorIfChanged(text: Phaser.GameObjects.Text, color: string): void {
  if (text.style.color !== color) text.setColor(color);
}

/**
 * Sizes a text so it is at most `maxWidth` wide: from `largest` down to
 * `smallest`, and wrapped onto more lines, centered, if even that is too wide.
 * Measured on the text itself, since its width depends on the machine's fonts.
 */
export function fitTextToWidth(
  text: Phaser.GameObjects.Text,
  maxWidth: number,
  largest: number,
  smallest: number,
): void {
  text.setWordWrapWidth(null);
  const fit = fitFontSize((size) => text.setFontSize(size).width, maxWidth, largest, smallest);
  text.setFontSize(fit.fontSize);
  if (fit.wrap) {
    // Phaser wraps by the letters alone; the outline is drawn around them.
    text.setAlign('center').setWordWrapWidth(maxWidth - text.style.strokeThickness);
  }
}
