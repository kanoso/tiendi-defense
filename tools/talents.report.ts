import { it } from 'vitest';
import type { Level } from '../src/core/simulation';
import { applyDifficulty } from '../src/data/difficulty';
import { asEndless } from '../src/data/endless';
import { MAPS } from '../src/data/maps';
import { TALENTS } from '../src/data/talents';
import { MAX_HERO_RANK } from '../src/progress/progress';
import { applyHeroRanks, applyHeroTalents } from '../src/progress/upgrades';
import { BEST, onLevel } from './botPlans';
import { play } from './bots';

// Not a test: a report on the hero talents, with the best scripted player and
// every hero at the top rank. `BALANCE_MAP=meadow npm run balance -- talents`
// reports on that map alone; `TALENTS_EACH=1` tries every talent by itself instead.

const SEEDS = [3, 5, 11];
const ONLY = process.env.BALANCE_MAP;
const heroes = Object.keys(TALENTS);
const maxRanks = Object.fromEntries(heroes.map((hero) => [hero, MAX_HERO_RANK]));
const setOf = (side: 0 | 1) => Object.fromEntries(heroes.map((hero) => [hero, TALENTS[hero][side].id]));

const SETS: [string, Record<string, string>][] = process.env.TALENTS_EACH
  ? heroes.flatMap((hero) => TALENTS[hero].map(({ id }): [string, Record<string, string>] => [id, { [hero]: id }]))
  : [
      ['no talents', {}],
      ['first of each', setOf(0)],
      ['second of each', setOf(1)],
    ];

it('prints how far the best player gets with each set of talents', () => {
  const lines: string[] = [];
  for (const map of MAPS.filter(({ id }) => !ONLY || id === ONLY)) {
    lines.push('', `=== ${map.name} · seeds ${SEEDS.join(', ')} · Hard: lives left, or the wave it was lost on · endless on Normal: wave (points)`);
    for (const [name, talents] of SETS) {
      const of = (level: Level): Level => applyHeroRanks(applyHeroTalents(level, talents), maxRanks);
      const hard = of(applyDifficulty(map.level, 'hard'));
      const endless = asEndless(of(map.level), map.endlessExtras, map.endlessHpGrowth);
      const campaign = SEEDS.map((seed) => play(hard, onLevel(hard, BEST), seed));
      const lasting = SEEDS.map((seed) => play(endless, onLevel(endless, BEST), seed));
      lines.push(
        `  ${name.padEnd(16)}` +
          campaign.map((run) => (run.won ? `WON ${run.livesByWave.at(-1)}` : `lost ${run.wave}`).padEnd(8)).join(' ') +
          ' | ' +
          lasting.map((run) => `${run.wave} (${run.score})`.padEnd(11)).join(' '),
      );
    }
  }
  console.log(lines.join('\n'));
});
