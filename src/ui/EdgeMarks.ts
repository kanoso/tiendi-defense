import type Phaser from 'phaser';
import type { Point } from '../core/path';
import type { Enemy } from '../core/simulation';
import type { Size, View } from './camera';
import { edgeArrow, type EdgeArrow } from './edgeIndicators';
import { isBossLike } from '../entities/enemyLooks';
import { VIEW_AID_BOSS_COLOR, VIEW_AID_ENEMY_COLOR, VIEW_AID_PANEL_COLOR } from '../entities/styles';

/** Over the map and the minimap, under the menus and notices. */
const EDGE_DEPTH = 12.5;

/** What an arrow points at, which sets its colour and size. */
export type EdgeMarkKind = 'gate' | 'enemy' | 'boss' | 'help' | 'going';

const STYLE: Record<EdgeMarkKind, { color: number; size: number }> = {
  gate: { color: 0xffa040, size: 11 },
  enemy: { color: VIEW_AID_ENEMY_COLOR, size: 10 },
  boss: { color: VIEW_AID_BOSS_COLOR, size: 15 },
  help: { color: 0xff6b5b, size: 13 },
  going: { color: 0x7dff9b, size: 13 },
};

/** At most this many arrows at once: a crowd off screen is one arrow per road, not one per enemy. */
const MAX_MARKS = 24;

/** One arrow drawn this frame, for the browser tests. */
export interface DrawnEdgeMark extends EdgeArrow {
  kind: EdgeMarkKind;
}

/**
 * Arrows at the edge of the screen pointing at what is off it, on a map larger
 * than the screen: the gates a wave is about to use, the enemy furthest along
 * each road, every boss and the players' signals. Fixed to the screen. The
 * arrows are kept and refilled each frame, so drawing them makes nothing new.
 */
export class EdgeMarks {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly marks: DrawnEdgeMark[] = Array.from({ length: MAX_MARKS }, () => ({
    x: 0,
    y: 0,
    angle: 0,
    kind: 'enemy' as EdgeMarkKind,
  }));
  private count = 0;
  /** The off-screen enemy furthest along each road this frame, by road. */
  private leaders: (Enemy | null)[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly screen: Size,
  ) {
    this.graphics = scene.add.graphics().setScrollFactor(0).setDepth(EDGE_DEPTH);
  }

  /** Starts a frame: forgets last frame's arrows. */
  begin(view: View): void {
    this.count = 0;
    this.view = view;
    this.leaders.fill(null);
  }

  /** Adds an arrow at `target`, a world point, when it is off screen. */
  add(target: Point, kind: EdgeMarkKind): void {
    if (this.count >= MAX_MARKS) return;
    const mark = this.marks[this.count];
    if (!edgeArrow(target, this.view, this.screen, mark)) return;
    mark.kind = kind;
    this.count++;
  }

  /**
   * Enemies drawn at `positions` (world points, by id). Each boss off screen
   * gets its own arrow; the others, one per road for whichever is furthest along.
   */
  addEnemies(enemies: readonly Enemy[], positions: ReadonlyMap<number, Point>, roads: number): void {
    if (this.leaders.length !== roads) this.leaders = new Array<Enemy | null>(roads).fill(null);
    const { x, y } = this.view;
    for (const enemy of enemies) {
      const at = positions.get(enemy.id);
      if (!at) continue;
      const sx = at.x - x;
      const sy = at.y - y;
      if (sx >= 0 && sx <= this.screen.width && sy >= 0 && sy <= this.screen.height) continue;
      if (isBossLike(enemy.type)) {
        this.add(at, 'boss');
        continue;
      }
      const leader = this.leaders[enemy.path];
      if (!leader || enemy.distance > leader.distance) this.leaders[enemy.path] = enemy;
    }
    for (const leader of this.leaders) {
      const at = leader && positions.get(leader.id);
      if (at) this.add(at, 'enemy');
    }
  }

  /** Draws the arrows added since `begin`. */
  end(): void {
    const g = this.graphics;
    g.clear();
    for (let index = 0; index < this.count; index++) {
      const { x, y, angle, kind } = this.marks[index];
      const { color, size } = STYLE[kind];
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      // A triangle pointing along `angle`, its tip at the arrow's spot.
      const backX = x - cos * size * 1.6;
      const backY = y - sin * size * 1.6;
      g.fillStyle(VIEW_AID_PANEL_COLOR, 0.75);
      g.fillCircle(backX + cos * size * 0.5, backY + sin * size * 0.5, size * 1.05);
      g.fillStyle(color, 1);
      g.fillTriangle(
        x,
        y,
        backX - sin * size * 0.8,
        backY + cos * size * 0.8,
        backX + sin * size * 0.8,
        backY - cos * size * 0.8,
      );
    }
  }

  /** The arrows drawn on the last frame, for the browser tests. Reads only. */
  describeForTests(): DrawnEdgeMark[] {
    return this.marks.slice(0, this.count).map((mark) => ({ ...mark }));
  }

  private view: View = { x: 0, y: 0 };
}
