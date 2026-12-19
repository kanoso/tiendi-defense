import type Phaser from 'phaser';
import {
  BURST_TICKS,
  burstAge,
  celebrationEndMs,
  FIREWORK_TICKS,
  fireworkBursts,
  fireworksEndMs,
  popScale,
  sparkOffsets,
  starPopTimes,
  victoryStars,
} from '../ui/victory';
import { fxTextureKey } from './fxSprites';
import { FX_SHEETS, fxFrame, fxFrameName } from './heroFx';

/** Behind the big title (20), so the bursts never cover its letters. */
const BURST_DEPTH = 19.5;
/** Over the big title, under the buttons (21). */
const STAR_DEPTH = 20.5;
const EARNED_COLOR = '#ffe066';
const SPARK_COLOR = 0xffe066;
const SPARKS = 8;
const SPARK_SIZE = 4;
const SPARK_OUTLINE = 0x1b1f17;
const BURST = 'upgrade-burst';
const FIREWORK = 'firework';
/** The sparks drawn for a firework until its sheet has loaded. */
const FIREWORK_SPARK_COLOR = 0xff86e6;

interface Burst {
  /** The golden burst under a star, or a firework beside the title. */
  sheet: typeof BURST | typeof FIREWORK;
  x: number;
  /** Where the burst stands: the bottom of what it rises from; for a firework, where it bursts. */
  y: number;
  startMs: number;
  image: Phaser.GameObjects.Image | null;
}

/**
 * The stars of a won game popping into the end title one by one, each with a
 * golden burst (the tower upgrade sheet, at 1x; hand-drawn sparks until it has
 * loaded), and a few fireworks going off to each side of the title. Only drawn:
 * nothing in it takes input, so the buttons under the title work from the first
 * moment. With reduced motion the stars are simply there, and nothing bursts.
 */
export class VictoryCelebration {
  private startMs = 0;
  private stars: { text: Phaser.GameObjects.Text; popAtMs: number | null }[] = [];
  private bursts: Burst[] = [];
  private sparks: Phaser.GameObjects.Graphics | null = null;
  private popped = 0;
  private endMs = 0;
  private running = false;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Called as each earned star pops, first to last. */
    private readonly onStar: (index: number) => void,
  ) {}

  /**
   * Takes over the stars of `title` (already showing the victory text), drawing
   * them itself from now on. `nowMs` is the scene's clock.
   */
  start(title: Phaser.GameObjects.Text, reduced: boolean, nowMs: number): void {
    const parts = victoryStars(title.text);
    if (!parts) return;
    const style = title.style;
    const stroke = style.strokeThickness;
    // Measured with the title's own font, so each star lands on the one it replaces.
    style.syncFont(title.canvas, title.context);
    const measure = (text: string): number => title.context.measureText(text).width;
    const padLeft = title.padding.left ?? 0;
    const textLeft = title.x - title.displayWidth * title.originX + padLeft + stroke / 2;

    // The title keeps its whole text (the tests and the layout read it) but
    // shows only the word: the stars are drawn on top, where it would draw them.
    title.setCrop(0, 0, padLeft + stroke + Math.ceil(measure(parts.word)), title.height);

    const earned = parts.stars.filter((star) => star === '★').length;
    const popTimes = reduced ? [] : starPopTimes(earned);
    let prefix = `${parts.word} `;
    let earnedIndex = 0;
    for (const star of parts.stars) {
      const x = textLeft + measure(prefix) + measure(star) / 2;
      prefix += star;
      const isEarned = star === '★';
      const text = this.scene.add
        .text(Math.round(x), title.y, star, {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontStyle: style.fontStyle,
          color: isEarned ? EARNED_COLOR : style.color,
          stroke: style.stroke,
          strokeThickness: stroke,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(STAR_DEPTH);
      const popAtMs = isEarned && !reduced ? nowMs + popTimes[earnedIndex] : null;
      if (isEarned) earnedIndex++;
      if (popAtMs !== null) text.setScale(0);
      this.stars.push({ text, popAtMs });
    }

    this.startMs = nowMs;
    this.popped = 0;
    if (reduced) return;
    this.running = true;
    this.endMs = nowMs + Math.max(celebrationEndMs(earned), fireworksEndMs());
    this.sparks = this.scene.add.graphics().setScrollFactor(0).setDepth(BURST_DEPTH);
    // A burst at each end of the title as it appears.
    const foot = title.y + title.height / 2 - stroke;
    this.addBurst(textLeft - 8, foot, nowMs);
    const right = this.stars[this.stars.length - 1]?.text;
    this.addBurst(right ? right.x + right.width / 2 + 8 : textLeft + measure(parts.word) + 8, foot, nowMs);
    // And one under each earned star as it pops.
    for (const star of this.stars) {
      if (star.popAtMs !== null) this.addBurst(star.text.x, foot, star.popAtMs);
    }
    // Fireworks to each side, clear of the title and the buttons under it.
    for (const firework of fireworkBursts(title.x, title.y)) {
      this.addBurst(firework.x, firework.y, nowMs + firework.atMs, FIREWORK);
    }
  }

  /** Moves everything on to `nowMs`. */
  update(nowMs: number): void {
    if (!this.running) return;
    const earned = this.stars.filter((star) => star.popAtMs !== null);
    for (const [index, star] of earned.entries()) {
      const since = nowMs - (star.popAtMs as number);
      star.text.setScale(popScale(since));
      if (since >= 0 && index >= this.popped) {
        this.popped = index + 1;
        this.onStar(index);
      }
    }
    this.drawBursts(nowMs);
    if (nowMs >= this.endMs) this.stop();
  }

  /** Whether stars or bursts are still moving. Read by the browser tests. */
  get active(): boolean {
    return this.running;
  }

  /** How long ago it started, for the browser tests. */
  ageMs(nowMs: number): number {
    return nowMs - this.startMs;
  }

  /** Settles every star at its size and clears the bursts, leaving the result on screen. */
  stop(): void {
    this.running = false;
    for (const star of this.stars) star.text.setScale(1);
    for (const burst of this.bursts) burst.image?.destroy();
    this.bursts = [];
    this.sparks?.destroy();
    this.sparks = null;
  }

  private addBurst(x: number, y: number, startMs: number, sheet: Burst['sheet'] = BURST): void {
    this.bursts.push({ sheet, x: Math.round(x), y: Math.round(y), startMs, image: null });
  }

  /** The fireworks as drawn, for the browser tests. */
  describeFireworksForTests(): { x: number; y: number; visible: boolean }[] {
    return this.bursts
      .filter((burst) => burst.sheet === FIREWORK)
      .map((burst) => ({ x: burst.x, y: burst.y, visible: burst.image?.visible ?? false }));
  }

  private drawBursts(nowMs: number): void {
    this.sparks?.clear();
    for (const burst of this.bursts) {
      const firework = burst.sheet === FIREWORK;
      const sheet = FX_SHEETS[burst.sheet];
      const key = fxTextureKey(burst.sheet);
      const ticks = firework ? FIREWORK_TICKS : BURST_TICKS;
      const age = burstAge(nowMs, burst.startMs);
      const frame = fxFrame(sheet, ticks, age);
      if (frame === null) {
        burst.image?.setVisible(false);
        continue;
      }
      if (this.scene.textures.exists(key)) {
        burst.image ??= this.scene.add
          .image(burst.x, burst.y, key, fxFrameName(burst.sheet, 0))
          .setOrigin(sheet.pivotX / sheet.frameWidth, sheet.pivotY / sheet.frameHeight)
          .setScrollFactor(0)
          .setDepth(BURST_DEPTH);
        burst.image.setFrame(fxFrameName(burst.sheet, frame)).setVisible(true);
      } else if (this.sparks) {
        // The sparks' age runs over the burst's own ticks, so a firework's last as long as it would.
        const sparkAge = Math.floor((age * BURST_TICKS) / ticks);
        // The middle of the sparks sits where the sheet's light would rise to; a firework's where it bursts.
        const middleY = firework ? burst.y : burst.y - 24;
        const alpha = 1 - sparkAge / BURST_TICKS;
        const color = firework ? FIREWORK_SPARK_COLOR : SPARK_COLOR;
        for (const spark of sparkOffsets(sparkAge, SPARKS)) {
          const x = burst.x + spark.x - SPARK_SIZE / 2;
          const y = middleY + spark.y - SPARK_SIZE / 2;
          // Outlined like the sprites, so a spark reads on the grass.
          this.sparks.fillStyle(SPARK_OUTLINE, alpha).fillRect(x - 1, y - 1, SPARK_SIZE + 2, SPARK_SIZE + 2);
          this.sparks.fillStyle(color, alpha).fillRect(x, y, SPARK_SIZE, SPARK_SIZE);
        }
      }
    }
  }
}
