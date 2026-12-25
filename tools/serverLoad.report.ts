import { expect, it } from 'vitest';
import { createGame, isOver, step, STEP_MS } from '../src/core/simulation';
import { coopLevel } from '../src/net/coopLevel';
import { MAX_PLAYERS, TURN_TICKS } from '../src/net/protocol';
import { decide, type Bot } from './bots';

// A measurement with a generous ceiling, kept out of `npm test` because it
// plays whole late waves. Run with `npm run balance` (or
// `npx vitest run --config vitest.balance.config.ts tools/serverLoad.report.ts`)
// to see what the heaviest campaign waves cost the co-op server, which runs
// this same simulation in Node, TURN_TICKS ticks per 50 ms turn. It fails if
// the worst turn takes more than WORST_TURN_CEILING_MS.

/**
 * The most a 3-tick turn may take, in ms, of the 50 ms it lasts: far above
 * what a turn costs today (under 6 ms), so only a real slowdown trips it,
 * not a busy machine.
 */
const WORST_TURN_CEILING_MS = 15;

/** The heaviest late waves of the biggest maps: the most enemies at once. */
const MEASURED = [
  { map: 'fallen_citadel', firstWave: 40, lastWave: 45 },
  { map: 'cursed_dunes', firstWave: 41, lastWave: 46 },
  { map: 'withered_woods', firstWave: 43, lastWave: 48 },
  { map: 'abyss_heart', firstWave: 44, lastWave: 50 },
] as const;

const bot: Bot = {
  name: 'full build',
  usesAbilities: true,
  build: [
    { slot: 1, tower: 'archery' },
    { slot: 2, tower: 'archery' },
    { slot: 0, tower: 'cannon' },
    { slot: 4, tower: 'arcane' },
    { slot: 5, tower: 'archery' },
    { slot: 3, tower: 'ice' },
    { slot: 6, tower: 'arcane' },
    { slot: 7, tower: 'archery' },
  ],
  branches: { archery: 'lluvia', cannon: 'bombarda', ice: 'escarcha', arcane: 'rayo' },
  extraSpots: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((slot, index) => ({
    slot,
    tower: ['archery', 'cannon', 'arcane', 'ice'][index % 4],
  })),
};

/** The same build with the towers some maps add, which burn and shake crowds. */
const specialBot: Bot = {
  ...bot,
  name: 'full build, special towers',
  build: bot.build.map((entry) =>
    entry.slot === 1 || entry.slot === 4
      ? { ...entry, tower: 'fire' }
      : entry.slot === 0 || entry.slot === 7
        ? { ...entry, tower: 'seismic' }
        : entry,
  ),
  branches: { ...bot.branches, fire: 'lanzallamas', seismic: 'terremoto' },
};

it.each(MEASURED)('prints what the late waves of $map cost the co-op server', ({ map, firstWave, lastWave }) => {
  // Hard, with a full room: the most health the server ever simulates.
  const level = coopLevel(map, 'hard', MAX_PLAYERS);
  const game = createGame(level, 5);
  // As if the first waves had been played well: plenty of gold to build and
  // upgrade everything, and lives enough to see every late wave through.
  game.waveIndex = firstWave - 1;
  game.gold = 1_000_000;
  game.lives = Number.MAX_SAFE_INTEGER;

  const costs: number[] = [];
  let turn = 0;
  let worstTurn = 0;
  let mostEnemies = 0;
  while (!isOver(game) && game.waveIndex < lastWave) {
    const commands = decide(game, level, level.specialTowers?.includes('fire') ? specialBot : bot);
    const before = performance.now();
    step(game, level, commands);
    const cost = performance.now() - before;
    if (game.phase === 'wave') {
      costs.push(cost);
      turn += cost;
      if (costs.length % TURN_TICKS === 0) {
        worstTurn = Math.max(worstTurn, turn);
        turn = 0;
      }
      mostEnemies = Math.max(mostEnemies, game.enemies.length);
    }
  }

  const sorted = [...costs].sort((a, b) => a - b);
  const average = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
  const at = (fraction: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))];
  console.log(
    [
      '',
      `=== Server load: ${map}, waves ${firstWave}-${lastWave}, hard, ${MAX_PLAYERS} players`,
      `  ${costs.length} ticks in waves, up to ${mostEnemies} enemies`,
      `  per tick: average ${average.toFixed(3)} ms, 99th percentile ${at(0.99).toFixed(3)} ms, ` +
        `worst ${sorted[sorted.length - 1].toFixed(2)} ms (${((average / STEP_MS) * 100).toFixed(1)} % of a tick)`,
      `  per ${TURN_TICKS}-tick turn: worst ${worstTurn.toFixed(2)} ms of the 50 ms a turn lasts`,
    ].join('\n'),
  );
  expect(worstTurn).toBeLessThan(WORST_TURN_CEILING_MS);
});
