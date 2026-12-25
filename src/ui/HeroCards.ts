import type Phaser from 'phaser';
import {
  canUseAbility,
  heroMaxHp,
  isAlive,
  isCursed,
  TICKS_PER_SECOND,
  type GameState,
  type Hero,
  type Level,
} from '../core/simulation';
import type { Aim } from '../entities/overlay';
import { ABILITY_KEYS, CURSE_COLOR, FONT, HERO_STYLE, SELECTION_COLOR } from '../entities/styles';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/rules';
import { setColorIfChanged } from './text';

export const HERO_CARD_HEIGHT = 56;

const CARD_WIDTH = 170;
const CARD_GAP = 8;
const BUTTON_HEIGHT = 24;
const BUTTON_GAP = 4;
const BUTTON_FONT_SIZE = '12px';
const CURSED_FONT_SIZE = '11px';

const PANEL_COLOR = 0x22281d;
const BUTTON_COLOR = 0x39432f;
const DIM_BORDER = 0x596150;

interface AbilityButton {
  frame: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
}

interface Card {
  heroId: number;
  frame: Phaser.GameObjects.Rectangle;
  title: Phaser.GameObjects.Text;
  /** One per ability of the hero, in order. */
  abilityButtons: AbilityButton[];
}

/**
 * One card per hero along the bottom: name, level, health and a button for each
 * ability. The buttons do what the ability keys do, so the game can be played by
 * touch alone.
 */
export class HeroCards {
  /** Read by the browser tests to find what to tap. */
  cards: Card[] = [];
  private bars: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private level: Level,
    heroes: readonly Hero[],
    onSelect: (heroId: number) => void,
    onAbility: (heroId: number, ability: number) => void,
  ) {
    const total = heroes.length * CARD_WIDTH + (heroes.length - 1) * CARD_GAP;
    // Along the bottom of the screen, whatever the size of the world.
    const top = GAME_HEIGHT - HERO_CARD_HEIGHT - 6;
    let left = (GAME_WIDTH - total) / 2;

    this.bars = scene.add.graphics().setDepth(11);
    for (const hero of heroes) {
      const frame = scene.add
        .rectangle(left, top, CARD_WIDTH, HERO_CARD_HEIGHT, PANEL_COLOR, 0.92)
        .setOrigin(0)
        .setDepth(10)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => onSelect(hero.id));
      const title = scene.add
        .text(left + 8, top + 4, '', {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f4f1e8',
        })
        .setDepth(11);

      const abilities = level.heroTypes[hero.type].abilities;
      const buttonWidth = (CARD_WIDTH - 8 - BUTTON_GAP * (abilities.length - 1)) / abilities.length;
      const buttonTop = top + HERO_CARD_HEIGHT - BUTTON_HEIGHT - 4;
      const abilityButtons = abilities.map((_, index) => {
        const buttonLeft = left + 4 + index * (buttonWidth + BUTTON_GAP);
        const buttonFrame = scene.add
          .rectangle(buttonLeft, buttonTop, buttonWidth, BUTTON_HEIGHT, BUTTON_COLOR)
          .setOrigin(0)
          .setDepth(11)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => onAbility(hero.id, index));
        const text = scene.add
          .text(buttonLeft + buttonWidth / 2, buttonTop + BUTTON_HEIGHT / 2, '', {
            fontFamily: FONT,
            fontSize: BUTTON_FONT_SIZE,
            fontStyle: 'bold',
            color: '#dfe8d5',
          })
          .setOrigin(0.5)
          .setDepth(12);
        return { frame: buttonFrame, text };
      });

      this.cards.push({ heroId: hero.id, frame, title, abilityButtons });
      left += CARD_WIDTH + CARD_GAP;
    }
  }

  /**
   * `owners` is only given in a shared game: it names the player behind each
   * hero and tells which ones are this player's.
   */
  sync(
    game: GameState,
    selectedHeroId: number | null,
    aim: Aim | null,
    owners?: { own: readonly number[]; nameOf: (heroId: number) => string | null },
  ): void {
    this.bars.clear();
    for (const card of this.cards) {
      const hero = game.heroes.find((candidate) => candidate.id === card.heroId);
      if (!hero) continue;

      card.frame.setStrokeStyle(2, hero.id === selectedHeroId ? SELECTION_COLOR : DIM_BORDER);
      const mine = !owners || owners.own.includes(hero.id);
      const owner = owners && !mine ? ` · ${owners.nameOf(hero.id) ?? '—'}` : '';
      // The card is narrow: the short name, never the full one.
      card.title.setText(`${hero.id}  ${HERO_STYLE[hero.type].shortName} · Nv ${hero.level}${owner}`);
      // Another player's hero is shown, but dimmed: it cannot be ordered from here.
      card.frame.setAlpha(mine ? 1 : 0.6);
      card.title.setAlpha(mine ? 1 : 0.7);

      card.abilityButtons.forEach((button, index) => {
        const ready = mine && canUseAbility(game, this.level, hero, index);
        const aiming = aim?.heroId === hero.id && aim.ability === index;
        const cursed = isAlive(hero) && isCursed(hero) && hero.level >= this.level.heroTypes[hero.type].abilities[index].unlockLevel;
        const status = this.abilityStatus(hero, index, aiming);
        // The curse only fits the narrow button by itself and smaller; its key does nothing meanwhile.
        const size = cursed ? CURSED_FONT_SIZE : BUTTON_FONT_SIZE;
        if (button.text.style.fontSize !== size) button.text.setFontSize(size);
        button.text.setText(cursed ? status : `${ABILITY_KEYS[index]} ${status}`);
        setColorIfChanged(button.text, ready ? '#ffe066' : cursed ? '#d9b3ff' : '#a9b3a0');
        button.frame.setStrokeStyle(aiming || cursed ? 2 : 1, ready ? SELECTION_COLOR : cursed ? CURSE_COLOR : DIM_BORDER);
      });

      // Health between the name and the buttons.
      const left = card.frame.x + 6;
      const width = CARD_WIDTH - 12;
      const barTop = card.frame.y + 22;
      const health = isAlive(hero) ? hero.hp / heroMaxHp(this.level, hero) : 0;
      this.bars.fillStyle(0x10140d, 1);
      this.bars.fillRect(left, barTop, width, 3);
      this.bars.fillStyle(0x4aa3ff, 1);
      this.bars.fillRect(left, barTop, width * Math.max(0, health), 3);
    }
  }

  private abilityStatus(hero: Hero, index: number, aiming: boolean): string {
    const unlockLevel = this.level.heroTypes[hero.type].abilities[index].unlockLevel;
    if (hero.level < unlockLevel) return `nivel ${unlockLevel}`;
    if (!isAlive(hero)) return 'caído';
    // For as long as a witch's curse lasts, whatever the ability's own wait.
    if (isCursed(hero)) return `maldición ${Math.ceil(hero.cursedTicks! / TICKS_PER_SECOND)} s`;
    const cooldown = hero.abilityCooldowns[index];
    if (cooldown > 0) return `${Math.ceil(cooldown / TICKS_PER_SECOND)} s`;
    return aiming ? 'apunta' : 'lista';
  }
}
