import { it } from 'vitest';
import { nestsOf, type Level } from '../src/core/simulation';
import { applyDifficulty, DIFFICULTIES } from '../src/data/difficulty';
import { asEndless } from '../src/data/endless';
import { MAPS } from '../src/data/maps';
import { MAX_HERO_RANK } from '../src/progress/progress';
import { applyHeroRanks } from '../src/progress/upgrades';
import { BEST, BRANCHES, MIXED_TOWERS, onLevel } from './botPlans';
import { play, type Bot } from './bots';

// Not a test: a report. Run with `npm run balance` after changing balance values
// to see how far scripted players get on every map. Nothing here can fail the build.

// Every map has eight open build slots, so the same build orders work on all of them (see `botPlans`).
const BASIC_TOWERS = [
  { slot: 1, tower: 'archery' },
  { slot: 2, tower: 'archery' },
  { slot: 0, tower: 'cannon' },
  { slot: 4, tower: 'archery' },
  { slot: 5, tower: 'archery' },
  { slot: 3, tower: 'cannon' },
  { slot: 6, tower: 'archery' },
  { slot: 7, tower: 'archery' },
];

/** The mix with the two special towers in it, on the maps that offer them: fire by the bends, seismic at the busiest spot. */
const SPECIAL_TOWERS = [
  { slot: 1, tower: 'archery' },
  { slot: 2, tower: 'archery' },
  { slot: 0, tower: 'fire' },
  { slot: 4, tower: 'arcane' },
  { slot: 5, tower: 'archery' },
  { slot: 3, tower: 'seismic' },
  { slot: 6, tower: 'arcane' },
  { slot: 7, tower: 'fire' },
];

/** One kind of tower on every slot: none should do better than a mix. */
const ALL_OF = (tower: string) => MIXED_TOWERS.map(({ slot }) => ({ slot, tower }));

const SPECIAL_BRANCHES = { ...BRANCHES, fire: 'lanzallamas', seismic: 'terremoto' };

const BOTS: Bot[] = [
  { name: 'does nothing', build: [], usesAbilities: false },
  { name: 'abilities only', build: [], usesAbilities: true },
  { name: 'basic towers only', build: BASIC_TOWERS, usesAbilities: false },
  { name: 'basic towers + abilities', build: BASIC_TOWERS, usesAbilities: true },
  { name: 'mixed towers + abilities', build: MIXED_TOWERS, usesAbilities: true },
  BEST,
];

/** Players for what only some maps have: a nest to send a hero to, and the special towers. */
const RAIDER: Bot = { ...BEST, name: 'the same, sending the archer to the nests', raid: { hero: 'archer', fromWave: 6 } };
const SPECIAL_BOTS: Bot[] = [
  { ...BEST, name: 'special towers in the mix', build: SPECIAL_TOWERS, branches: SPECIAL_BRANCHES },
  {
    ...BEST,
    name: 'special towers in the mix, the other branches',
    build: SPECIAL_TOWERS,
    branches: { ...BRANCHES, fire: 'brea', seismic: 'martillo' },
  },
  { ...BEST, name: 'fire on the first eight slots', build: ALL_OF('fire'), branches: SPECIAL_BRANCHES },
  { ...BEST, name: 'seismic on the first eight slots', build: ALL_OF('seismic'), branches: SPECIAL_BRANCHES },
];

const SEEDS = [3, 5, 11];

// `BALANCE_MAP=fallen_citadel npm run balance` reports on that map alone.
const ONLY = process.env.BALANCE_MAP;
const REPORTED = ONLY ? MAPS.filter((map) => map.id === ONLY) : MAPS;

it('prints how far each scripted player gets on each map', () => {
  const lines: string[] = [];
  for (const map of REPORTED) {
    lines.push('', `=== ${map.name} · ${map.level.waves.length} waves · seeds ${SEEDS.join(', ')}`);
    for (const bot of BOTS) lines.push(...report(map.level, bot));
    if (nestsOf(map.level).length > 0) lines.push(...report(map.level, RAIDER));
    if (map.level.specialTowers) for (const bot of SPECIAL_BOTS) lines.push(...report(map.level, bot));
  }
  // Difficulties and permanent hero ranks, measured with the strongest scripted
  // player on the first map and on the maps with branches, which are built
  // around the newer enemies and balanced on their own.
  const best = BEST;
  const maxRanks = Object.fromEntries(
    Object.keys(MAPS[0].level.heroTypes).map((type) => [type, MAX_HERO_RANK]),
  );
  const measured = [MAPS[0], ...MAPS.filter((map) => map.level.towerBranches === true)].filter((map) =>
    REPORTED.includes(map),
  );
  for (const map of measured) {
    for (const difficulty of DIFFICULTIES) {
      const level = applyDifficulty(map.level, difficulty.id);
      lines.push('', `=== ${map.name} · ${difficulty.name} · ${onLevel(level, best).name}`);
      lines.push(...report(level, { ...best, name: 'heroes without ranks' }));
      lines.push(...report(applyHeroRanks(level, maxRanks), { ...best, name: 'heroes at top rank' }));
      if (map.level.specialTowers) lines.push(...report(level, { ...SPECIAL_BOTS[0], name: 'special towers, heroes without ranks' }));
    }
  }
  // Endless mode has no victory: what matters is how long the best player lasts.
  for (const map of REPORTED) {
    lines.push('', `=== ${map.name} · endless · ${onLevel(map.level, best).name}`);
    for (const [label, level] of [
      ['heroes without ranks', asEndless(map.level, map.endlessExtras, map.endlessHpGrowth)],
      ['heroes at top rank', asEndless(applyHeroRanks(map.level, maxRanks), map.endlessExtras, map.endlessHpGrowth)],
    ] as const) {
      const runs = SEEDS.map((seed) => play(level, best, seed));
      lines.push(
        `  ${label.padEnd(22)}` +
          runs
            .map((run) => `wave ${run.wave}, ${run.score} pts, ${run.minutes.toFixed(1)} min`)
            .join('   |   '),
      );
    }
  }
  console.log(lines.join('\n'));
});

function report(level: Level, given: Bot): string[] {
  const bot = onLevel(level, given);
  const lines = ['', bot.name];
  for (const seed of SEEDS) {
    const result = play(level, bot, seed);
    const outcome = result.won ? 'WON ' : `lost on wave ${String(result.wave).padStart(2)}`;
    const leaks = Object.entries(result.leaks)
      .map(([type, count]) => `${count} ${type}`)
      .join(', ');
    lines.push(
      `  ${outcome.padEnd(15)} ${result.minutes.toFixed(1).padStart(4)} min  ` +
        `levels ${result.heroLevels.join('')}  lives ${result.livesByWave.join(',')}`,
      `  ${''.padEnd(15)} leaked: ${leaks || 'nothing'}  gold left ${result.goldLeft}` +
        (result.nestsDownOn.length > 0 ? `  nests down on wave ${result.nestsDownOn.join(', ')}` : ''),
    );
  }
  return lines;
}
