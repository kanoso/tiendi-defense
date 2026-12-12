import type Phaser from 'phaser';
import { fxTextureKey } from './fxSprites';
import { FX_SHEETS, fxFrameName } from './heroFx';
import { MAX_STATUS_OVERLAYS, STATUS_FX, type EnemyStatus } from './statusFx';

/** Just over the enemy it is on: in front of its own body, among the other units by where it stands. */
const OVER_UNIT = 0.0003;

interface Overlay {
  image: Phaser.GameObjects.Image;
  status: EnemyStatus | null;
  enemyId: number;
}

/**
 * The status overlays on the enemies, drawn each frame between `begin` and
 * `end`. The images are pooled: one per enemy showing a status, never more than
 * `MAX_STATUS_OVERLAYS`, reused from frame to frame and hidden when unused.
 * They never take input. Until a sheet has loaded its status shows only by the
 * ring the overlay draws round the enemy.
 */
export class StatusOverlays {
  private readonly pool: Overlay[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  canShow(status: EnemyStatus): boolean {
    return this.scene.textures.exists(fxTextureKey(STATUS_FX[status].name));
  }

  begin(): void {
    this.used = 0;
  }

  /** Shows `status` on enemy `enemyId` with its point at (`x`, `y`), over the enemy drawn at `unitDepth`. */
  show(status: EnemyStatus, enemyId: number, x: number, y: number, unitDepth: number, frame: number): void {
    if (this.used >= MAX_STATUS_OVERLAYS || !this.canShow(status)) return;
    const name = STATUS_FX[status].name;
    let overlay = this.pool[this.used];
    if (!overlay) {
      overlay = { image: this.scene.add.image(0, 0, fxTextureKey(name), fxFrameName(name, 0)), status: null, enemyId };
      this.pool.push(overlay);
    }
    this.used++;
    overlay.enemyId = enemyId;
    const { image } = overlay;
    if (overlay.status !== status) {
      const sheet = FX_SHEETS[name];
      overlay.status = status;
      image.setTexture(fxTextureKey(name)).setOrigin(sheet.pivotX / sheet.frameWidth, sheet.pivotY / sheet.frameHeight);
    }
    const depth = unitDepth + OVER_UNIT;
    // A new depth, even an equal one, makes Phaser sort the scene: only when it moves.
    if (image.depth !== depth) image.setDepth(depth);
    image.setFrame(fxFrameName(name, frame)).setPosition(Math.round(x), Math.round(y)).setVisible(true);
  }

  /** Hides the overlays not shown since `begin`. */
  end(): void {
    for (let index = this.used; index < this.pool.length; index++) this.pool[index].image.setVisible(false);
  }

  /** The overlays on screen, for the browser tests. */
  describeForTests(): { enemyId: number; status: EnemyStatus; x: number; y: number; visible: boolean; interactive: boolean }[] {
    return this.pool
      .filter((overlay) => overlay.image.visible && overlay.status !== null)
      .map(({ image, status, enemyId }) => ({
        enemyId,
        status: status as EnemyStatus,
        x: image.x,
        y: image.y,
        visible: image.visible,
        interactive: Boolean(image.input),
      }));
  }
}
