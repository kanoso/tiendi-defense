import Phaser from 'phaser';
import { DIFFICULTIES, findDifficulty, type DifficultyId } from '../data/difficulty';
import { MAP_IDS, MAPS, type GameMap } from '../data/maps';
import { findMode, GAME_MODES, type GameMode } from '../data/modes';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { coopServerBase, rejoinGame } from '../net/CoopLink';
import { onlineFeatures } from '../net/online';
import { startCloudSync, syncNow } from '../progress/cloudSync';
import { continueLabel, type SavedGame } from '../progress/savedGame';
import { latestSavedGame, localSavedGame } from '../progress/savedGameSync';
import { clearTicket, loadTicket, tabStore } from '../net/rejoinTicket';
import { loadFxInBackground } from '../entities/fxSprites';
import { createIdleAnimations, idleAnimation, keepSpritesCrisp, loadSprites } from '../entities/sprites';
import { FONT, GROUND_SCALE, HERO_STYLE, SELECTION_COLOR } from '../entities/styles';
import {
  availableStars,
  buyHeroRank,
  endlessBest,
  heroRank,
  isUnlocked,
  MAX_HERO_RANK,
  nextRankCost,
  starsOn,
  totalStars,
  type Progress,
} from '../progress/progress';
import { sameProgress } from '../progress/merge';
import {
  loadDifficulty,
  loadMode,
  loadMotion,
  loadProgress,
  saveDifficulty,
  saveMode,
  saveMotion,
  saveProgress,
} from '../progress/storage';
import { RANK_BONUS } from '../progress/upgrades';
import { carouselStart, clampFirst } from '../ui/carousel';
import { MOTION_CHOICES, MOTION_TITLE, motionAnswer, type MotionChoice } from '../ui/motion';
import { GAME_SUBTITLE, GAME_TITLE } from '../ui/setting';
import { TalentPanel } from '../ui/TalentPanel';
import { talentStatus, type TalentState } from '../ui/talentStatus';
import { fitTextToWidth } from '../ui/text';
import { centerWithin } from '../ui/textFit';

const MAX_STARS = 3;
const PANEL_COLOR = 0x22281d;
const PANEL_HOVER_COLOR = 0x2f3828;
const DIM_BORDER = 0x596150;

// The buttons in the top corners: on the left co-op over the account, on the
// right full screen over «Continuar», each as wide as its longest label.
const HEADER_MARGIN = 16;
const LEFT_BUTTON_WIDTH = 150;
const FULLSCREEN_WIDTH = 170;
const CONTINUE_WIDTH = 240;

// The title and its line of story sit between those buttons, whatever the
// fonts of the machine make their width: they shrink, and wrap if they must.
const TITLE_Y = 31;
const SUBTITLE_Y = 65;
const HEADER_GAP = 8;
const LEFT_BUTTONS_EDGE = HEADER_MARGIN + LEFT_BUTTON_WIDTH + HEADER_GAP;
const TITLE_SPAN = { left: LEFT_BUTTONS_EDGE, right: GAME_WIDTH - HEADER_MARGIN - FULLSCREEN_WIDTH - HEADER_GAP };
const SUBTITLE_SPAN = { left: LEFT_BUTTONS_EDGE, right: GAME_WIDTH - HEADER_MARGIN - CONTINUE_WIDTH - HEADER_GAP };
const TITLE_SIZE = { largest: 32, smallest: 22 };
const SUBTITLE_SIZE = { largest: 14, smallest: 11 };

const CHOICES_TOP = 92;
const CHOICE_HEIGHT = 32;

// The map cards keep one readable size. When there are more maps than fit, they
// sit on a strip that slides behind a window, with an arrow button on each side.
const CARD_WIDTH = 270;
const CARD_HEIGHT = 150;
const CARD_GAP = 14;
const CARD_TOP = 142;
const CARDS_SHOWN = 3;
/** Wide enough for a finger on a phone, where the stage is drawn at about 0.72. */
const ARROW_WIDTH = 56;
const WINDOW_WIDTH = CARDS_SHOWN * CARD_WIDTH + (CARDS_SHOWN - 1) * CARD_GAP;
const WINDOW_LEFT = (GAME_WIDTH - WINDOW_WIDTH) / 2;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const DOTS_Y = CARD_TOP + CARD_HEIGHT + 14;
const SLIDE_MS = 180;
/** A press that moves less than this is a tap; one that slides further sideways is a swipe. */
const TAP_SLOP = 14;
const SWIPE_MIN = 50;

const HERO_TOP = 356;
const HERO_WIDTH = 204;
const HERO_HEIGHT = 150;
const HERO_GAP = 16;
/** The row of buttons at the bottom of a hero card: the next rank and, narrower, its talents. */
const HERO_BUTTONS_WIDTH = HERO_WIDTH - 24;
const TALENTS_BUTTON_WIDTH = 68;
const HERO_BUTTONS_GAP = 6;

// Reduced motion, in the strip under the hero cards: co-op games have no pause
// screen, so the option has to be reachable from here too.
const MOTION_Y = HERO_TOP + HERO_HEIGHT + 17;
const MOTION_HEIGHT = 26;
const MOTION_TITLE_WIDTH = 170;
const MOTION_WIDTH = 84;
const MOTION_GAP = 8;

const MAP_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'];

// Positions are centers, in pixels of the 960 x 540 stage. They are kept so the
// browser tests can click what is on screen.
interface MapCard {
  mapId: string;
  unlocked: boolean;
  /** Stars earned at the difficulty currently selected. */
  stars: number;
  /** Best endless score at the difficulty currently selected, if any. */
  record: number | null;
  /** Inside the window of the carousel, where it can be clicked. */
  visible: boolean;
  x: number;
  y: number;
}

interface ArrowButton {
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
}

/** Where the map carousel stands. */
interface Carousel {
  /** Index of the first map in the window. */
  first: number;
  shown: number;
  total: number;
  /** True while the cards slide. */
  readonly moving: boolean;
  /** One per map: whether it is in the window. */
  dots: boolean[];
  prev: ArrowButton;
  next: ArrowButton;
}

interface ChoiceButton<Id extends string> {
  id: Id;
  selected: boolean;
  x: number;
  y: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface HeroTile {
  heroType: string;
  rank: number;
  /** Stars the next rank costs, or null at the top rank. */
  cost: number | null;
  /** Where the buy button is, or at the top rank the one for the talents, which takes its place. */
  x: number;
  y: number;
  /** Where its talents stand, and the button that opens them. */
  talents: { state: TalentState; x: number; y: number };
}

/**
 * A map can be opened directly with `?map=<id>` in the address (and optionally
 * `&difficulty=<id>` and `&mode=endless`), skipping this screen and ignoring locks. Handy for
 * development and for the browser tests. It only applies to the first screen
 * shown after loading the page.
 */
const address = new URLSearchParams(window.location.search);
let requestedMap = address.get('map');

/** The first screen: choose a difficulty and a map, and spend stars on the heroes. */
export class MenuScene extends Phaser.Scene {
  // What is on screen, for the browser tests.
  cards: MapCard[] = [];
  carousel: Carousel | null = null;
  /**
   * The carousel's place, kept while the menu is restarted or left for a game,
   * so it comes back where the player left it. Null before it is first drawn.
   */
  private keptFirst: number | null = null;
  /** The newest map open when the carousel was last drawn: a newer one is scrolled to. */
  private keptUnlocked = -1;
  private strip: Phaser.GameObjects.Container | null = null;
  private arrows: { prev: Phaser.GameObjects.Rectangle; next: Phaser.GameObjects.Rectangle } | null = null;
  private arrowGlyphs: { prev: Phaser.GameObjects.Text; next: Phaser.GameObjects.Text } | null = null;
  private dotMarks: Phaser.GameObjects.Arc[] = [];
  /** The card the current press started on, if any. */
  private pressedCard: MapCard | null = null;
  modeButtons: ChoiceButton<GameMode>[] = [];
  difficultyButtons: ChoiceButton<DifficultyId>[] = [];
  mode: GameMode = 'campaign';
  heroTiles: HeroTile[] = [];
  /** The progress the menu was drawn from. */
  private shown!: Progress;
  /** The talents of a hero, open over the menu, if they are. */
  talentPanel: TalentPanel | null = null;
  difficulty: DifficultyId = 'normal';
  motionButtons: ChoiceButton<MotionChoice>[] = [];
  /** The reduced motion row: its title and each choice's frame and text. */
  private motionParts: {
    title: Phaser.GameObjects.Text | null;
    choices: { frame: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text }[];
  } = { title: null, choices: [] };
  available = 0;
  /** Where the co-op button is, when a server is available. */
  coopButton: { x: number; y: number } | null = null;
  /** The button to pick up a game left between waves, when there is one. */
  continueButton: { x: number; y: number; label: string } | null = null;
  /** The game that button continues. */
  private continuing: SavedGame | null = null;
  /** Where the button to keep progress under a code is, when the server keeps accounts. */
  accountButton: { x: number; y: number } | null = null;
  /** Counts the times the menu was shown, so a late answer from the server reaches only the current one. */
  private visits = 0;
  /** Where the full screen button is, when the browser allows one. */
  fullscreenButton: { x: number; y: number } | null = null;
  private titleText: Phaser.GameObjects.Text | null = null;
  private subtitleText: Phaser.GameObjects.Text | null = null;
  /** The buttons in the top corners, beside the title. */
  private headerFrames: Phaser.GameObjects.Rectangle[] = [];
  /** Each hero card's panel and the texts drawn on it. */
  private heroCardParts: { heroType: string; panel: Phaser.GameObjects.Rectangle; texts: Phaser.GameObjects.Text[] }[] =
    [];

  constructor() {
    super('menu');
  }

  preload(): void {
    loadSprites(this);
  }

  create(): void {
    if (requestedMap !== null) {
      const mapId = requestedMap;
      requestedMap = null;
      const difficulty = findDifficulty(address.get('difficulty') ?? loadDifficulty()).id;
      const mode = findMode(address.get('mode') ?? loadMode());
      this.scene.start('game', { mapId, difficulty, mode });
      return;
    }

    // While the player picks a map, so the first second of the game already has its effects.
    loadFxInBackground(this);
    keepSpritesCrisp(this);
    createIdleAnimations(this);
    this.add
      .tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'grass')
      .setOrigin(0)
      .setTileScale(GROUND_SCALE);

    const progress = loadProgress();
    this.shown = progress;
    this.difficulty = loadDifficulty();
    this.mode = loadMode();
    this.available = availableStars(progress);

    this.headerFrames = [];
    this.titleText = this.heading(GAME_WIDTH / 2, TITLE_Y, GAME_TITLE, TITLE_SIZE.largest);
    this.subtitleText = this.add
      .text(GAME_WIDTH / 2, SUBTITLE_Y, GAME_SUBTITLE, {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'italic',
        color: '#e9e2c8',
        stroke: '#1b1f17',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.fitHeader(this.titleText, this.subtitleText);
    this.fullscreenButton = null;
    this.drawFullscreenButton();
    this.coopButton = null;
    this.accountButton = null;
    this.continueButton = null;
    this.drawContinue(localSavedGame());
    void this.offerOnlineFeatures();
    this.drawChoices();
    this.drawMaps(progress);
    this.heading(
      GAME_WIDTH / 2,
      HERO_TOP - 24,
      `Héroes   ·   Estrellas para gastar: ${this.available} de ${totalStars(progress)} ganadas`,
      17,
    );
    this.drawHeroes(progress);
    this.drawMotion();
    // Drawn again under the talents, as when another device's progress arrives: they stay open.
    const talentsOf = this.talentPanel?.heroType;
    this.talentPanel = null;
    if (talentsOf) this.openTalents(talentsOf);

    const keyboard = this.input.keyboard;
    // The talents take every key while they are open, the one that closes them included.
    keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.talentPanel) this.talentPanel.press(event.key);
      else if (event.key.toLowerCase() === 't') this.openTalents(Object.keys(HERO_STYLE)[0]);
    });
    keyboard?.on('keydown-C', () => this.continueGame());
    MAP_KEYS.slice(0, MAPS.length).forEach((key, index) => {
      keyboard?.on(`keydown-${key}`, () => this.openMap(this.cards[index], true));
    });
    keyboard?.on('keydown-LEFT', () => this.slideMaps(-1));
    keyboard?.on('keydown-RIGHT', () => this.slideMaps(1));
  }

  /**
   * Fits the title and its line of story between the corner buttons, and keeps
   * the line under the title even when it had to wrap onto two.
   */
  private fitHeader(title: Phaser.GameObjects.Text, subtitle: Phaser.GameObjects.Text): void {
    for (const [text, span, size] of [
      [title, TITLE_SPAN, TITLE_SIZE],
      [subtitle, SUBTITLE_SPAN, SUBTITLE_SIZE],
    ] as const) {
      fitTextToWidth(text, span.right - span.left, size.largest, size.smallest);
      text.setX(centerWithin(GAME_WIDTH / 2, text.width, span.left, span.right));
    }
    const titleBottom = title.y + title.height / 2;
    subtitle.setY(Math.max(SUBTITLE_Y, titleBottom + subtitle.height / 2));
  }

  /** Offers to pick up the game left between waves, under the full screen button. */
  private drawContinue(saved: SavedGame | null): void {
    this.continuing = saved;
    if (!saved) return;
    // Narrow enough to stay clear of the title.
    const width = CONTINUE_WIDTH;
    const x = GAME_WIDTH - HEADER_MARGIN - width / 2;
    const y = 72;
    const label = continueLabel(saved);
    const frame = this.panel(x, y, width, 32, true);
    this.headerFrames.push(frame);
    this.clickable(frame, () => this.continueGame());
    this.label(x, y, label, 14, '#ffe066', true);
    this.continueButton = { x, y, label };
  }

  private continueGame(): void {
    if (this.continuing && !this.talentPanel) this.scene.start('game', { resume: this.continuing });
  }

  /** Left out where the browser cannot go full screen, as on an iPhone. */
  private drawFullscreenButton(): void {
    if (!this.scale.fullscreen.available) return;
    const x = GAME_WIDTH - HEADER_MARGIN - FULLSCREEN_WIDTH / 2;
    const frame = this.panel(x, 30, FULLSCREEN_WIDTH, 32, false).setInteractive({ useHandCursor: true });
    this.headerFrames.push(frame);
    const text = this.label(x, 30, '', 15, '#f4f1e8', true);
    const refresh = () => text.setText(this.scale.isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa');
    refresh();
    // Browsers only allow going full screen from the release of a press.
    // One that began elsewhere, as on the talents closed by it, is not meant for this.
    let pressed = false;
    frame.on('pointerdown', () => (pressed = true));
    frame.on('pointerout', () => (pressed = false));
    frame.on('pointerup', () => {
      if (pressed) this.scale.toggleFullscreen();
      pressed = false;
    });
    this.scale.on('enterfullscreen', refresh);
    this.scale.on('leavefullscreen', refresh);
    this.events.once('shutdown', () => {
      this.scale.off('enterfullscreen', refresh);
      this.scale.off('leavefullscreen', refresh);
    });
    this.fullscreenButton = { x, y: 30 };
  }

  // --- co-op -----------------------------------------------------------------

  /**
   * Shows the co-op button only when a server is there to answer it. The public
   * site has none, so the button would only lead to an error.
   */
  private async offerOnlineFeatures(): Promise<void> {
    const server = coopServerBase();
    // A slow server can answer long after this menu was shown, and the scene
    // object is the same after a restart: only the visit that asked may add buttons.
    const visit = ++this.visits;
    const features = await onlineFeatures();
    if (visit !== this.visits || !this.scene.isActive()) return;

    // This tab was in a shared game when the page was reloaded: go straight back.
    const ticket = loadTicket(tabStore());
    if (ticket) {
      const link = await rejoinGame(server, ticket);
      if (link && this.scene.isActive()) {
        this.talentPanel = null;
        this.scene.start('game', { coop: link });
        return;
      }
      link?.leave();
      clearTicket(tabStore());
      if (!this.scene.isActive()) return;
    }

    const x = HEADER_MARGIN + LEFT_BUTTON_WIDTH / 2;
    const frame = this.panel(x, 30, LEFT_BUTTON_WIDTH, 32, true);
    this.headerFrames.push(frame);
    this.clickable(frame, () => this.openCoopLobby(server));
    this.label(x, 30, 'Cooperativo', 15, '#ffe066', true);
    this.coopButton = { x, y: 30 };

    if (features.accounts) await this.offerAccount(server, features.googleClientId);
  }

  /**
   * The button to keep progress under a player code. With a code already in
   * use, the progress is brought up to date first: another device may have
   * earned something since.
   */
  private async offerAccount(server: string, googleClientId: string | null): Promise<void> {
    const cloud = startCloudSync(server);
    if (cloud.linked() && (await syncNow()) && this.scene.isActive()) {
      this.scene.restart();
      return;
    }
    // The account may hold a game left on another device, newer than this one's.
    const latest = cloud.linked() ? await latestSavedGame() : null;
    if (latest && latest.savedAt !== this.continuing?.savedAt && this.scene.isActive()) {
      this.scene.restart();
      return;
    }
    if (!this.scene.isActive()) return;

    const x = HEADER_MARGIN + LEFT_BUTTON_WIDTH / 2;
    const y = 70;
    const frame = this.panel(x, y, LEFT_BUTTON_WIDTH, 32, false);
    this.headerFrames.push(frame);
    this.clickable(frame, () => {
      const keyboard = this.input.keyboard;
      if (keyboard) keyboard.enabled = false;
      this.input.enabled = false;
      let changed = false;
      const linkBefore = cloud.linkLabel();
      const restore = (): void => {
        if (keyboard) keyboard.enabled = true;
        this.input.enabled = true;
      };
      // Loaded on the first click: most visits never open it.
      import('../ui/accountPanel').then(
        ({ openAccountPanel }) =>
          openAccountPanel({
            cloud,
            googleClientId,
            onProgressChanged: () => (changed = true),
            onClose: () => {
              restore();
              // Stars from another device, or a code made or dropped, change what the menu shows.
              if (changed || cloud.linkLabel() !== linkBefore) this.scene.restart();
            },
          }),
        restore,
      );
    });
    const label = cloud.signedInWithGoogle() ? 'Mi cuenta' : cloud.code() ? 'Mi código' : 'Guardar avance';
    this.label(x, y, label, 15, '#f4f1e8', true);
    this.accountButton = { x, y };
  }

  private openCoopLobby(server: string): void {
    // While the lobby is open, typing a name must not pick a map.
    const keyboard = this.input.keyboard;
    if (keyboard) keyboard.enabled = false;
    this.input.enabled = false;
    const restore = (): void => {
      if (keyboard) keyboard.enabled = true;
      this.input.enabled = true;
    };
    // Loaded on the first click: most visits never open it.
    import('../ui/lobby').then(
      ({ openLobby }) =>
        openLobby({
          server,
          mapId: this.coopMapId(),
          difficulty: this.difficulty,
          onClose: restore,
          onStart: (link) => {
            restore();
            this.scene.start('game', { coop: link });
          },
        }),
      restore,
    );
  }

  /** A room created here plays the last map this player has unlocked. */
  private coopMapId(): string {
    const unlocked = this.cards.filter((card) => card.unlocked);
    return unlocked[unlocked.length - 1]?.mapId ?? MAPS[0].id;
  }

  // --- mode and difficulty -------------------------------------------------

  private drawChoices(): void {
    // One row, centered: the game mode on the left, the difficulty on the right.
    const modeTitleWidth = 50;
    const modeWidth = 92;
    const difficultyTitleWidth = 84;
    const difficultyWidth = 96;
    const gap = 6;
    const groupGap = 22;
    const groupWidth = (titleWidth: number, options: number, width: number): number =>
      titleWidth + options * (gap + width);
    const total =
      groupWidth(modeTitleWidth, GAME_MODES.length, modeWidth) +
      groupGap +
      groupWidth(difficultyTitleWidth, DIFFICULTIES.length, difficultyWidth);
    const y = CHOICES_TOP + CHOICE_HEIGHT / 2;
    let x = (GAME_WIDTH - total) / 2;

    const row = <Id extends string>(
      title: string,
      titleWidth: number,
      options: readonly { id: Id; name: string }[],
      selectedId: Id,
      width: number,
      onPick: (id: Id) => void,
    ): ChoiceButton<Id>[] => {
      this.heading(x + titleWidth / 2, y, title, 16);
      x += titleWidth + gap;
      const buttons = options.map((option) => {
        const button: ChoiceButton<Id> = {
          id: option.id,
          selected: option.id === selectedId,
          x: x + width / 2,
          y,
        };
        const frame = this.panel(button.x, y, width, CHOICE_HEIGHT, button.selected);
        this.clickable(frame, () => {
          onPick(option.id);
          this.scene.restart();
        });
        this.label(button.x, y, option.name, 15, button.selected ? '#ffe066' : '#f4f1e8');
        x += width + gap;
        return button;
      });
      x += groupGap - gap;
      return buttons;
    };

    this.modeButtons = row('Modo', modeTitleWidth, GAME_MODES, this.mode, modeWidth, saveMode);
    this.difficultyButtons = row(
      'Dificultad',
      difficultyTitleWidth,
      DIFFICULTIES,
      this.difficulty,
      difficultyWidth,
      saveDifficulty,
    );
  }

  /**
   * The reduced motion choice, kept where the pause screen keeps it. A pick
   * only repaints the row: nothing else on the menu depends on it.
   */
  private drawMotion(): void {
    const total = MOTION_TITLE_WIDTH + MOTION_CHOICES.length * (MOTION_WIDTH + MOTION_GAP);
    const left = (GAME_WIDTH - total) / 2;
    const y = MOTION_Y;
    const title = this.heading(left + MOTION_TITLE_WIDTH / 2, y, MOTION_TITLE, 15);
    let x = left + MOTION_TITLE_WIDTH + MOTION_GAP;
    const selected = loadMotion();
    const choices = MOTION_CHOICES.map((choice) => {
      const centerX = x + MOTION_WIDTH / 2;
      x += MOTION_WIDTH + MOTION_GAP;
      const frame = this.panel(centerX, y, MOTION_WIDTH, MOTION_HEIGHT, false);
      const text = this.label(centerX, y, motionAnswer(choice), 14, '#f4f1e8');
      this.clickable(frame, () => {
        saveMotion(choice);
        this.showMotion(choice);
      });
      return { frame, text };
    });
    this.motionParts = { title, choices };
    this.motionButtons = MOTION_CHOICES.map((choice, index) => ({
      id: choice,
      selected: false,
      x: choices[index].frame.x,
      y,
    }));
    this.showMotion(selected);
  }

  private showMotion(selected: MotionChoice): void {
    MOTION_CHOICES.forEach((choice, index) => {
      const on = choice === selected;
      const { frame, text } = this.motionParts.choices[index];
      frame.setStrokeStyle(on ? 3 : 2, on ? SELECTION_COLOR : DIM_BORDER);
      text.setColor(on ? '#ffe066' : '#f4f1e8');
      this.motionButtons[index].selected = on;
    });
  }

  // --- maps ----------------------------------------------------------------

  /**
   * The map cards on a strip seen through a window of three. It opens where the
   * player left it, unless a map was unlocked since: then on the newest one.
   */
  private drawMaps(progress: Progress): void {
    const unlocked = MAPS.map((map) => isUnlocked(progress, MAP_IDS, map.id));
    const newest = unlocked.lastIndexOf(true);
    this.keptFirst = carouselStart({
      kept: this.keptFirst,
      keptNewest: this.keptUnlocked,
      newest,
      total: MAPS.length,
      shown: CARDS_SHOWN,
    });
    this.keptUnlocked = newest;

    this.strip = this.add.container(-this.keptFirst * CARD_STEP, 0);
    // The window's shape is not on the display list, so the scene would not
    // free it: it goes with the menu, which restarts on every choice.
    const window = this.make.graphics({}, false);
    window.fillStyle(0xffffff).fillRect(WINDOW_LEFT - 4, CARD_TOP - 4, WINDOW_WIDTH + 8, CARD_HEIGHT + 8);
    const mask = window.createGeometryMask();
    this.strip.setMask(mask);
    this.events.once('shutdown', () => {
      mask.destroy();
      window.destroy();
    });

    this.cards = MAPS.map((map, index) => {
      const card: MapCard = {
        mapId: map.id,
        unlocked: unlocked[index],
        stars: starsOn(progress, map.id, this.difficulty),
        record: endlessBest(progress, map.id, this.difficulty)?.score ?? null,
        visible: false,
        x: 0,
        y: CARD_TOP + CARD_HEIGHT / 2,
      };
      this.drawMapCard(map, card, index, progress);
      return card;
    });

    this.drawArrows();
    this.dotMarks = MAPS.map((_, index) =>
      this.add.circle(GAME_WIDTH / 2 + (index - (MAPS.length - 1) / 2) * 18, DOTS_Y, 5, 0xffe066),
    );
    // A swipe across the cards moves along; a tap on one is handled by the card.
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      // Cards hear the release first; after it, no press is on a card any more.
      this.pressedCard = null;
      if (pointer.downY < CARD_TOP || pointer.downY > CARD_TOP + CARD_HEIGHT) return;
      const dx = pointer.upX - pointer.downX;
      if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(pointer.upY - pointer.downY)) return;
      this.slideMaps(dx < 0 ? 1 : -1);
    });
    this.placeCards(false);
  }

  /** The place that shows a map, one card in from the edge when there is room. */
  private firstShowing(index: number): number {
    return this.clampFirst(index - 1);
  }

  private clampFirst(first: number): number {
    return clampFirst(first, MAPS.length, CARDS_SHOWN);
  }

  /** The arrow on each side of the window. Dimmed, and deaf, at the end it points to. */
  private drawArrows(): void {
    const height = CARD_HEIGHT;
    const y = CARD_TOP + height / 2;
    const make = (x: number, glyph: string, step: number) => {
      const frame = this.panel(x, y, ARROW_WIDTH, height, true);
      frame
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.slideMaps(step))
        .on('pointerover', () => frame.setFillStyle(PANEL_HOVER_COLOR, 0.96))
        .on('pointerout', () => frame.setFillStyle(PANEL_COLOR, 0.94));
      return { frame, text: this.label(x, y - 3, glyph, 40, '#ffe066', true) };
    };
    const prev = make(WINDOW_LEFT / 2, '‹', -1);
    const next = make(GAME_WIDTH - WINDOW_LEFT / 2, '›', 1);
    this.arrows = { prev: prev.frame, next: next.frame };
    this.arrowGlyphs = { prev: prev.text, next: next.text };
  }

  /** Moves the window by `step` maps, if there are maps that way. */
  private slideMaps(step: number): void {
    if (this.keptFirst === null || this.talentPanel) return;
    const first = this.clampFirst(this.keptFirst + step);
    if (first === this.keptFirst) return;
    this.keptFirst = first;
    this.placeCards(true);
  }

  /** Brings the strip, the arrows, the dots and what the tests read up to the window's place. */
  private placeCards(animate: boolean): void {
    const first = this.keptFirst ?? 0;
    const offset = -first * CARD_STEP;
    this.cards.forEach((card, index) => {
      card.visible = index >= first && index < first + CARDS_SHOWN;
      card.x = WINDOW_LEFT + index * CARD_STEP + CARD_WIDTH / 2 + offset;
    });
    if (this.strip) {
      this.tweens.killTweensOf(this.strip);
      if (animate) {
        this.tweens.add({
          targets: this.strip,
          x: offset,
          duration: SLIDE_MS,
          ease: 'Cubic.easeOut',
        });
      } else {
        this.strip.x = offset;
      }
    }

    const last = Math.max(0, MAPS.length - CARDS_SHOWN);
    const arrow = (side: 'prev' | 'next', enabled: boolean): ArrowButton => {
      const frame = this.arrows![side];
      frame.setAlpha(enabled ? 1 : 0.35).setStrokeStyle(enabled ? 3 : 2, enabled ? SELECTION_COLOR : DIM_BORDER);
      if (frame.input) frame.input.enabled = enabled;
      if (!enabled) frame.setFillStyle(PANEL_COLOR, 0.94);
      this.arrowGlyphs![side].setAlpha(enabled ? 1 : 0.3);
      return { x: frame.x, y: frame.y, width: frame.width, height: frame.height, enabled };
    };
    const dots = this.cards.map((card) => card.visible);
    const strip = this.strip;
    this.dotMarks.forEach((dot, index) => dot.setFillStyle(dots[index] ? 0xffe066 : 0x596150));
    this.carousel = {
      first,
      shown: Math.min(CARDS_SHOWN, MAPS.length),
      total: MAPS.length,
      // Read when asked: the cards are still sliding until the strip reaches its place.
      get moving() {
        return strip !== null && Math.abs(strip.x - offset) > 0.5;
      },
      dots,
      prev: arrow('prev', first > 0),
      next: arrow('next', first < last),
    };
  }

  /** Draws a card on the strip, at its place counted from the strip's start. */
  private drawMapCard(map: GameMap, card: MapCard, index: number, progress: Progress): void {
    const x = WINDOW_LEFT + index * CARD_STEP + CARD_WIDTH / 2;
    const top = card.y - CARD_HEIGHT / 2;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const frame = this.panel(x, card.y, CARD_WIDTH, CARD_HEIGHT, card.unlocked);
    parts.push(frame);
    if (card.unlocked) {
      // Opened on release, and only by a tap that started on it, inside the
      // window: a press that slides is a swipe, and one let go here after
      // pressing an arrow is not meant for the card the arrow uncovers.
      frame
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => (this.pressedCard = card))
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          const inWindow = pointer.x >= WINDOW_LEFT && pointer.x <= WINDOW_LEFT + WINDOW_WIDTH;
          if (this.pressedCard === card && inWindow && pointer.getDistance() < TAP_SLOP) this.openMap(card);
        })
        .on('pointerover', () => frame.setFillStyle(PANEL_HOVER_COLOR, 0.96))
        .on('pointerout', () => frame.setFillStyle(PANEL_COLOR, 0.94));
    } else {
      frame.setAlpha(0.7);
    }

    const faded = card.unlocked ? 1 : 0.55;
    parts.push(this.label(x, top + 26, `${index + 1}. ${map.name}`, 22, '#f4f1e8', true).setAlpha(faded));
    parts.push(
      this.add
        .text(x, top + 72, map.blurb, {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#dfe8d5',
          align: 'center',
          wordWrap: { width: CARD_WIDTH - 36 },
        })
        .setOrigin(0.5)
        .setAlpha(faded),
    );

    if (card.unlocked && this.mode === 'endless') {
      const best = endlessBest(progress, map.id, this.difficulty);
      const text = best ? `Récord: ${best.score} · oleada ${best.wave}` : 'Sin récord todavía';
      parts.push(this.label(x, top + CARD_HEIGHT - 26, text, 16, '#ffe066', true));
    } else if (card.unlocked) {
      const earned = '★'.repeat(card.stars) + '☆'.repeat(MAX_STARS - card.stars);
      parts.push(this.label(x, top + CARD_HEIGHT - 26, earned, 28, '#ffe066', true));
    } else {
      parts.push(this.label(x, top + CARD_HEIGHT - 26, 'Gana el mapa anterior', 14, '#a9b3a0', true));
    }
    this.strip!.add(parts);
  }

  /**
   * Starts a map, if it is open. A card is only opened while it is in the
   * window; a number key opens its map from anywhere, and the carousel is left
   * showing it for when the player comes back.
   */
  private openMap(card: MapCard | undefined, fromKey = false): void {
    if (!card?.unlocked || (!fromKey && !card.visible) || this.talentPanel) return;
    if (fromKey && !card.visible) this.keptFirst = this.firstShowing(this.cards.indexOf(card));
    this.scene.start('game', {
      mapId: card.mapId,
      difficulty: this.difficulty,
      mode: this.mode,
    });
  }

  // --- heroes --------------------------------------------------------------

  private drawHeroes(progress: Progress): void {
    this.heroCardParts = [];
    const heroTypes = Object.keys(HERO_STYLE);
    const total = heroTypes.length * HERO_WIDTH + (heroTypes.length - 1) * HERO_GAP;
    const left = (GAME_WIDTH - total) / 2;

    this.heroTiles = heroTypes.map((heroType, index) => {
      const centerX = left + index * (HERO_WIDTH + HERO_GAP) + HERO_WIDTH / 2;
      const y = HERO_TOP + HERO_HEIGHT - 24;
      const cost = nextRankCost(progress, heroType);
      const right = centerX + HERO_BUTTONS_WIDTH / 2;
      const talentsX = cost === null ? centerX : right - TALENTS_BUTTON_WIDTH / 2;
      const tile: HeroTile = {
        heroType,
        rank: heroRank(progress, heroType),
        cost,
        x: cost === null ? centerX : centerX - (TALENTS_BUTTON_WIDTH + HERO_BUTTONS_GAP) / 2,
        y,
        talents: { state: talentStatus(progress, heroType).state, x: talentsX, y },
      };
      this.drawHeroTile(tile, centerX, progress);
      return tile;
    });
  }

  private drawHeroTile(tile: HeroTile, centerX: number, progress: Progress): void {
    const style = HERO_STYLE[tile.heroType];
    const panel = this.panel(centerX, HERO_TOP + HERO_HEIGHT / 2, HERO_WIDTH, HERO_HEIGHT, false);

    // The full name across the top; the hero below it on the left, and what it
    // does and how far it has been improved on the right.
    const name = this.label(centerX, HERO_TOP + 16, style.name, 15, '#f4f1e8', true);
    // Standing on its feet, so the taller heroes grow upwards and stay inside the panel.
    this.add
      .sprite(centerX - 66, HERO_TOP + 98, style.sprite, 0)
      .setOrigin(0.5, 1)
      .setScale(3)
      .play(idleAnimation(style.sprite));
    const column = centerX - 34;
    const role = this.add
      .text(column, HERO_TOP + 27, style.role, { fontFamily: FONT, fontSize: '14px', color: '#dfe8d5' })
      .setOrigin(0, 0);
    const pips = '●'.repeat(tile.rank) + '○'.repeat(MAX_HERO_RANK - tile.rank);
    const rank = this.add
      .text(column, HERO_TOP + 43, `Rango ${pips}`, {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#ffe066',
      })
      .setOrigin(0, 0);

    const percent = (bonus: number) => Math.round(tile.rank * bonus * 100);
    const effect =
      tile.rank === 0
        ? 'Sin mejoras todavía'
        : `+${percent(RANK_BONUS.damage)} % daño y vida\n−${percent(RANK_BONUS.cooldown)} % recarga`;
    const effectText = this.add
      .text(column, HERO_TOP + 60, effect, {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#a9b3a0',
      })
      .setOrigin(0, 0);
    const talents = talentStatus(progress, tile.heroType);
    const talentLine = this.add
      .text(column, HERO_TOP + 91, talents.line, {
        fontFamily: FONT,
        // A size down from the rest: the longest, for a hero below rank 3, takes the whole column.
        fontSize: '12px',
        color: talents.state === 'chosen' ? '#ffe066' : '#a9b3a0',
      })
      .setOrigin(0, 0);
    this.heroCardParts.push({ heroType: tile.heroType, panel, texts: [name, role, rank, effectText, talentLine] });
    this.drawTalentsButton(tile, talents.button);
    // At the top rank there is nothing left to buy: the talents take the whole row.
    if (tile.cost === null) return;

    const affordable = tile.cost <= this.available;
    const frame = this.panel(tile.x, tile.y, HERO_BUTTONS_WIDTH - TALENTS_BUTTON_WIDTH - HERO_BUTTONS_GAP, 34, affordable);
    if (affordable) {
      this.clickable(frame, () => {
        // From what is saved now, which another tab may have changed since the card was
        // drawn. If it sold this rank there, the next one is not bought unseen.
        const stored = loadProgress();
        const bought = heroRank(stored, tile.heroType) === tile.rank ? buyHeroRank(stored, tile.heroType) : stored;
        if (bought !== stored) saveProgress(bought);
        this.scene.restart();
      });
    }
    this.label(tile.x, tile.y, `Mejorar · ${tile.cost} ★`, 13, affordable ? '#ffe066' : '#a9b3a0', true);
  }

  /** Bright when there is something to do in the talents: unlock them or pick one. */
  private drawTalentsButton(tile: HeroTile, text: string): void {
    const { state, x, y } = tile.talents;
    const whole = tile.cost === null;
    const inviting = state === 'unlock' || state === 'choose';
    const frame = this.panel(x, y, whole ? HERO_BUTTONS_WIDTH : TALENTS_BUTTON_WIDTH, 34, inviting);
    this.clickable(frame, () => this.openTalents(tile.heroType));
    const color = inviting ? '#ffe066' : state === 'chosen' ? '#f4f1e8' : '#a9b3a0';
    this.label(x, y, text, whole ? 14 : 12, color, true);
  }

  private openTalents(heroType: string): void {
    if (this.talentPanel) return;
    this.pressedCard = null;
    this.talentPanel = new TalentPanel(this, heroType, {
      load: loadProgress,
      save: (progress) => saveProgress(progress),
      onStale: () => this.scene.restart(),
      onClose: () => {
        this.talentPanel = null;
        // What was unlocked or picked, here or in another tab, changes the stars left and the cards behind.
        if (!sameProgress(loadProgress(), this.shown)) this.scene.restart();
      },
    });
  }

  /** For the browser tests: where the title, the buttons beside it and the hero cards' texts are drawn. */
  describeLayoutForTests(): {
    title: Rect & { text: string };
    subtitle: Rect & { text: string };
    headerButtons: Rect[];
    heroCards: { heroType: string; panel: Rect; texts: (Rect & { text: string })[] }[];
    motion: { title: Rect & { text: string }; choices: { frame: Rect; label: Rect & { text: string } }[] };
  } {
    const rect = (object: Phaser.GameObjects.Text | Phaser.GameObjects.Rectangle): Rect => {
      const bounds = object.getBounds();
      return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom };
    };
    const text = (object: Phaser.GameObjects.Text) => ({ ...rect(object), text: object.text });
    return {
      title: text(this.titleText!),
      subtitle: text(this.subtitleText!),
      headerButtons: this.headerFrames.map(rect),
      heroCards: this.heroCardParts.map((card) => ({
        heroType: card.heroType,
        panel: rect(card.panel),
        texts: card.texts.map(text),
      })),
      motion: {
        title: text(this.motionParts.title!),
        choices: this.motionParts.choices.map((choice) => ({ frame: rect(choice.frame), label: text(choice.text) })),
      },
    };
  }

  // --- drawing helpers -----------------------------------------------------

  private heading(x: number, y: number, text: string, size: number): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1f17',
        strokeThickness: size > 30 ? 7 : 4,
      })
      .setOrigin(0.5);
  }

  private label(
    x: number,
    y: number,
    text: string,
    size: number,
    color: string,
    bold = false,
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        fontStyle: bold ? 'bold' : 'normal',
        color,
      })
      .setOrigin(0.5);
  }

  /** A dark box. `highlighted` gives it the bright border of something selected or usable. */
  private panel(
    x: number,
    y: number,
    width: number,
    height: number,
    highlighted: boolean,
  ): Phaser.GameObjects.Rectangle {
    return this.add
      .rectangle(x, y, width, height, PANEL_COLOR, 0.94)
      .setStrokeStyle(highlighted ? 3 : 2, highlighted ? SELECTION_COLOR : DIM_BORDER);
  }

  private clickable(frame: Phaser.GameObjects.Rectangle, onClick: () => void): void {
    frame
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', onClick)
      .on('pointerover', () => frame.setFillStyle(PANEL_HOVER_COLOR, 0.96))
      .on('pointerout', () => frame.setFillStyle(PANEL_COLOR, 0.94));
  }
}
