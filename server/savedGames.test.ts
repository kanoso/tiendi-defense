import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGame, step } from '../src/core/simulation';
import { emptyProgress } from '../src/progress/progress';
import { makeSavedGame, playerLevel, type SavedGame } from '../src/progress/savedGame';
import { createGameServer, type GameServer } from './gameServer';

// A game left between waves, kept with the player's account on a real server.

let server: GameServer;
let dataDir: string;
let code: string;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'tdh-saved-'));
  server = await createGameServer({ port: 0, autoClock: false, dataDir });
  const created = await api('/api/accounts', { method: 'POST', body: { progress: emptyProgress() } });
  code = ((await created.json()) as { code: string }).code;
});

afterEach(async () => {
  await server.close();
  await rm(dataDir, { recursive: true, force: true });
});

function api(route: string, init: { method?: string; auth?: string; body?: unknown } = {}): Promise<Response> {
  return fetch(`http://127.0.0.1:${server.port}${route}`, {
    method: init.method ?? 'GET',
    headers: {
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(init.auth ? { authorization: `Bearer ${init.auth}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

/** A real game after its first wave, saved at a given moment. */
function savedAt(when: string, gameId = 'game-1'): SavedGame {
  const level = playerLevel('meadow', 'normal', 'campaign', {});
  const game = createGame(level, 3);
  step(game, level, [{ type: 'startWave' }]);
  while (game.phase === 'wave') step(game, level);
  return { ...makeSavedGame({ gameId, mapId: 'meadow', difficulty: 'normal', mode: 'campaign', state: game }), savedAt: when };
}

async function stored(): Promise<SavedGame | null> {
  const response = await api('/api/saved-game', { auth: code });
  expect(response.status).toBe(200);
  return ((await response.json()) as { savedGame: SavedGame | null }).savedGame;
}

const HOUR_MS = 60 * 60_000;
/** A moment that many hours ago. */
const hoursAgo = (hours: number): string => new Date(Date.now() - hours * HOUR_MS).toISOString();

const put = (game: SavedGame): Promise<Response> => api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: game } });

/** The one file the account's saved game is kept in. */
async function storedFile(): Promise<string> {
  const files = await readdir(path.join(dataDir, 'saved'));
  expect(files).toHaveLength(1);
  return path.join(dataDir, 'saved', files[0]);
}

/** Leaves `text` where the account's saved game is kept, as another version of the server could have. */
async function leaveStored(text: string): Promise<string> {
  expect((await put(savedAt(hoursAgo(100), 'any'))).status).toBe(200);
  const file = await storedFile();
  await writeFile(file, text);
  return file;
}

describe('a stored game this version cannot read', () => {
  const ofLaterVersion = (when: string) => JSON.stringify({ ...savedAt(when, 'later'), mapId: 'a_map_of_tomorrow' });

  it('is not replaced by a game saved before it, and nobody is told theirs was kept', async () => {
    const text = ofLaterVersion(hoursAgo(1));
    const file = await leaveStored(text);
    const response = await put(savedAt(hoursAgo(2), 'old'));
    expect(response.status).toBe(200);
    expect(((await response.json()) as { savedGame: SavedGame | null }).savedGame).toBeNull();
    expect(await readFile(file, 'utf8')).toBe(text);
    expect(await stored()).toBeNull();
  });

  it('gives way to a game saved after it', async () => {
    await leaveStored(ofLaterVersion(hoursAgo(2)));
    const response = await put(savedAt(hoursAgo(1), 'new'));
    expect(((await response.json()) as { savedGame: SavedGame }).savedGame.gameId).toBe('new');
    expect((await stored())?.gameId).toBe('new');
  });

  it('is cleared once that game ends, and by no other', async () => {
    const file = await leaveStored(ofLaterVersion(hoursAgo(1)));
    await api('/api/saved-game?gameId=other', { method: 'DELETE', auth: code });
    expect(await readFile(file, 'utf8')).toContain('a_map_of_tomorrow');
    expect((await api('/api/saved-game?gameId=later', { method: 'DELETE', auth: code })).status).toBe(204);
    expect(await readdir(path.dirname(file))).toEqual([]);
    // With it gone, an older game is welcome again.
    await put(savedAt(hoursAgo(5), 'old'));
    expect((await stored())?.gameId).toBe('old');
  });

  it.each([
    ['cut short', '{"version":1,"savedAt":"20'],
    ['empty', ''],
    ['null', 'null'],
    ['a list', '[1,2]'],
    ['a word', '"game"'],
    ['without a date', '{"version":9,"gameId":"x"}'],
    ['with a date that is no date', '{"version":9,"savedAt":"yesterday"}'],
    ['with a date that is no text', '{"version":9,"savedAt":{"a":1}}'],
    // No clock is that far ahead: believing it would lock the account's save for good.
    ['from the far future', '{"version":9,"savedAt":"9999-01-01T00:00:00.000Z"}'],
  ])('never gets in the way when it is %s', async (_, text) => {
    await leaveStored(text);
    expect(await stored()).toBeNull();
    expect((await api('/api/saved-game?gameId=nothing', { method: 'DELETE', auth: code })).status).toBe(204);
    expect((await put(savedAt(hoursAgo(50), 'mine'))).status).toBe(200);
    expect((await stored())?.gameId).toBe('mine');
  });
});

describe('a game kept with the account', () => {
  it('there is none until one is saved', async () => {
    expect(await stored()).toBeNull();
  });

  it('is kept and handed back', async () => {
    const game = savedAt('2026-11-12T10:00:00.000Z');
    expect((await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: game } })).status).toBe(200);
    expect(await stored()).toEqual(game);
  });

  it('is only replaced by one saved later', async () => {
    const newer = savedAt('2026-11-12T10:00:00.000Z', 'new');
    const older = savedAt('2026-11-10T10:00:00.000Z', 'old');
    await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: newer } });
    const response = await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: older } });
    // The answer tells the device which one the account keeps.
    expect(((await response.json()) as { savedGame: SavedGame }).savedGame.gameId).toBe('new');
    expect((await stored())?.gameId).toBe('new');
  });

  it('is cleared when that same game ends, and not by the end of another one', async () => {
    await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: savedAt('2026-11-12T10:00:00.000Z', 'mine') } });
    expect((await api('/api/saved-game?gameId=other', { method: 'DELETE', auth: code })).status).toBe(204);
    expect((await stored())?.gameId).toBe('mine');
    expect((await api('/api/saved-game?gameId=mine', { method: 'DELETE', auth: code })).status).toBe(204);
    expect(await stored()).toBeNull();
  });

  it('refuses a game that cannot be played', async () => {
    const broken = savedAt('2026-11-12T10:00:00.000Z');
    (broken.state as unknown as { gold: string }).gold = 'lots';
    expect((await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: broken } })).status).toBe(400);
    expect(await stored()).toBeNull();
  });

  it('belongs to the account: no code, no game', async () => {
    expect((await api('/api/saved-game')).status).toBe(401);
    expect((await api('/api/saved-game', { auth: 'AAAA-BBBB' })).status).toBe(404);
  });

  it('does not touch the progress of the account, nor the progress touch it', async () => {
    await api('/api/saved-game', { method: 'PUT', auth: code, body: { savedGame: savedAt('2026-11-12T10:00:00.000Z') } });
    await api('/api/progress', { method: 'PUT', auth: code, body: { progress: emptyProgress() } });
    expect(await stored()).not.toBeNull();
  });
});
