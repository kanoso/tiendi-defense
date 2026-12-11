/**
 * Effects drawn as sprite sheets (from pixelfx, see `public/assets/CREDITS.md`)
 * instead of with `Graphics`. Each sheet is an atlas in `public/assets/fx/`; its
 * frames are named `<name> <index>`.
 */
export interface FxSheet {
  frames: number;
  frameWidth: number;
  frameHeight: number;
  /** The point of the frame that sits where the effect happens: where it lands or hits the floor. */
  pivotX: number;
  pivotY: number;
  /** How long the whole sheet plays, in game ticks (60 per second). */
  ticks: number;
  scale: number;
}

// Drawn at 1x: twice as fine as the units (16 px art at 2x), but at 2x the
// effects would dwarf the areas they stand for. A test checks these against the
// exported JSON.
export const FX_SHEETS = {
  /** The mage's attack. Sped up to end before his next one. */
  'mana-burst': { frames: 55, frameWidth: 208, frameHeight: 150, pivotX: 104, pivotY: 124, ticks: 60, scale: 1 },
  /** Meteor. Twice as fast as exported, so the rock lands soon after the damage. */
  meteor: { frames: 101, frameWidth: 272, frameHeight: 232, pivotX: 150, pivotY: 208, ticks: 150, scale: 1 },
  /** Arcane storm opening: recoloured to the storm's violet. Ends well before the zone does. */
  'lightning-strike': {
    frames: 61,
    frameWidth: 240,
    frameHeight: 264,
    pivotX: 120,
    pivotY: 228,
    ticks: 180,
    scale: 1,
  },
} satisfies Record<string, FxSheet>;

export type FxName = keyof typeof FX_SHEETS;

/** Which heroes have sprite effects: for their attack and for each ability, in order. */
const HERO_FX: Partial<Record<string, { shot: FxName | null; abilities: (FxName | null)[] }>> = {
  mage: { shot: 'mana-burst', abilities: ['meteor', 'lightning-strike'] },
};

export function heroShotFx(heroType: string): FxName | null {
  return HERO_FX[heroType]?.shot ?? null;
}

export function heroAbilityFx(heroType: string, ability: number): FxName | null {
  return HERO_FX[heroType]?.abilities[ability] ?? null;
}

/**
 * The frame to show `age` ticks after the effect started, or null when it has
 * not started or is over. It follows game ticks, so it holds still in a pause.
 */
export function fxFrame(sheet: FxSheet, age: number): number | null {
  if (age < 0 || age >= sheet.ticks) return null;
  return Math.floor((age * sheet.frames) / sheet.ticks);
}

/** How long the bolt from a hero to what its sprite-effect attack hit stays on screen, in game ticks. */
export const SHOT_BOLT_TICKS = 12;

/**
 * How visible that bolt is `age` ticks after the attack: full at once, then
 * fading out. It follows game ticks, so it holds still in a pause.
 */
export function shotBoltAlpha(age: number): number {
  if (age < 0 || age >= SHOT_BOLT_TICKS) return 0;
  return 1 - age / SHOT_BOLT_TICKS;
}

export function fxFrameName(name: string, index: number): string {
  return `${name} ${index}`;
}
