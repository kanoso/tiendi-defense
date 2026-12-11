import Phaser from 'phaser';
import { FX_SHEETS, fxFrame, fxFrameName, type FxName } from './heroFx';

/** Above the units and their labels, under the overlay's health bars and aiming. */
const FX_DEPTH = 3.5;

const FX_NAMES = Object.keys(FX_SHEETS) as FxName[];

function textureKey(name: FxName): string {
  return `fx-${name}`;
}

/** Call from the scene's `preload`. */
export function loadFxSheets(scene: Phaser.Scene): void {
  for (const name of FX_NAMES) {
    scene.load.atlas(textureKey(name), `assets/fx/${name}.png`, `assets/fx/${name}.json`);
  }
}

/** Pixel art, like the sprites: never smoothed. */
export function keepFxCrisp(scene: Phaser.Scene): void {
  for (const name of FX_NAMES) {
    if (scene.textures.exists(textureKey(name))) {
      scene.textures.get(textureKey(name)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}

/**
 * Sprite effects playing on the map. Their frames follow game ticks (see
 * `fxFrame`), so they freeze with a pause and run faster at double speed.
 */
export class FxSprites {
  private playing: { name: FxName; startTick: number; image: Phaser.GameObjects.Image }[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** False if the sheet did not load: the caller then draws the effect itself. */
  canPlay(name: FxName): boolean {
    return this.scene.textures.exists(textureKey(name));
  }

  /** Starts an effect whose pivot (where it lands) sits on (`x`, `y`). */
  play(name: FxName, x: number, y: number, startTick: number): void {
    const sheet = FX_SHEETS[name];
    const image = this.scene.add
      .image(x, y, textureKey(name), fxFrameName(name, 0))
      .setOrigin(sheet.pivotX / sheet.frameWidth, sheet.pivotY / sheet.frameHeight)
      .setScale(sheet.scale)
      .setDepth(FX_DEPTH)
      .setVisible(false);
    this.playing.push({ name, startTick, image });
  }

  /** The effects playing now, by name. Read by the browser tests. */
  playingNames(): FxName[] {
    return this.playing.map(({ name }) => name);
  }

  /** Shows the right frame of each effect, and drops the ones that are over. */
  sync(tick: number): void {
    this.playing = this.playing.filter(({ name, startTick, image }) => {
      const frame = fxFrame(FX_SHEETS[name], tick - startTick);
      if (frame === null) {
        image.destroy();
        return false;
      }
      image.setFrame(fxFrameName(name, frame)).setVisible(true);
      return true;
    });
  }
}
