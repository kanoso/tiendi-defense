import type { Point } from '../core/path';

// The camera over a map larger than the screen: pure arithmetic, so it can be
// tested without a browser. The scene owns the Phaser camera and feeds it the
// views worked out here. The simulation never sees any of it: every command
// still carries world coordinates.

export interface Size {
  width: number;
  height: number;
}

/** The top left corner of the screen, in world pixels: the camera's scroll. */
export interface View {
  x: number;
  y: number;
}

/**
 * How far a press has to travel, in screen pixels, before it pans the map
 * instead of counting as a tap. A finger wobbles more than a mouse.
 */
export const DRAG_THRESHOLD = { mouse: 8, touch: 14 } as const;

/** How fast the arrow keys pan the map, in world pixels per second. */
export const KEY_PAN_SPEED = 720;

/** Two presses of the same hero key closer than this center the view on the hero. */
export const DOUBLE_PRESS_MS = 400;

/** Whether the world is larger than the screen, so there is somewhere to pan to. */
export function canScroll(world: Size, screen: Size): boolean {
  return world.width > screen.width || world.height > screen.height;
}

/** The view moved back inside the world, to whole pixels. A world no larger than the screen never moves. */
export function clampView(view: View, world: Size, screen: Size): View {
  const maxX = Math.max(0, world.width - screen.width);
  const maxY = Math.max(0, world.height - screen.height);
  return {
    x: Math.round(Math.min(maxX, Math.max(0, view.x))),
    y: Math.round(Math.min(maxY, Math.max(0, view.y))),
  };
}

/** The view with `point` in the middle of the screen, or as near as the edges of the world allow. */
export function centerViewOn(point: Point, world: Size, screen: Size): View {
  return clampView({ x: point.x - screen.width / 2, y: point.y - screen.height / 2 }, world, screen);
}

/** Where a game starts: centered on the heroes, or on the middle of the world when there are none. */
export function startView(heroes: readonly Point[], world: Size, screen: Size): View {
  if (heroes.length === 0) return centerViewOn({ x: world.width / 2, y: world.height / 2 }, world, screen);
  const x = heroes.reduce((sum, hero) => sum + hero.x, 0) / heroes.length;
  const y = heroes.reduce((sum, hero) => sum + hero.y, 0) / heroes.length;
  return centerViewOn({ x, y }, world, screen);
}

/**
 * The view after the arrow keys held for `deltaMs`: `dirX` and `dirY` are -1,
 * 0 or 1. Real time, not game time: panning works the same in a pause.
 */
export function keyPan(view: View, dirX: number, dirY: number, deltaMs: number, world: Size, screen: Size): View {
  const step = (KEY_PAN_SPEED * deltaMs) / 1000;
  // Unrounded until the end, or slow frames would never move a whole pixel.
  const maxX = Math.max(0, world.width - screen.width);
  const maxY = Math.max(0, world.height - screen.height);
  return {
    x: Math.min(maxX, Math.max(0, view.x + dirX * step)),
    y: Math.min(maxY, Math.max(0, view.y + dirY * step)),
  };
}

/** Whether a hero key pressed `now` is the second of a quick pair on the same key. */
export function isDoublePress(last: { key: string; at: number } | null, key: string, now: number): boolean {
  return last !== null && last.key === key && now - last.at <= DOUBLE_PRESS_MS;
}

interface Press {
  id: number;
  x: number;
  y: number;
  view: View;
  touch: boolean;
  dragging: boolean;
  /** When it was pressed, in ms. */
  at: number;
}

/**
 * A press held this long without dragging is no tap any more: a press from
 * another pointer takes over from it, in case its release was lost.
 */
export const STALE_PRESS_MS = 1500;

/** What a followed press turned out to be once released. */
export interface PanRelease {
  kind: 'tap' | 'drag';
  /** Where in the world the pointer came down, in the view as it was then: where a tap lands. */
  x: number;
  y: number;
}

/**
 * One pointer pressed on the map, followed until it is released: a drag once it
 * travels past the threshold, a tap otherwise. Only the first pointer down is
 * followed; another finger meanwhile is ignored, unless the followed press is
 * stale: its pointer no longer down (its release was lost) or held past
 * `STALE_PRESS_MS` without dragging. Positions are screen pixels.
 */
export class PointerPan {
  private current: Press | null = null;

  /** Whether a press is being followed. */
  get pressed(): boolean {
    return this.current !== null;
  }

  /** Whether the press being followed has turned into a drag. */
  get dragging(): boolean {
    return this.current?.dragging ?? false;
  }

  /** `now` in ms; `isDown` tells whether a pointer, by id, is still down. */
  press(id: number, x: number, y: number, view: View, touch: boolean, now: number, isDown: (id: number) => boolean): void {
    const current = this.current;
    if (current && current.id !== id && isDown(current.id)) {
      const held = now - current.at;
      if (current.dragging || held <= STALE_PRESS_MS) return;
    }
    this.current = { id, x, y, view: { x: view.x, y: view.y }, touch, dragging: false, at: now };
  }

  /** The view the drag asks for, or null while it is still a possible tap (or not this pointer). */
  move(id: number, x: number, y: number, world: Size, screen: Size): View | null {
    const press = this.current;
    if (!press || press.id !== id) return null;
    const dx = x - press.x;
    const dy = y - press.y;
    if (!press.dragging) {
      const threshold = press.touch ? DRAG_THRESHOLD.touch : DRAG_THRESHOLD.mouse;
      if (Math.sqrt(dx * dx + dy * dy) < threshold) return null;
      press.dragging = true;
    }
    return clampView({ x: press.view.x - dx, y: press.view.y - dy }, world, screen);
  }

  /** What the press turned out to be, once released; null for a pointer it was not following. */
  release(id: number): PanRelease | null {
    const press = this.current;
    if (!press || press.id !== id) return null;
    this.current = null;
    return {
      kind: press.dragging ? 'drag' : 'tap',
      x: press.x + Math.round(press.view.x),
      y: press.y + Math.round(press.view.y),
    };
  }

  /** Forgets the press, so its release does nothing. */
  cancel(): void {
    this.current = null;
  }
}
