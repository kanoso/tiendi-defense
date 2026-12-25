import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startCloudSync, syncNow } from './cloudSync';
import { chosenTalents, serializeProgress, type Progress } from './progress';
import { loadProgress } from './storage';

let storage: Map<string, string>;
let answer: (sent: Progress) => unknown;

beforeEach(() => {
  storage = new Map([['tower-defense-heroes.player-code', 'KXT4-9QPM']]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) =>
    Response.json({ progress: answer((JSON.parse(String(init.body)) as { progress: Progress }).progress) }),
  );
  startCloudSync('http://test');
});

afterEach(() => vi.unstubAllGlobals());

const three = { normal: 3 } as const;
const talented = (chosen: string, at: number): Progress => ({
  version: 2,
  stars: { meadow: three, canyon: three, crossroads: three, swamp: three },
  heroRanks: { warrior: 3 },
  heroTalents: { warrior: { chosen, at } },
  endless: {},
});
const keep = (progress: Progress) => storage.set('tower-defense-heroes.progress', serializeProgress(progress));

describe('syncing with the server', () => {
  it('does not undo a talent changed while the server was answering', async () => {
    keep(talented('wall', 5));
    answer = (sent) => {
      keep(talented('thorns', 6));
      // Something from another device too, so there is an answer to keep.
      return { ...sent, stars: { ...sent.stars, fortress: three } };
    };
    expect(await syncNow()).toBe(true);
    expect(chosenTalents(loadProgress())).toEqual({ warrior: 'thorns' });
    expect(loadProgress().stars.fortress).toEqual(three);
  });

  it('keeps the talents a server from before them drops, and says nothing changed', async () => {
    keep(talented('wall', 5));
    answer = ({ heroTalents: _, ...old }) => old;
    expect(await syncNow()).toBe(false);
    expect(chosenTalents(loadProgress())).toEqual({ warrior: 'wall' });
  });

  it('says nothing changed when this device cannot keep it, or the menu would start over for ever', async () => {
    keep(talented('wall', 5));
    answer = () => talented('thorns', 9);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: (key: string) => storage.delete(key),
    });
    expect(await syncNow()).toBe(false);
    expect(chosenTalents(loadProgress())).toEqual({ warrior: 'wall' });
  });

  it('takes a later pick from another device, and says so', async () => {
    keep(talented('wall', 5));
    answer = () => talented('thorns', 9);
    expect(await syncNow()).toBe(true);
    expect(chosenTalents(loadProgress())).toEqual({ warrior: 'thorns' });
  });
});
