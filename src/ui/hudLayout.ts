// Keeping the interface clear of what is drawn on the map under it: the
// portals at the gates stand near the edges, where the interface hangs too.

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Whether two boxes share any area, or come closer than `margin`. */
export function overlaps(a: Rect, b: Rect, margin = 0): boolean {
  return (
    a.left < b.right + margin && b.left < a.right + margin && a.top < b.bottom + margin && b.top < a.bottom + margin
  );
}

/**
 * How far to move `box` sideways, away from the edge it hangs from, so it
 * leaves `gap` px between itself and every obstacle it would cover. Negative
 * moves it left; 0 when it is already clear.
 */
export function shiftClear(box: Rect, obstacles: readonly Rect[], hungFrom: 'left' | 'right', gap: number): number {
  let shift = 0;
  // Each pass clears one obstacle; moving past it can only run into one further on.
  for (let pass = 0; pass <= obstacles.length; pass++) {
    const moved = { ...box, left: box.left + shift, right: box.right + shift };
    const hit = obstacles.find((obstacle) => overlaps(moved, obstacle, gap - 1));
    if (!hit) return shift;
    shift = hungFrom === 'right' ? hit.left - gap - box.right : hit.right + gap - box.left;
  }
  return shift;
}
