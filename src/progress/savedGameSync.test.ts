import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../core/simulation';
import { makeSavedGame, playerLevel, type SavedGame } from './savedGame';

const cloud = {
  loadSavedGame: vi.fn<() => Promise<SavedGame | null>>(),
  putSavedGame: vi.fn<(game: SavedGame) => Promise<SavedGame | null>>(),
  clearSavedGame: vi.fn<(gameId: string) => Promise<void>>(),
};
vi.mock('./cloudSync', () => ({ progressCloud: () => cloud }));

const { latestSavedGame, localSavedGame } = await import('./savedGameSync');

const KEY = 'tower-defense-heroes.saved-game';
let storage: Map<string, string>;

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  cloud.putSavedGame.mockResolvedValue(null);
  cloud.clearSavedGame.mockResolvedValue();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function meadowGame(savedAt: string): SavedGame {
  const level = playerLevel('meadow', 'normal', 'campaign', {});
  const saved = makeSavedGame({
    gameId: `game-${savedAt}`,
    mapId: 'meadow',
    difficulty: 'normal',
    mode: 'campaign',
    // As if the first wave were over: only games between waves are kept.
    state: { ...createGame(level, 7), waveIndex: 1 },
  });
  return { ...saved, savedAt };
}

/** A game saved by a later version of the game, on a map this one lacks. */
function futureGame(savedAt: string): string {
  return JSON.stringify({ ...meadowGame(savedAt), mapId: 'volcano', gameId: 'future' });
}

describe('the game to continue', () => {
  it('keeps the account game on this device when it is the newer one', async () => {
    const remote = meadowGame('2026-12-02T10:00:00.000Z');
    storage.set(KEY, JSON.stringify(meadowGame('2026-12-01T10:00:00.000Z')));
    cloud.loadSavedGame.mockResolvedValue(remote);
    expect(await latestSavedGame()).toEqual(remote);
    expect(localSavedGame()).toEqual(remote);
  });

  it('does not write an older account game over a newer one it cannot read', async () => {
    // A newer version of the game left this save; reloading it must still find it.
    const future = futureGame('2026-12-05T10:00:00.000Z');
    storage.set(KEY, future);
    cloud.loadSavedGame.mockResolvedValue(meadowGame('2026-12-01T10:00:00.000Z'));
    await latestSavedGame();
    expect(storage.get(KEY)).toBe(future);
  });

  it('replaces an unreadable save that is older than the account game', async () => {
    const remote = meadowGame('2026-12-05T10:00:00.000Z');
    storage.set(KEY, futureGame('2026-12-01T10:00:00.000Z'));
    cloud.loadSavedGame.mockResolvedValue(remote);
    await latestSavedGame();
    expect(localSavedGame()).toEqual(remote);
  });

  it('never tells the account to forget a game because it could not read one', async () => {
    storage.set(KEY, futureGame('2026-12-05T10:00:00.000Z'));
    cloud.loadSavedGame.mockResolvedValue(null);
    expect(await latestSavedGame()).toBeNull();
    expect(cloud.clearSavedGame).not.toHaveBeenCalled();
    expect(cloud.putSavedGame).not.toHaveBeenCalled();
  });
});
