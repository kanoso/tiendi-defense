import { TICKS_PER_SECOND, type HeroType } from '../core/simulation';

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

/** The two talents of each hero type, in the order they are offered. The ids are kept in saves: they never change. */
export const TALENTS: Readonly<Record<string, readonly [Talent, Talent]>> = {
  warrior: [
    {
      id: 'wall',
      name: 'Muralla',
      blurb: 'Frena a 3 enemigos a la vez en lugar de 2.',
      apply: (hero) => ({ ...hero, blockCount: 3 }),
    },
    {
      id: 'thorns',
      name: 'Espinas',
      blurb: 'Quien lo golpea recibe la mitad de ese daño.',
      apply: (hero) => ({ ...hero, thorns: 0.5 }),
    },
  ],
  archer: [
    {
      id: 'hawk_eye',
      name: 'Ojo de halcón',
      blurb: 'Sus disparos llegan un 15\u00a0% más lejos.',
      apply: (hero) => ({ ...hero, range: Math.round(hero.range * 1.15) }),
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
      blurb: 'El Meteoro deja el suelo ardiendo 4 segundos.',
      apply: (hero) => withFirstAbility(hero, {
        zone: {
          durationTicks: 4 * TICKS_PER_SECOND,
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
      blurb: 'Las torres cercanas disparan un 12\u00a0% más rápido mientras está en pie.',
      apply: (hero) => ({ ...hero, blessing: { radius: 130, haste: 0.12 } }),
    },
    {
      id: 'second_life',
      name: 'Segunda vida',
      blurb: 'Los héroes caídos vuelven en la mitad del tiempo.',
      apply: (hero) => ({ ...hero, fasterReturn: 0.5 }),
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
