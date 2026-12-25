import { TICKS_PER_SECOND, type HeroType } from '../core/simulation';
import { sharedRules } from './rules';

/** What the player may pick for a hero at its top rank: one of two. */
export interface Talent {
  id: string;
  /** Shown to the player. */
  name: string;
  /** One short line about what it does, shown to the player. */
  blurb: string;
  /** The hero with the talent. Never touches the one it was given. */
  apply(hero: HeroType): HeroType;
}

// Balance values, like the ones in `rules.ts`. The game never asks which talent
// a hero has: it only reads the traits these give (see `HeroType`).

const WALL_BLOCKS = 3;
const THORNS_SHARE = 0.5;
const HAWK_EYE_REACH = 0.15;
const EMBER_SECONDS = 4;
const BLESSING_HASTE = 0.12;
const SECOND_LIFE_SHARE = 0.5;

/** As the player reads it. The space holds the number and its sign on one line. */
function percent(share: number): string {
  return `${Math.round(share * 100)}\u00a0%`;
}

/** The two talents of each hero type, in the order they are offered. The ids are kept in saves: they never change. */
export const TALENTS: Readonly<Record<string, readonly [Talent, Talent]>> = {
  warrior: [
    {
      id: 'wall',
      name: 'Muralla',
      blurb: `Frena a ${WALL_BLOCKS} enemigos a la vez en lugar de ${sharedRules.heroTypes.warrior.blockCount}.`,
      apply: (hero) => ({ ...hero, blockCount: WALL_BLOCKS }),
    },
    {
      id: 'thorns',
      name: 'Espinas',
      blurb: `Devuelve el ${percent(THORNS_SHARE)} de cada golpe. La resistencia mágica y los escudos lo reducen.`,
      apply: (hero) => ({ ...hero, thorns: THORNS_SHARE }),
    },
  ],
  archer: [
    {
      id: 'hawk_eye',
      name: 'Ojo de halcón',
      blurb: `Sus disparos llegan un ${percent(HAWK_EYE_REACH)} más lejos.`,
      apply: (hero) => ({ ...hero, range: Math.round(hero.range * (1 + HAWK_EYE_REACH)) }),
    },
    {
      id: 'piercing_arrow',
      name: 'Flecha perforante',
      blurb: 'Sus disparos ignoran la armadura.',
      apply: (hero) => ({ ...hero, armorPierce: 1 }),
    },
  ],
  mage: [
    {
      id: 'embers',
      name: 'Brasas',
      blurb: `El Meteoro deja el suelo ardiendo ${EMBER_SECONDS} segundos.`,
      apply: (hero) => withFirstAbility(hero, {
        zone: {
          durationTicks: EMBER_SECONDS * TICKS_PER_SECOND,
          intervalTicks: 30,
          slowFactor: 1,
          healAmount: 0,
          damage: 0,
          burn: { damage: 4, durationTicks: 2 * TICKS_PER_SECOND },
        },
      }),
    },
    {
      id: 'overload',
      name: 'Sobrecarga',
      blurb: 'Sus disparos saltan a un enemigo cercano más.',
      apply: (hero) => ({ ...hero, chainJumps: 1, chainRange: 100 }),
    },
  ],
  support: [
    {
      id: 'blessing',
      name: 'Bendición',
      blurb: `Las torres cercanas disparan un ${percent(BLESSING_HASTE)} más rápido mientras está en pie.`,
      apply: (hero) => ({ ...hero, blessing: { radius: 130, haste: BLESSING_HASTE } }),
    },
    {
      id: 'second_life',
      name: 'Segunda vida',
      blurb: `Los héroes caídos vuelven un ${percent(SECOND_LIFE_SHARE)} antes.`,
      apply: (hero) => ({ ...hero, fasterReturn: SECOND_LIFE_SHARE }),
    },
  ],
};

function withFirstAbility(hero: HeroType, change: Partial<HeroType['abilities'][number]>): HeroType {
  return { ...hero, abilities: hero.abilities.map((ability, index) => (index === 0 ? { ...ability, ...change } : ability)) };
}

/** A talent of that hero, or null when it has none by that id. Safe with anything read from a save. */
export function findTalent(heroType: string, id: string): Talent | null {
  if (!Object.hasOwn(TALENTS, heroType)) return null;
  return TALENTS[heroType].find((talent) => talent.id === id) ?? null;
}
