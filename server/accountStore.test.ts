import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { emptyProgress, recordVictory } from '../src/progress/progress';
import { AccountStore } from './accounts';

// Saves to one account file while the same file is being read, or written by
// another store: on Windows the move into place used to fail with EPERM.

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'tdh-store-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const stray = async () => (await readdir(dir)).filter((name) => name.endsWith('.tmp'));

it('saves while requests keep reading the account', async () => {
  const store = new AccountStore(dir);
  const code = await store.create(emptyProgress());
  let reading = true;
  const reader = (async () => {
    while (reading) {
      await store.load(code);
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  })();
  try {
    for (let i = 0; i < 100; i++) await store.merge(code, recordVictory(emptyProgress(), 'meadow', 'normal', 2));
  } finally {
    reading = false;
    await reader;
  }
  expect((await store.load(code))?.progress).toEqual(recordVictory(emptyProgress(), 'meadow', 'normal', 2));
  expect(await stray()).toEqual([]);
}, 30_000);

it('never lets two stores on one folder share a temporary file', async () => {
  const code = await new AccountStore(dir).create(emptyProgress());
  const a = new AccountStore(dir);
  const b = new AccountStore(dir);
  await Promise.all(
    Array.from({ length: 100 }, (_, i) => (i % 2 ? a : b).merge(code, emptyProgress())),
  );
  expect(JSON.parse(await readFile(path.join(dir, (await readdir(dir))[0]), 'utf8'))).toHaveProperty('progress');
  expect(await stray()).toEqual([]);
});
