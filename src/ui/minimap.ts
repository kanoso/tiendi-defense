import type { Point } from '../core/path';
import type { Size, View } from './camera';
import type { Rect } from './hudLayout';

// The minimap of a map larger than the screen: the whole world, small, in the
// bottom left corner, beside the hero cards. Pure arithmetic; the scene draws it.

/** Where the minimap is drawn on screen, and how many screen pixels one world pixel takes there. */
export interface MinimapLayout {
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
}

/** The most room it may take: the hero cards start 128 px from the left edge. */
const MAX_WIDTH = 112;
const MAX_HEIGHT = 76;
const MARGIN = 6;

export function minimapLayout(world: Size, screen: Size): MinimapLayout {
  const scale = Math.min(MAX_WIDTH / world.width, MAX_HEIGHT / world.height);
  const width = world.width * scale;
  const height = world.height * scale;
  return { left: MARGIN, top: screen.height - MARGIN - height, width, height, scale };
}

/** Where a world point is drawn on the minimap, in screen pixels. */
export function toMinimap(point: Point, layout: MinimapLayout): Point {
  return { x: layout.left + point.x * layout.scale, y: layout.top + point.y * layout.scale };
}

/** The world point a screen point on the minimap shows, kept inside the world. */
export function fromMinimap(point: Point, layout: MinimapLayout, world: Size): Point {
  const x = (point.x - layout.left) / layout.scale;
  const y = (point.y - layout.top) / layout.scale;
  return { x: Math.min(world.width, Math.max(0, x)), y: Math.min(world.height, Math.max(0, y)) };
}

export function insideMinimap(point: Point, layout: MinimapLayout): boolean {
  return (
    point.x >= layout.left &&
    point.x <= layout.left + layout.width &&
    point.y >= layout.top &&
    point.y <= layout.top + layout.height
  );
}

/** The frame round the part of the world on screen, drawn on the minimap. */
export function minimapViewRect(view: View, screen: Size, layout: MinimapLayout): Rect {
  return {
    left: layout.left + view.x * layout.scale,
    top: layout.top + view.y * layout.scale,
    right: layout.left + (view.x + screen.width) * layout.scale,
    bottom: layout.top + (view.y + screen.height) * layout.scale,
  };
}
