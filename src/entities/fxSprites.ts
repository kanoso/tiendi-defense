import Phaser from 'phaser';
import { FxLoadTracker } from './fxLoading';
import { FX_SHEETS, fxAlpha, fxCrop, fxFrame, fxFrameName, fxPosition, type FxName, type FxSpawn, type FxUse } from './heroFx';

/** Above the units and their labels, under the overlay's health bars and aiming. */
const FX_DEPTH = 3.5;

const FX_NAMES = Object.keys(FX_SHEETS) as FxName[];

/** The texture an effect sheet is loaded as. */
export function fxTextureKey(name: FxName): string {
  return `fx-${name}`;
}

const textureKey = fxTextureKey;

/** Shared by every scene: the menu starts the load, a game opened early waits for it. */
const loading = new FxLoadTracker();

/**
 * Call from the scene's `create`, before anything else loads in the background:
 * the menu calls it so the sheets are there when a game starts, and the game
 * calls it again for any the menu did not get. Nothing waits for the sheets;
 * until one arrives its effects are drawn by hand (see `FxSprites.canPlay`).
 * `onArrive` is called as each one comes in, whichever scene loaded it.
 */
export function loadFxInBackground(scene: Phaser.Scene, onArrive: () => void = () => {}): void {
  const keys = new Set(FX_NAMES.map(textureKey));
  const arrived = (key: string): void => {
    if (!keys.has(key)) return;
    loading.arrived(key);
    // Pixel art, like the sprites: never smoothed.
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    onArrive();
  };
  // The texture manager is the whole game's: stop listening when this scene ends.
  scene.textures.on(Phaser.Textures.Events.ADD, arrived);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.off(Phaser.Textures.Events.ADD, arrived));

  // Already loaded after a restart or a second visit, or still on its way from the menu.
  const claimed = loading.claim([...keys], (key) => scene.textures.exists(key));
  if (claimed.length === 0) return;
  for (const key of claimed) {
    const name = key.slice('fx-'.length);
    scene.load.atlas(key, `assets/fx/${name}.png`, `assets/fx/${name}.json`);
  }
  const files = scene.load.list.getArray().filter((file) => claimed.includes(file.key));
  scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => loading.dropped([file.key]));
  // Leaving the scene drops the files not started yet (those started still arrive):
  // the next scene that wants them queues them again.
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    loading.dropped(files.filter((file) => file.state === Phaser.Loader.FILE_PENDING).map((file) => file.key)),
  );
  scene.load.start();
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
      // A beam is cut to reach back only as far as the shooter: no stretching, the pixels stay 1x.
      const crop = fxCrop(spawn);
      if (crop) image.setCrop(crop.x, crop.y, crop.width, crop.height);
      this.playing.push({ spawn, startTick, image });
    }
  }

  /** Whether every sheet has arrived. Read by the browser tests. */
  allLoaded(): boolean {
    return FX_NAMES.every((name) => this.scene.textures.exists(textureKey(name)));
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
      image
        .setFrame(fxFrameName(spawn.name, frame))
        .setPosition(at.x, at.y)
        .setAlpha(fxAlpha(spawn, age))
        .setVisible(true);
      return true;
    });
  }
}
