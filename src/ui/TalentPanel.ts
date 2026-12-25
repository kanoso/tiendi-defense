import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { TALENTS } from '../data/talents';
import { FONT, HERO_STYLE, SELECTION_COLOR } from '../entities/styles';
import { chooseTalent, heroTalent, TALENT_COST, unlockTalents, type Progress } from '../progress/progress';
import { sameProgress } from '../progress/merge';
import { talentStatus, type TalentState } from './talentStatus';

/** Over everything else on the menu, the buttons that arrive late included. */
const DEPTH = 50;
const PANEL_COLOR = 0x22281d;
const CARD_COLOR = 0x2d3526;
const HOVER_COLOR = 0x39442f;
const DIM_BORDER = 0x596150;

const BOX = { width: 660, height: 372 };
const TOP = (GAME_HEIGHT - BOX.height) / 2;
const TITLE_Y = TOP + 34;
const HINT_Y = TOP + 68;
const OPTION = { width: 300, height: 138, gap: 20, y: TOP + 166 };
const ACTION_Y = TOP + 266;
const NOTE_Y = TOP + 302;
const CLOSE_Y = TOP + 340;
/** Tall enough for a finger on a phone, where the stage is drawn at about 0.72. */
const BUTTON_HEIGHT = 44;
const ARROW_WIDTH = 60;

/** Ranks are not used there either: everybody has to play the very same game. */
const COOP_NOTE = 'En cooperativo no se usan, igual que los rangos.';

type Box = Phaser.GameObjects.Rectangle;
type Label = Phaser.GameObjects.Text;

interface Handlers {
  load(): Progress;
  save(progress: Progress): void;
  /** The progress is not the one shown any more: another tab saved its own. Has to draw the menu again, and this with it. */
  onStale(): void;
  onClose(): void;
}

/** The two talents of a hero, over the menu: what each does, what unlocking them takes and which one is chosen. */
export class TalentPanel {
  // What is on screen, for the browser tests.
  state: TalentState = 'rank';
  title!: Label;
  hint!: Label;
  note!: Label;
  box!: Box;
  options: { id: string; chosen: boolean; frame: Box; name: Label; blurb: Label; action: Label }[] = [];
  /** Null once they are unlocked, or while they cannot be. */
  unlockButton: Box | null = null;
  closeButton!: Box;
  arrows!: { prev: Box; next: Box };

  private parts: Phaser.GameObjects.GameObject[] = [];
  /** What is on screen was drawn from this. */
  private shown!: Progress;

  constructor(
    private scene: Phaser.Scene,
    public heroType: string,
    private handlers: Handlers,
  ) {
    this.draw();
  }

  /** A key pressed while it is open. */
  press(key: string): void {
    const picked = { '1': 0, '2': 1 }[key];
    if (picked !== undefined) this.choose(TALENTS[this.heroType][picked].id);
    else if (key === 'Enter') this.unlock();
    else if (key === 'ArrowLeft') this.turn(-1);
    else if (key === 'ArrowRight') this.turn(1);
    else if (key === 'Escape' || key.toLowerCase() === 't') this.close();
  }

  private unlock(): void {
    this.apply((progress) => unlockTalents(progress, this.heroType, Date.now()));
  }

  private choose(id: string): void {
    this.apply((progress) => chooseTalent(progress, this.heroType, id, Date.now()));
  }

  private apply(change: (progress: Progress) => Progress): void {
    // From what is saved now, which another tab may have changed since this was drawn.
    const before = this.handlers.load();
    const after = change(before);
    if (after !== before) this.handlers.save(after);
    if (!sameProgress(before, this.shown)) this.handlers.onStale();
    else if (after !== before) this.draw();
  }

  /** The same for the hero before or after this one, around in a ring. */
  private turn(step: number): void {
    const heroes = Object.keys(HERO_STYLE);
    this.heroType = heroes[(heroes.indexOf(this.heroType) + step + heroes.length) % heroes.length];
    this.draw();
  }

  private close(): void {
    this.clear();
    this.handlers.onClose();
  }

  private clear(): void {
    for (const part of this.parts) part.destroy();
    this.parts = [];
    this.options = [];
    this.unlockButton = null;
  }

  private draw(): void {
    this.clear();
    const progress = (this.shown = this.handlers.load());
    const { state, hint } = talentStatus(progress, this.heroType);
    const chosen = heroTalent(progress, this.heroType)?.chosen ?? null;
    const unlocked = state === 'choose' || state === 'chosen';
    const middle = GAME_WIDTH / 2;
    this.state = state;

    // Takes every press meant for the menu behind it; one outside the box closes it.
    const shade = this.rectangle(middle, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0b0e09, 0.72);
    shade.setInteractive().on('pointerdown', () => this.close());
    this.box = this.rectangle(middle, GAME_HEIGHT / 2, BOX.width, BOX.height, PANEL_COLOR, 1).setStrokeStyle(3, SELECTION_COLOR).setInteractive();

    this.title = this.label(middle, TITLE_Y, `Talentos · ${HERO_STYLE[this.heroType].name}`, 20, '#ffffff', true);
    this.hint = this.label(middle, HINT_Y, hint, 15, state === 'rank' || state === 'stars' ? '#ff9f80' : '#dfe8d5');
    const arrowX = BOX.width / 2 - ARROW_WIDTH / 2 - 12;
    this.arrows = {
      prev: this.button(middle - arrowX, TITLE_Y + 8, ARROW_WIDTH, '‹', () => this.turn(-1), 28),
      next: this.button(middle + arrowX, TITLE_Y + 8, ARROW_WIDTH, '›', () => this.turn(1), 28),
    };

    this.options = TALENTS[this.heroType].map((talent, index) => {
      const x = middle + (index - 0.5) * (OPTION.width + OPTION.gap);
      const top = OPTION.y - OPTION.height / 2;
      const isChosen = talent.id === chosen;
      const frame = this.rectangle(x, OPTION.y, OPTION.width, OPTION.height, CARD_COLOR, 1);
      frame.setStrokeStyle(isChosen ? 4 : 2, isChosen ? SELECTION_COLOR : DIM_BORDER);
      if (unlocked && !isChosen) this.clickable(frame, CARD_COLOR, () => this.choose(talent.id));
      // Swallows the press: there is nothing to do on it yet, or any more.
      else frame.setInteractive();
      const name = this.label(x, top + 24, talent.name, 18, isChosen ? '#ffe066' : '#f4f1e8', true);
      const blurb = this.label(x, top + 68, talent.blurb, 15, '#dfe8d5');
      blurb.setWordWrapWidth(OPTION.width - 28).setAlign('center');
      const says = isChosen ? 'Elegido' : unlocked ? `Elegir (${index + 1})` : 'Bloqueado';
      const action = this.label(x, top + OPTION.height - 20, says, 15, isChosen || unlocked ? '#ffe066' : '#a9b3a0', true);
      if (!unlocked) for (const text of [name, blurb]) text.setAlpha(0.75);
      return { id: talent.id, chosen: isChosen, frame, name, blurb, action };
    });

    if (state === 'unlock') {
      this.unlockButton = this.button(middle, ACTION_Y, 300, `Desbloquear · ${TALENT_COST} ★ (Enter)`, () => this.unlock(), 16, true);
    }
    this.note = this.label(middle, NOTE_Y, COOP_NOTE, 13, '#a9b3a0');
    this.closeButton = this.button(middle, CLOSE_Y, 180, 'Cerrar (Esc)', () => this.close(), 15);
  }

  private button(x: number, y: number, width: number, text: string, onPress: () => void, size: number, highlighted = false): Box {
    const frame = this.rectangle(x, y, width, BUTTON_HEIGHT, CARD_COLOR, 1);
    frame.setStrokeStyle(highlighted ? 3 : 2, highlighted ? SELECTION_COLOR : DIM_BORDER);
    this.clickable(frame, CARD_COLOR, onPress);
    this.label(x, y, text, size, highlighted ? '#ffe066' : '#f4f1e8', true);
    return frame;
  }

  private clickable(frame: Box, color: number, onPress: () => void): void {
    frame
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', onPress)
      .on('pointerover', () => frame.setFillStyle(HOVER_COLOR, 1))
      .on('pointerout', () => frame.setFillStyle(color, 1));
  }

  private rectangle(x: number, y: number, width: number, height: number, color: number, alpha: number): Box {
    return this.keep(this.scene.add.rectangle(x, y, width, height, color, alpha).setDepth(DEPTH));
  }

  private label(x: number, y: number, text: string, size: number, color: string, bold = false): Label {
    const style = { fontFamily: FONT, fontSize: `${size}px`, fontStyle: bold ? 'bold' : 'normal', color };
    return this.keep(this.scene.add.text(x, y, text, style).setOrigin(0.5).setDepth(DEPTH));
  }

  private keep<Part extends Phaser.GameObjects.GameObject>(part: Part): Part {
    this.parts.push(part);
    return part;
  }
}
