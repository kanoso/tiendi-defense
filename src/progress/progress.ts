import { DIFFICULTY_IDS, type DifficultyId } from '../data/difficulty';
import { findTalent, TALENTS } from '../data/talents';

// What the player keeps between games. Pure data and rules; the browser storage
// lives in `storage.ts`.

const VERSION = 2;
const MAX_STARS = 3;

/** Highest permanent rank a hero can reach. Rank n costs n stars. */
export const MAX_HERO_RANK = 3;

/** Stars it takes to unlock the talents of a hero at the top rank, once for both. */
export const TALENT_COST = 6;

/** The latest time a pick may say it was made: the last a date can hold. */
export const MAX_TALENT_TIME = 8_640_000_000_000_000;

export interface Progress {
  version: number;
  /** Best stars earned on each map, by map id and then by difficulty. */
  stars: Record<string, Partial<Record<DifficultyId, number>>>;
  /** Permanent rank bought for each hero type. A hero without an entry has none. */
  heroRanks: Record<string, number>;
  /** The talents of each hero type that unlocked them. One without an entry has not. */
  heroTalents: Record<string, HeroTalent>;
  /** Best endless game on each map, by map id and then by difficulty. */
  endless: Record<string, Partial<Record<DifficultyId, EndlessRecord>>>;
}

export interface HeroTalent {
  /** Id of the one picked (see `TALENTS`), or null until the player does. */
  chosen: string | null;
  /** When that was, in ms: between two devices, the later pick is the one kept (see `compareTalents`). */
  at: number;
}

export interface EndlessRecord {
  score: number;
  /** Wave the game ended on, counting from one. */
  wave: number;
}

export function emptyProgress(): Progress {
  return { version: VERSION, stars: {}, heroRanks: {}, heroTalents: {}, endless: {} };
}

/** Stars for a victory: three for a near-perfect defence, two for keeping half, one otherwise. */
export function starsFor(livesLeft: number, startingLives: number): number {
  const kept = livesLeft / startingLives;
  if (kept >= 0.9) return 3;
  if (kept >= 0.5) return 2;
  return 1;
}

// --- stars ---------------------------------------------------------------

export function starsOn(progress: Progress, mapId: string, difficulty: DifficultyId): number {
  return progress.stars[mapId]?.[difficulty] ?? 0;
}

/** The best result on a map at any difficulty. Zero when it was never won. */
export function bestStars(progress: Progress, mapId: string): number {
  return Math.max(0, ...Object.values(progress.stars[mapId] ?? {}));
}

/** Returns the progress after a victory. A worse result never replaces a better one. */
export function recordVictory(
  progress: Progress,
  mapId: string,
  difficulty: DifficultyId,
  stars: number,
): Progress {
  const best = Math.max(starsOn(progress, mapId, difficulty), stars);
  return {
    ...progress,
    stars: { ...progress.stars, [mapId]: { ...progress.stars[mapId], [difficulty]: best } },
  };
}

/** Every star earned, on every map and difficulty. */
export function totalStars(progress: Progress): number {
  return Object.values(progress.stars)
    .flatMap((byDifficulty) => Object.values(byDifficulty))
    .reduce((sum, stars) => sum + stars, 0);
}

/**
 * `mapIds` is the order maps are played in. A map opens when the one before it
 * is won, and stays open for whoever already won it or has an endless record
 * on it: maps added in between later never close it again.
 */
export function isUnlocked(progress: Progress, mapIds: readonly string[], mapId: string): boolean {
  const index = mapIds.indexOf(mapId);
  if (index === -1) return false;
  if (index === 0 || bestStars(progress, mapIds[index - 1]) > 0) return true;
  return bestStars(progress, mapId) > 0 || Object.keys(progress.endless[mapId] ?? {}).length > 0;
}

// --- hero ranks ----------------------------------------------------------

export function heroRank(progress: Progress, heroType: string): number {
  return progress.heroRanks[heroType] ?? 0;
}

/** Stars a rank costs in total: 1 + 2 + … + rank. */
function costOfRank(rank: number): number {
  return (rank * (rank + 1)) / 2;
}

function spentStars(progress: Progress): number {
  const onRanks = Object.values(progress.heroRanks).reduce((sum, rank) => sum + costOfRank(rank), 0);
  return onRanks + Object.keys(progress.heroTalents).length * TALENT_COST;
}

/** Stars earned and not yet spent on hero ranks and talents. */
export function availableStars(progress: Progress): number {
  return totalStars(progress) - spentStars(progress);
}

/** Stars the hero's next rank costs, or null when it is at the top. */
export function nextRankCost(progress: Progress, heroType: string): number | null {
  const next = heroRank(progress, heroType) + 1;
  return next > MAX_HERO_RANK ? null : next;
}

/** Returns the progress after buying the hero's next rank, or unchanged if it cannot be bought. */
export function buyHeroRank(progress: Progress, heroType: string): Progress {
  const cost = nextRankCost(progress, heroType);
  if (cost === null || cost > availableStars(progress)) return progress;
  return {
    ...progress,
    heroRanks: { ...progress.heroRanks, [heroType]: heroRank(progress, heroType) + 1 },
  };
}

// --- hero talents --------------------------------------------------------

/** The hero's talents, or null while they are locked. */
export function heroTalent(progress: Progress, heroType: string): HeroTalent | null {
  return Object.hasOwn(progress.heroTalents, heroType) ? progress.heroTalents[heroType] : null;
}

/** The talent each hero plays with, by hero type. Those without one are missing. */
export function chosenTalents(progress: Progress): Record<string, string> {
  return Object.fromEntries(
    Object.entries(progress.heroTalents).flatMap(([heroType, { chosen }]) => (chosen === null ? [] : [[heroType, chosen]])),
  );
}

/** Returns the progress after paying for the hero's two talents, or unchanged if that cannot be done. */
export function unlockTalents(progress: Progress, heroType: string, now: number): Progress {
  if (!Object.hasOwn(TALENTS, heroType) || heroTalent(progress, heroType)) return progress;
  if (heroRank(progress, heroType) < MAX_HERO_RANK || availableStars(progress) < TALENT_COST) return progress;
  return withTalent(progress, heroType, { chosen: null, at: now });
}

/** Returns the progress after picking one of the hero's unlocked talents, for free, or unchanged if it cannot be. */
export function chooseTalent(progress: Progress, heroType: string, id: string, now: number): Progress {
  const current = heroTalent(progress, heroType);
  if (!current || current.chosen === id || !findTalent(heroType, id)) return progress;
  // Always later than the pick it replaces, whatever the clock of this device says.
  return withTalent(progress, heroType, { chosen: id, at: Math.min(MAX_TALENT_TIME, Math.max(now, current.at + 1)) });
}

function withTalent(progress: Progress, heroType: string, talent: HeroTalent): Progress {
  return { ...progress, heroTalents: { ...progress.heroTalents, [heroType]: talent } };
}

/**
 * Which of two to keep, as in a sort: below zero for `x`. One picked comes before
 * one only unlocked, whenever that was, and then the later.
 */
export function compareTalents(x: HeroTalent, y: HeroTalent): number {
  return Number(x.chosen === null) - Number(y.chosen === null) || y.at - x.at;
}

/**
 * The progress with those talents that its ranks allow and its stars still pay
 * for, in the order of `compareTalents` (by hero on a tie). Ranks are never
 * given up for them.
 */
export function withPaidTalents(progress: Progress, talents: Readonly<Record<string, HeroTalent>>): Progress {
  const bestFirst = Object.keys(talents)
    .filter((heroType) => heroRank(progress, heroType) >= MAX_HERO_RANK)
    .sort((a, b) => compareTalents(talents[a], talents[b]) || (a < b ? -1 : 1));
  const paid = bestFirst.slice(0, Math.max(0, Math.floor(availableStars({ ...progress, heroTalents: {} }) / TALENT_COST)));
  return { ...progress, heroTalents: Object.fromEntries(paid.map((heroType) => [heroType, talents[heroType]])) };
}

// --- endless mode --------------------------------------------------------

/** The best endless game on a map at a difficulty, or null if none was played. */
export function endlessBest(
  progress: Progress,
  mapId: string,
  difficulty: DifficultyId,
): EndlessRecord | null {
  return progress.endless[mapId]?.[difficulty] ?? null;
}

/** Returns the progress after an endless game. Only a higher score replaces the record. */
export function recordEndless(
  progress: Progress,
  mapId: string,
  difficulty: DifficultyId,
  result: EndlessRecord,
): Progress {
  const best = endlessBest(progress, mapId, difficulty);
  if (best !== null && best.score >= result.score) return progress;
  return {
    ...progress,
    endless: {
      ...progress.endless,
      [mapId]: { ...progress.endless[mapId], [difficulty]: { ...result } },
    },
  };
}

// --- saving --------------------------------------------------------------

export function serializeProgress(progress: Progress): string {
  return JSON.stringify(progress);
}

/**
 * Reads saved progress. Saved text can be missing, edited by hand or left by an
 * older version, so anything unexpected is dropped rather than trusted.
 *
 * With `mapIds`, stars and records on any other map are dropped too, before the
 * ranks and talents they would pay for are checked.
 */
export function parseProgress(saved: string | null, mapIds?: readonly string[]): Progress {
  if (saved === null) return emptyProgress();
  let data: unknown;
  try {
    data = JSON.parse(saved);
  } catch {
    return emptyProgress();
  }
  if (!isRecord(data) || !isRecord(data.stars)) return emptyProgress();

  const progress = emptyProgress();
  const isKnown = (mapId: string): boolean => mapIds?.includes(mapId) ?? true;
  if (data.version === 1) {
    // Version 1 had no difficulties: one star count per map, all played on normal.
    for (const [mapId, stars] of Object.entries(data.stars)) {
      if (isKnown(mapId) && isWholeNumberIn(stars, 1, MAX_STARS)) progress.stars[mapId] = { normal: stars };
    }
    return progress;
  }
  if (data.version !== VERSION) return emptyProgress();

  for (const [mapId, byDifficulty] of Object.entries(data.stars)) {
    if (!isKnown(mapId) || !isRecord(byDifficulty)) continue;
    for (const difficulty of DIFFICULTY_IDS) {
      const stars = byDifficulty[difficulty];
      if (!isWholeNumberIn(stars, 1, MAX_STARS)) continue;
      progress.stars[mapId] = { ...progress.stars[mapId], [difficulty]: stars };
    }
  }
  if (isRecord(data.heroRanks)) {
    for (const [heroType, rank] of Object.entries(data.heroRanks)) {
      if (isWholeNumberIn(rank, 1, MAX_HERO_RANK)) progress.heroRanks[heroType] = rank;
    }
  }
  // Saves made before endless mode have no records; that is fine.
  if (isRecord(data.endless)) {
    for (const [mapId, byDifficulty] of Object.entries(data.endless)) {
      if (!isKnown(mapId) || !isRecord(byDifficulty)) continue;
      for (const difficulty of DIFFICULTY_IDS) {
        const record = byDifficulty[difficulty];
        if (!isRecord(record)) continue;
        const { score, wave } = record;
        if (!isWholeNumberIn(score, 0, Number.MAX_SAFE_INTEGER)) continue;
        if (!isWholeNumberIn(wave, 1, Number.MAX_SAFE_INTEGER)) continue;
        progress.endless[mapId] = { ...progress.endless[mapId], [difficulty]: { score, wave } };
      }
    }
  }
  // Ranks the stars cannot pay for mean the save was tampered with or damaged.
  if (availableStars(progress) < 0) progress.heroRanks = {};
  return withPaidTalents(progress, parseTalents(data.heroTalents));
}

/** The talents a save lists that exist. Saves from before them, or from a version that does not know them, have none. */
function parseTalents(raw: unknown): Record<string, HeroTalent> {
  const talents: Record<string, HeroTalent> = {};
  if (!isRecord(raw)) return talents;
  for (const heroType of Object.keys(TALENTS)) {
    const talent = Object.hasOwn(raw, heroType) ? raw[heroType] : null;
    if (!isRecord(talent)) continue;
    const { chosen, at } = talent;
    if (chosen !== null && (typeof chosen !== 'string' || !findTalent(heroType, chosen))) continue;
    talents[heroType] = { chosen, at: isWholeNumberIn(at, 0, MAX_TALENT_TIME) ? at : 0 };
  }
  return talents;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWholeNumberIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
