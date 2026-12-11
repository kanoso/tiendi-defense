import Phaser from 'phaser';
import { FX_SHEETS, fxFrame, fxFrameName, fxPosition, type FxName, type FxSpawn, type FxUse } from './heroFx';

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
 * Sprite effects playing on the map. Their frames and flight follow game ticks
 * (see `fxFrame` and `fxPosition`), so they freeze with a pause and run faster
 * at double speed.
 */
export class FxSprites {
  private playing: { spawn: FxSpawn; startTick: number; image: Phaser.GameObjects.Image }[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /**
   * False if one of the sheets is missing or did not load: the caller then
   * draws the effect itself. Also false for nothing to play.
   */
  canPlay(uses: readonly FxUse[]): boolean {
    return uses.length > 0 && uses.every((use) => this.scene.textures.exists(textureKey(use.name)));
  }

  /** Starts the effects, `startTick` being when what they show happened. */
  play(spawns: readonly FxSpawn[], startTick: number): void {
    for (const spawn of spawns) {
      const sheet = FX_SHEETS[spawn.name];
      const image = this.scene.add
        .image(spawn.x, spawn.y, textureKey(spawn.name), fxFrameName(spawn.name, 0))
        .setOrigin(spawn.originX / sheet.frameWidth, spawn.originY / sheet.frameHeight)
        .setRotation(spawn.angle)
        // A negative scale mirrors round the origin; `setFlipY` would mirror inside the frame instead.
        .setScale(1, spawn.mirror ? -1 : 1)
        .setDepth(FX_DEPTH)
        .setVisible(false);
      this.playing.push({ spawn, startTick, image });
    }
  }

  /** The effects playing or waiting to, by name. Read by the browser tests. */
  playingNames(): FxName[] {
    return this.playing.map(({ spawn }) => spawn.name);
  }

  /** Shows the right frame of each effect where it is now, and drops the ones that are over. */
  sync(tick: number): void {
    this.playing = this.playing.filter(({ spawn, startTick, image }) => {
      const age = tick - startTick - spawn.delayTicks;
      // Waiting for its delay. (A game reloaded to an earlier tick holds it back too.)
      if (age < 0) {
        image.setVisible(false);
        return true;
      }
      const frame = fxFrame(FX_SHEETS[spawn.name], spawn.ticks, age);
      if (frame === null) {
        image.destroy();
        return false;
      }
      const at = fxPosition(spawn, age);
      image.setFrame(fxFrameName(spawn.name, frame)).setPosition(at.x, at.y).setVisible(true);
      return true;
    });
  }
}
