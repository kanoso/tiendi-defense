import Phaser from 'phaser';
import { fxTextureKey } from './fxSprites';
import { gateFlare, gateFrame, type EntryPoint } from './gates';
import { FX_SHEETS, fxFrameName } from './heroFx';
import { FOOT_DROP } from './units';

/** Over the road and the towers' spots, under the towers, the bodies and the units. */
const GATE_DEPTH = 1.9;

// Until the sheet arrives, each gate is a dark rift drawn by hand, the size of the portal's.
const FALLBACK = { radiusX: 13, radiusY: 22, fill: 0x150c26, rim: 0x9d5cec };

const SHEET = 'horde-portal';

interface Gate {
  entry: EntryPoint;
  image: Phaser.GameObjects.Image | null;
  /** The same frame drawn again, added on top, while it flares. */
  flare: Phaser.GameObjects.Image | null;
  /** The tick an enemy last came through it, or null. */
  spawnTick: number | null;
}

/**
 * A portal at every gate the Horde comes through, turning all game long and
 * flaring as each enemy comes out. It follows game ticks: still in a pause,
 * faster at double speed.
 */
export class HordeGates {
  private readonly gates: Gate[];
  private readonly fallback: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    entries: readonly EntryPoint[],
  ) {
    this.gates = entries.map((entry) => ({ entry, image: null, flare: null, spawnTick: null }));
    this.fallback = scene.add.graphics().setDepth(GATE_DEPTH);
  }

  /** An enemy came out of the gate of road `path` on `tick`. */
  spawned(path: number, tick: number): void {
    const gate = this.gates[path];
    if (gate) gate.spawnTick = tick;
  }

  sync(tick: number): void {
    const ready = this.scene.textures.exists(fxTextureKey(SHEET));
    this.fallback.clear();
    this.gates.forEach((gate, index) => {
      const floorY = gate.entry.y + FOOT_DROP;
      if (!ready) {
        this.drawFallback(gate.entry.x, floorY);
        return;
      }
      gate.image ??= this.makeImage(gate.entry.x, floorY);
      gate.flare ??= this.makeImage(gate.entry.x, floorY).setBlendMode(Phaser.BlendModes.ADD);
      const frame = fxFrameName(SHEET, gateFrame(tick, index));
      gate.image.setFrame(frame);
      const flare = gateFlare(gate.spawnTick === null ? null : tick - gate.spawnTick);
      gate.flare.setVisible(flare > 0);
      if (flare > 0) gate.flare.setFrame(frame).setAlpha(flare);
    });
  }

  /** Where the gates stand and whether their sheet is drawn, for the browser tests. */
  describeForTests(): { x: number; y: number; sprite: boolean }[] {
    return this.gates.map(({ entry, image }) => ({ x: entry.x, y: entry.y, sprite: image !== null }));
  }

  private makeImage(x: number, floorY: number): Phaser.GameObjects.Image {
    const sheet = FX_SHEETS[SHEET];
    return this.scene.add
      .image(x, floorY, fxTextureKey(SHEET), fxFrameName(SHEET, 0))
      .setOrigin(sheet.pivotX / sheet.frameWidth, sheet.pivotY / sheet.frameHeight)
      .setDepth(GATE_DEPTH);
  }

  private drawFallback(x: number, floorY: number): void {
    const { radiusX, radiusY, fill, rim } = FALLBACK;
    const centerY = floorY - radiusY - 2;
    this.fallback.fillStyle(fill, 0.9).fillEllipse(x, centerY, radiusX * 2, radiusY * 2);
    this.fallback.lineStyle(2, rim, 0.9).strokeEllipse(x, centerY, radiusX * 2, radiusY * 2);
  }
}
