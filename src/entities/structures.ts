import type Phaser from 'phaser';
import { isAlive, nestsOf, shrinesOf, type GameState, type Level, type Nest, type Shrine } from '../core/simulation';
import { DESERT_SCENERY, WITHERED_SCENERY } from './boardTheme';
import { nestLook, shrineLook, shrinePulse, type ShrineLook } from './structureLooks';
import { HEAL_COLOR } from './styles';

type Graphics = Phaser.GameObjects.Graphics;

/** With the scenery, over the ground and the roads and under every unit. */
const BUILDING_DEPTH = 0.5;
/** Its glow, over the building and still under the units. */
const GLOW_DEPTH = 0.6;

const NEST_DARK = 0x2c1a1c;
const NEST_EARTH = 0x6a4638;
const NEST_LIGHT = 0x916450;
const NEST_EYE = 0xffc23c;
const EGG = 0xe9e2a8;
const EGG_SHADE = 0xb0a35c;
const NEST_BAR = 0xff8a3c;

/**
 * A map's own buildings: its shrines, which pulse while a hero heals at them,
 * and its nests, with a bar once hurt and in ruins once destroyed. Redrawn from
 * the game each frame, so a shared game or a resumed save shows the right thing.
 */
export class Structures {
  private readonly shrines: Shrine[];
  private readonly nests: Nest[];
  /** One drawing per nest, made again only when it falls or stands up again. */
  private readonly nestViews: { graphics: Graphics; standing: boolean | null }[];
  private readonly glow: Graphics | null = null;

  constructor(
    scene: Phaser.Scene,
    level: Level,
    mapId: string,
  ) {
    this.shrines = shrinesOf(level);
    this.nests = nestsOf(level);
    for (const shrine of this.shrines) drawShrine(scene.add.graphics().setDepth(BUILDING_DEPTH), shrine, shrineLook(mapId));
    this.nestViews = this.nests.map(() => ({ graphics: scene.add.graphics().setDepth(BUILDING_DEPTH), standing: null }));
    if (level.structures) this.glow = scene.add.graphics().setDepth(GLOW_DEPTH);
  }

  sync(game: GameState): void {
    const g = this.glow;
    if (!g) return;
    g.clear();
    for (const shrine of this.shrines) {
      const visited = game.heroes.some(
        (hero) => isAlive(hero) && Math.hypot(hero.x - shrine.x, hero.y - shrine.y) <= shrine.radius,
      );
      // Its reach is always faintly marked; it glows with every beat while someone is in it.
      g.lineStyle(2, HEAL_COLOR, visited ? 0.55 : 0.25);
      g.strokeCircle(shrine.x, shrine.y, shrine.radius);
      if (!visited) continue;
      const beat = shrinePulse(game.tick, shrine.intervalTicks);
      g.fillStyle(HEAL_COLOR, 0.14 * (1 - beat));
      g.fillCircle(shrine.x, shrine.y, shrine.radius * (0.3 + 0.7 * beat));
    }
    this.nests.forEach((nest, index) => {
      const look = nestLook(game, nest, index);
      const view = this.nestViews[index];
      if (view.standing !== look.standing) {
        view.standing = look.standing;
        view.graphics.clear();
        if (look.standing) drawNest(view.graphics, nest);
        else drawRuinedNest(view.graphics, nest);
      }
      if (look.awake) {
        // Eyes in the dark of its mouth, blinking now and then.
        const open = (game.tick + index * 50) % 200 > 10 ? 1 : 0;
        g.fillStyle(NEST_EYE, open);
        g.fillCircle(nest.x - 5, nest.y - 5, 2.5);
        g.fillCircle(nest.x + 5, nest.y - 5, 2.5);
      }
      if (look.health !== null) {
        g.fillStyle(0x1b1b1b, 0.85);
        g.fillRect(nest.x - 27, nest.y - 47, 54, 7);
        g.fillStyle(NEST_BAR, 1);
        g.fillRect(nest.x - 26, nest.y - 46, 52 * look.health, 5);
      }
    });
  }

  /** The buildings as drawn, for the browser tests. Reads only. */
  describeForTests(game: GameState) {
    return {
      shrines: this.shrines.map(({ x, y, radius }) => ({ x, y, radius })),
      nests: this.nests.map((nest, index) => ({ x: nest.x, y: nest.y, ...nestLook(game, nest, index) })),
    };
  }
}

function drawShrine(g: Graphics, { x, y }: Shrine, look: ShrineLook): void {
  if (look === 'oasis') drawOasis(g, x, y);
  else drawStoneCircle(g, x, y);
}

/** A pool among reeds and the pillars of an old temple. */
function drawOasis(g: Graphics, x: number, y: number): void {
  const c = DESERT_SCENERY;
  g.fillStyle(c.stoneDark, 0.5);
  g.fillEllipse(x, y + 4, 104, 56);
  g.fillStyle(c.cactusLight, 1);
  g.fillEllipse(x, y + 2, 98, 52);
  g.fillStyle(c.water, 1);
  g.fillEllipse(x, y + 3, 78, 38);
  g.fillStyle(c.waterLight, 0.9);
  g.fillEllipse(x - 12, y - 3, 30, 7);
  g.fillEllipse(x + 14, y + 9, 20, 4);
  // Pillars round the back, one of them broken, and a lintel on the first two.
  for (const [dx, dy, height] of [[-34, -8, 38], [-14, -17, 38], [16, -17, 22], [36, -7, 32]] as const) {
    g.fillStyle(c.stoneDark, 1);
    g.fillRect(x + dx - 6, y + dy - height, 12, height);
    g.fillStyle(c.stoneLight, 1);
    g.fillRect(x + dx - 6, y + dy - height, 8, height);
    g.fillStyle(c.stone, 1);
    g.fillRect(x + dx - 8, y + dy - 4, 16, 5);
    g.fillRect(x + dx - 8, y + dy - height - 3, 16, 4);
  }
  g.lineStyle(3, c.reed, 1);
  for (const [dx, dy, lean] of [[-42, 14, -4], [-37, 17, 2], [-32, 19, 5], [38, 16, -3], [43, 13, 4]] as const) {
    g.lineBetween(x + dx, y + dy, x + dx + lean, y + dy - 17);
  }
}

/** Standing stones in a ring, with runes that glow. */
function drawStoneCircle(g: Graphics, x: number, y: number): void {
  const c = WITHERED_SCENERY;
  g.fillStyle(c.shadow, 0.8);
  g.fillEllipse(x, y + 4, 106, 60);
  g.fillStyle(c.stoneDark, 1);
  g.fillEllipse(x, y + 2, 60, 30);
  g.fillStyle(c.glow, 0.22);
  g.fillEllipse(x, y + 2, 50, 24);
  g.lineStyle(2, c.capLight, 0.7);
  g.strokeEllipse(x, y + 2, 36, 17);
  // Back ones first, so the front ones cover them.
  for (const [dx, dy, height] of [[0, -20, 32], [-30, -12, 34], [30, -12, 28], [-42, 8, 30], [42, 8, 34], [-22, 24, 26], [22, 24, 24]] as const) {
    g.fillStyle(c.stoneDark, 1);
    g.fillRoundedRect(x + dx - 8, y + dy - height, 16, height + 2, 4);
    g.fillStyle(c.stone, 1);
    g.fillRoundedRect(x + dx - 8, y + dy - height, 12, height, 4);
    g.fillStyle(c.stoneLight, 1);
    g.fillRect(x + dx - 6, y + dy - height + 3, 3, height - 7);
    g.fillStyle(c.capLight, 0.9);
    g.fillRect(x + dx - 1, y + dy - height + 8, 2, 8);
  }
}

/** A heap of earth and bone with a dark mouth, and eggs round it. */
function drawNest(g: Graphics, { x, y }: Nest): void {
  g.fillStyle(NEST_DARK, 0.45);
  g.fillEllipse(x, y + 16, 92, 30);
  g.fillStyle(NEST_DARK, 1);
  g.fillEllipse(x, y + 2, 76, 50);
  g.fillStyle(NEST_EARTH, 1);
  g.fillEllipse(x, y, 72, 46);
  g.fillStyle(NEST_LIGHT, 1);
  g.fillEllipse(x - 8, y - 12, 44, 16);
  // Spikes of bone out of the top.
  g.fillStyle(EGG, 1);
  for (const [dx, lean] of [[-24, -8], [-9, -3], [9, 4], [24, 9]] as const) {
    g.fillTriangle(x + dx - 4, y - 14, x + dx + 4, y - 14, x + dx + lean, y - 34);
  }
  g.fillStyle(NEST_DARK, 1);
  g.fillEllipse(x, y - 1, 34, 24);
  for (const [dx, dy] of [[-32, 17], [-21, 21], [30, 18]] as const) {
    g.fillStyle(EGG_SHADE, 1);
    g.fillEllipse(x + dx + 1, y + dy + 1, 13, 16);
    g.fillStyle(EGG, 1);
    g.fillEllipse(x + dx, y + dy, 11, 14);
  }
}

/** What is left of it: flattened earth and broken shells. */
function drawRuinedNest(g: Graphics, { x, y }: Nest): void {
  g.fillStyle(NEST_DARK, 0.4);
  g.fillEllipse(x, y + 12, 84, 26);
  g.fillStyle(NEST_EARTH, 0.8);
  g.fillEllipse(x, y + 10, 66, 18);
  g.fillStyle(NEST_DARK, 0.8);
  g.fillEllipse(x + 3, y + 9, 34, 9);
  g.fillStyle(EGG_SHADE, 1);
  for (const [dx, dy] of [[-26, 12], [-10, 18], [16, 16], [29, 9]] as const) {
    g.fillTriangle(x + dx - 5, y + dy, x + dx + 5, y + dy, x + dx + 2, y + dy - 8);
  }
}
