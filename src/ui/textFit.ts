// Fitting a line of text into the space it has. How wide a text is drawn
// depends on the fonts of the machine (a Linux browser falls back to wider
// fonts than Windows), so the size is chosen by measuring, not fixed.

export interface FontFit {
  fontSize: number;
  /** Still too wide at the smallest size: the text must wrap onto more lines. */
  wrap: boolean;
}

/**
 * The largest whole font size, from `largest` down to `smallest`, at which
 * `widthAt(size)` fits in `maxWidth`. When none does, the smallest size with a
 * request to wrap.
 */
export function fitFontSize(
  widthAt: (fontSize: number) => number,
  maxWidth: number,
  largest: number,
  smallest: number,
): FontFit {
  if (smallest > largest) throw new Error(`smallest size ${smallest} is above the largest ${largest}`);
  for (let size = largest; size >= smallest; size--) {
    if (widthAt(size) <= maxWidth) return { fontSize: size, wrap: false };
  }
  return { fontSize: smallest, wrap: true };
}

/**
 * Where to center something `width` wide that would rather be centered on
 * `preferred`, so it stays between `left` and `right`.
 */
export function centerWithin(preferred: number, width: number, left: number, right: number): number {
  if (width >= right - left) return (left + right) / 2;
  return Math.min(Math.max(preferred, left + width / 2), right - width / 2);
}
