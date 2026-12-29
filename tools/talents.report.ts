import { it } from 'vitest';
import type { Level } from '../src/core/simulation';
import { applyDifficulty, findDifficulty } from '../src/data/difficulty';
import { asEndless } from '../src/data/endless';
import { MAPS } from '../src/data/maps';
import { TALENTS } from '../src/data/talents';
import { MAX_HERO_RANK } from '../src/progress/progress';
import { applyHeroRanks, applyHeroTalents } from '../src/progress/upgrades';
import { BEST, onLevel } from './botPlans';
import { play } from './bots';

// Not a test: a report on the hero talents, with the best scripted player and
// every hero at the top rank. `BALANCE_MAP=meadow npm run balance -- talents`
// reports on that map alone. Also from the environment:
// - `TALENTS_EACH=1` tries every talent by itself instead, after none at all.
// - `BALANCE_SEEDS=3,5,11` or `BALANCE_SEEDS=100-115` sets the seeds. Three are
//   too few to tell the two talents of a hero apart: use 16 for that.
// - `BALANCE_DIFFICULTY=inferno` plays the campaign at that difficulty, not on Hard.
// - `HARD_ONLY=1` leaves out the endless games, which take most of the time.

const SEEDS = seedsFrom(process.env.BALANCE_SEEDS ?? '3,5,11');
const DIFFICULTY = findDifficulty(process.env.BALANCE_DIFFICULTY ?? 'hard');
const HARD_ONLY = Boolean(process.env.HARD_ONLY);
const ONLY = process.env.BALANCE_MAP;
const heroes = Object.keys(TALENTS);
const maxRanks = Object.fromEntries(heroes.map((hero) => [hero, MAX_HERO_RANK]));
const setOf = (side: 0 | 1) => Object.fromEntries(heroes.map((hero) => [hero, TALENTS[hero][side].id]));

const SETS: [string, Record<string, string>][] = process.env.TALENTS_EACH
  ? [
      ['no talents', {}],
      ...heroes.flatMap((hero) => TALENTS[hero].map(({ id }): [string, Record<string, string>] => [id, { [hero]: id }])),
    ]
  : [
      ['no talents', {}],
      ['first of each', setOf(0)],
      ['second of each', setOf(1)],
    ];

/** `3,5,11`, `100-115` or a mix of both. */
function seedsFrom(text: string): number[] {
  return text.split(',').flatMap((part) => {
    const [first, last = first] = part.split('-').map(Number);
    if (!Number.isInteger(first) || !Number.isInteger(last) || last < first) throw new Error(`Seeds not understood: ${text}`);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  });
}

it('prints how far the best player gets with each set of talents', () => {
  const lines: string[] = [];
  for (const map of MAPS.filter(({ id }) => !ONLY || id === ONLY)) {
    lines.push('', `=== ${map.name} · seeds ${SEEDS.join(', ')} · ${DIFFICULTY.name}: lives left, or the wave it was lost on, and the mean lives${HARD_ONLY ? '' : ' · endless on Normal: wave (points)'}`);
    for (const [name, talents] of SETS) {
      const of = (level: Level): Level => applyHeroRanks(applyHeroTalents(level, talents), maxRanks);
      const hard = of(applyDifficulty(map.level, DIFFICULTY.id));
      const endless = asEndless(of(map.level), map.endlessExtras, map.endlessHpGrowth);
      const campaign = SEEDS.map((seed) => play(hard, onLevel(hard, BEST), seed));
      const lives = campaign.map((run) => (run.won ? run.livesByWave.at(-1)! : 0));
      const lost = campaign.filter((run) => !run.won).length;
      const lasting = (HARD_ONLY ? [] : SEEDS).map((seed) => play(endless, onLevel(endless, BEST), seed));
      lines.push(
        `  ${name.padEnd(16)}` +
          campaign.map((run) => (run.won ? `WON ${run.livesByWave.at(-1)}` : `lost ${run.wave}`).padEnd(8)).join(' ') +
          ` mean ${(lives.reduce((sum, left) => sum + left, 0) / lives.length).toFixed(1)}, lost ${lost}/${lives.length} | ` +
          lasting.map((run) => `${run.wave} (${run.score})`.padEnd(11)).join(' '),
      );
    }
  }
  console.log(lines.join('\n'));
});
