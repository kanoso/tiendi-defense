import { findTalent } from '../data/talents';
import { availableStars, heroRank, heroTalent, MAX_HERO_RANK, TALENT_COST, type Progress } from '../progress/progress';

/**
 * Where a hero stands with its talents: below the rank they take, short of
 * stars, ready to unlock, unlocked without a pick, or with one picked.
 */
export type TalentState = 'rank' | 'stars' | 'unlock' | 'choose' | 'chosen';

export interface TalentStatus {
  state: TalentState;
  /** On the hero's card in the menu, where there is room for little. */
  line: string;
  /** On the card's button that opens the talents. */
  button: string;
  /** What to do next, over the two talents. */
  hint: string;
}

export function talentStatus(progress: Progress, heroType: string): TalentStatus {
  const rank = heroRank(progress, heroType);
  if (rank < MAX_HERO_RANK) {
    return {
      state: 'rank',
      line: `Talento: desde rango ${MAX_HERO_RANK}`,
      button: 'Talentos',
      hint: `Hace falta el rango ${MAX_HERO_RANK}. Ahora tiene el rango ${rank}.`,
    };
  }
  const talent = heroTalent(progress, heroType);
  if (!talent) {
    const missing = TALENT_COST - availableStars(progress);
    return {
      state: missing > 0 ? 'stars' : 'unlock',
      line: `Talento: ${TALENT_COST} ★`,
      button: `Talentos · ${TALENT_COST} ★`,
      hint:
        missing > 0
          ? `Desbloquearlos cuesta ${TALENT_COST} estrellas: ${missing === 1 ? 'falta' : 'faltan'} ${missing}.`
          : 'Se desbloquean los dos a la vez, y después se elige uno.',
    };
  }
  const chosen = talent.chosen === null ? null : findTalent(heroType, talent.chosen);
  if (!chosen) return { state: 'choose', line: 'Talento: sin elegir', button: 'Elegir talento', hint: 'Elige uno. Cambiarlo entre partidas es gratis.' };
  return { state: 'chosen', line: chosen.name, button: 'Cambiar talento', hint: 'Cambiarlo entre partidas es gratis.' };
}
