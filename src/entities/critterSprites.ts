import type Phaser from 'phaser';
import { activeCritters, CRITTER_LOOK, MAX_CRITTERS, type CritterView } from './critters';
import { fxTextureKey } from './fxSprites';
import { FX_SHEETS, fxFrameName } from './heroFx';

/**
 * Over the bodies and the dust of bursting zombies, under every living unit and
 * tower: a creature never hides an enemy, it flies under it.
 */
const CRITTER_DEPTH = 2.095;
/** A little see-through, so the road reads through it. */
const CRITTER_ALPHA = 0.85;

/**
 * The creatures crossing the map (see `critters.ts`). A few pooled images,
 * never interactive, so taps and clicks go through them. With reduced motion,
 * or until their sheets have loaded, there are none.
 */
export class CritterSprites {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private shown: CritterView[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapId: string,
    private readonly width: number,
    private readonly height: number,
  ) {}

  sync(tick: number, reduced: boolean): void {
    const views = reduced ? [] : activeCritters(this.mapId, tick, this.width, this.height);
    this.shown = views.filter((view) => this.scene.textures.exists(fxTextureKey(CRITTER_LOOK[view.kind].name)));
    this.shown.slice(0, MAX_CRITTERS).forEach((view, index) => {
      const name = CRITTER_LOOK[view.kind].name;
      const key = fxTextureKey(name);
      const image = (this.images[index] ??= this.scene.add.image(0, 0, key, fxFrameName(name, 0)).setDepth(CRITTER_DEPTH).setAlpha(CRITTER_ALPHA));
      if (image.texture.key !== key) image.setTexture(key);
      const sheet = FX_SHEETS[name];
      image
        .setOrigin(sheet.pivotX / sheet.frameWidth, sheet.pivotY / sheet.frameHeight)
        .setFrame(fxFrameName(name, view.frame))
        .setPosition(view.x, view.y)
        .setFlipX(view.flipX)
        .setVisible(true);
    });
    for (let index = this.shown.length; index < this.images.length; index++) this.images[index].setVisible(false);
  }

  /** The creatures on screen, for the browser tests. */
  describeForTests(): { kind: string; x: number; y: number; depth: number; interactive: boolean }[] {
    return this.shown.map((view, index) => ({
      kind: view.kind,
      x: view.x,
      y: view.y,
      depth: this.images[index]?.depth ?? 0,
      interactive: Boolean(this.images[index]?.input),
    }));
  }
}
