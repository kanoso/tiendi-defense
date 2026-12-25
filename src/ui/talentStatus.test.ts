import { describe, expect, it } from 'vitest';
import { chooseTalent, emptyProgress, recordVictory, unlockTalents, type Progress } from '../progress/progress';
import { talentStatus } from './talentStatus';

const withStars = (maps: number, rank: number): Progress => ({
  ...['meadow', 'canyon', 'crossroads', 'swamp', 'fortress'].slice(0, maps).reduce((so, map) => recordVictory(so, map, 'normal', 3), emptyProgress()),
  heroRanks: rank > 0 ? { warrior: rank } : {},
});

describe('what the menu says about the talents of a hero', () => {
  it('below rank 3: that it takes rank 3, stars or not', () => {
    expect(talentStatus(withStars(5, 0), 'warrior')).toEqual({
      state: 'rank',
      line: 'Talento: desde rango 3',
      button: 'Talentos',
      hint: 'Hace falta el rango 3. Ahora tiene el rango 0.',
    });
    expect(talentStatus(withStars(5, 2), 'warrior').hint).toContain('rango 2');
  });

  it('at rank 3 without the stars: how many are missing', () => {
    expect(talentStatus(withStars(2, 3), 'warrior')).toMatchObject({
      state: 'stars',
      line: 'Talento: 6 ★',
      button: 'Talentos · 6 ★',
      hint: 'Desbloquearlos cuesta 6 estrellas: faltan 6.',
    });
    const one = recordVictory(recordVictory(withStars(3, 3), 'swamp', 'hard', 1), 'swamp', 'easy', 1);
    expect(talentStatus(one, 'warrior').hint).toBe('Desbloquearlos cuesta 6 estrellas: falta 1.');
  });

  it('with the stars: that they can be unlocked', () => {
    expect(talentStatus(withStars(4, 3), 'warrior')).toMatchObject({ state: 'unlock', button: 'Talentos · 6 ★' });
  });

  it('unlocked: to pick one, and then which one it is', () => {
    const unlocked = unlockTalents(withStars(4, 3), 'warrior', 1);
    expect(talentStatus(unlocked, 'warrior')).toMatchObject({ state: 'choose', line: 'Talento: sin elegir', button: 'Elegir talento' });
    expect(talentStatus(chooseTalent(unlocked, 'warrior', 'thorns', 2), 'warrior')).toMatchObject({
      state: 'chosen',
      line: 'Espinas',
      button: 'Cambiar talento',
    });
  });
});
