import type Phaser from 'phaser';
import type { Point } from '../core/path';
import { isAlive, isNestStanding, nestsOf, shrinesOf, type GameState, type Level, type Nest } from '../core/simulation';
import {
  HERO_STYLE,
  PATH_WIDTH,
  VIEW_AID_BOSS_COLOR,
  VIEW_AID_ENEMY_COLOR,
  VIEW_AID_NEST_COLOR,
  VIEW_AID_PANEL_COLOR,
  VIEW_AID_SHRINE_COLOR,
} from '../entities/styles';
import { isBossLike } from '../entities/enemyLooks';
import type { Size, View } from './camera';
import { fromMinimap, insideMinimap, minimapLayout, minimapViewRect, toMinimap, type MinimapLayout } from './minimap';

/** Over the map and its marks, under the menus and notices. */
const MINIMAP_DEPTH = 12;
const PANEL_COLOR = VIEW_AID_PANEL_COLOR;
const ROAD_COLOR = 0xc9a77a;
const SLOT_COLOR = 0x8c9a7e;
const TOWER_COLOR = 0xf4f1e8;
const ENEMY_COLOR = VIEW_AID_ENEMY_COLOR;
const BOSS_COLOR = VIEW_AID_BOSS_COLOR;
const VIEW_COLOR = 0xffe066;
/** Roads stay at least this thick on the minimap, however small it draws the world. */
const MIN_ROAD_WIDTH = 2;

/**
 * The whole world in small, fixed to the bottom left corner of the screen, on a
 * map larger than it: roads, slots and shrines drawn once, then towers, nests
 * still standing, heroes and enemies as marks and a frame round what is on screen, every frame. A tap on it
 * jumps the view there. Only maps that scroll have one.
 */
export class MinimapView {
  readonly layout: MinimapLayout;
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly nests: readonly Nest[];

  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
    private readonly screen: Size,
  ) {
    this.layout = minimapLayout(level, screen);
    const { left, top, width, height, scale } = this.layout;
    const board = scene.add.graphics().setScrollFactor(0).setDepth(MINIMAP_DEPTH);
    board.fillStyle(PANEL_COLOR, 0.72);
    board.fillRect(left - 2, top - 2, width + 4, height + 4);
    board.lineStyle(1, 0xf4f1e8, 0.5);
    board.strokeRect(left - 2, top - 2, width + 4, height + 4);
    board.lineStyle(Math.max(MIN_ROAD_WIDTH, PATH_WIDTH * scale), ROAD_COLOR, 0.9);
    for (const road of level.paths) {
      board.beginPath();
      road.points.forEach((point, index) => {
        const at = this.clampToPanel(toMinimap(point, this.layout));
        if (index === 0) board.moveTo(at.x, at.y);
        else board.lineTo(at.x, at.y);
      });
      board.strokePath();
    }
    board.fillStyle(SLOT_COLOR, 0.8);
    for (const slot of level.buildSlots) {
      const at = toMinimap(slot, this.layout);
      board.fillRect(at.x - 1, at.y - 1, 2, 2);
    }
    // A shrine is a cross, a nest (drawn while it stands) a triangle.
    board.fillStyle(VIEW_AID_SHRINE_COLOR, 1);
    for (const shrine of shrinesOf(level)) {
      const at = toMinimap(shrine, this.layout);
      board.fillRect(at.x - 1, at.y - 4, 2, 8);
      board.fillRect(at.x - 4, at.y - 1, 8, 2);
    }
    this.nests = nestsOf(level);
    this.dots = scene.add.graphics().setScrollFactor(0).setDepth(MINIMAP_DEPTH + 0.1);
  }

  /** Whether a screen point falls on the minimap. */
  contains(x: number, y: number): boolean {
    return insideMinimap({ x, y }, this.layout);
  }

  /** The world point a screen point on the minimap shows. */
  worldAt(x: number, y: number): Point {
    return fromMinimap({ x, y }, this.layout, this.level);
  }

  /** `positions` are where the enemies are drawn this frame, by id: reused, so nothing new is made. */
  sync(game: GameState, view: View, positions: ReadonlyMap<number, Point>): void {
    const g = this.dots;
    const { left, top, scale } = this.layout;
    g.clear();
    g.fillStyle(TOWER_COLOR, 1);
    for (const tower of game.towers) {
      const slot = this.level.buildSlots[tower.slot];
      g.fillRect(left + slot.x * scale - 2, top + slot.y * scale - 2, 4, 4);
    }
    g.fillStyle(VIEW_AID_NEST_COLOR, 1);
    this.nests.forEach((nest, index) => {
      if (!isNestStanding(game, index)) return;
      const x = left + nest.x * scale;
      const y = top + nest.y * scale;
      g.fillTriangle(x - 4, y + 3, x + 4, y + 3, x, y - 4);
    });
    for (const enemy of game.enemies) {
      const at = positions.get(enemy.id);
      if (!at) continue;
      const boss = isBossLike(enemy.type);
      g.fillStyle(boss ? BOSS_COLOR : ENEMY_COLOR, 1);
      const size = boss ? 4 : 2;
      g.fillRect(left + at.x * scale - size / 2, top + at.y * scale - size / 2, size, size);
    }
    for (const hero of game.heroes) {
      if (!isAlive(hero)) continue;
      g.fillStyle(HERO_STYLE[hero.type]?.color ?? 0xffffff, 1);
      g.fillCircle(left + hero.x * scale, top + hero.y * scale, 2.5);
    }
    const frame = minimapViewRect(view, this.screen, this.layout);
    g.lineStyle(1, VIEW_COLOR, 1);
    g.strokeRect(frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top);
  }

  /** Road ends lie outside the world: draw them on its border. */
  private clampToPanel(point: Point): Point {
    const { left, top, width, height } = this.layout;
    return {
      x: Math.min(left + width, Math.max(left, point.x)),
      y: Math.min(top + height, Math.max(top, point.y)),
    };
  }
}
