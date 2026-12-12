import { mkdtemp, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isWindowsBusyError,
  readFileInTurn,
  RENAME_RETRY_DELAYS_MS,
  writeFileAtomic,
  type AtomicWriteDeps,
} from './atomicWrite';

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'tdh-atomic-'));
  file = path.join(dir, 'account.json');
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const busy = (code: string) => Object.assign(new Error(`${code}: operation not permitted, rename`), { code });

/** A rename that fails with `errors`, one per call, then renames for real. */
function failingRename(errors: Error[]): AtomicWriteDeps['rename'] & { calls: number } {
  const fake = async (from: string, to: string) => {
    fake.calls++;
    const error = errors.shift();
    if (error) throw error;
    await rename(from, to);
  };
  fake.calls = 0;
  return fake;
}

const noSleep = async () => {};
const windowsLike = { sleep: noSleep, retryable: isWindowsBusyError };

async function strayFiles(): Promise<string[]> {
  return (await readdir(dir)).filter((name) => name !== 'account.json');
}

describe('isWindowsBusyError', () => {
  it('knows the errors of a target open somewhere else', () => {
    for (const code of ['EPERM', 'EBUSY', 'EACCES']) expect(isWindowsBusyError(busy(code))).toBe(true);
    for (const code of ['ENOENT', 'ENOSPC', 'EISDIR']) expect(isWindowsBusyError(busy(code))).toBe(false);
    expect(isWindowsBusyError(new Error('no code'))).toBe(false);
    expect(isWindowsBusyError(null)).toBe(false);
  });
});

describe('writeFileAtomic retries', () => {
  it.each(['EPERM', 'EBUSY', 'EACCES'])('tries the move again after %s and keeps the data', async (code) => {
    const fake = failingRename([busy(code), busy(code)]);
    await writeFileAtomic(file, '{"saved":true}', { ...windowsLike, rename: fake });
    expect(fake.calls).toBe(3);
    expect(await readFile(file, 'utf8')).toBe('{"saved":true}');
    expect(await strayFiles()).toEqual([]);
  });

  it('waits a little longer before each try, for a bounded time', async () => {
    const waits: number[] = [];
    const fake = failingRename([busy('EPERM'), busy('EBUSY'), busy('EACCES')]);
    await writeFileAtomic(file, 'x', { ...windowsLike, rename: fake, sleep: async (ms) => void waits.push(ms) });
    expect(waits).toEqual(RENAME_RETRY_DELAYS_MS.slice(0, 3));
    const total = RENAME_RETRY_DELAYS_MS.reduce((sum, ms) => sum + ms, 0);
    expect(total).toBeLessThan(1000);
  });

  it('gives up after the last try, keeping the previous file whole and no temporary file', async () => {
    await writeFile(file, 'previous');
    const fake = failingRename(Array.from({ length: 20 }, () => busy('EPERM')));
    await expect(writeFileAtomic(file, 'new', { ...windowsLike, rename: fake })).rejects.toMatchObject({ code: 'EPERM' });
    expect(fake.calls).toBe(RENAME_RETRY_DELAYS_MS.length + 1);
    expect(await readFile(file, 'utf8')).toBe('previous');
    expect(await strayFiles()).toEqual([]);
  });

  it('does not try again an error that is not a busy target', async () => {
    const fake = failingRename([busy('ENOSPC')]);
    await expect(writeFileAtomic(file, 'x', { ...windowsLike, rename: fake })).rejects.toMatchObject({ code: 'ENOSPC' });
    expect(fake.calls).toBe(1);
    expect(await strayFiles()).toEqual([]);
  });

  it('does not try anything again where the busy errors are real (not Windows)', async () => {
    const fake = failingRename([busy('EACCES')]);
    await expect(
      writeFileAtomic(file, 'x', { sleep: noSleep, retryable: () => false, rename: fake }),
    ).rejects.toMatchObject({ code: 'EACCES' });
    expect(fake.calls).toBe(1);
  });

  it.runIf(process.platform === 'win32')('replaces a file that a reader holds open for a moment', async () => {
    await writeFile(file, 'previous');
    const reader = await open(file, 'r');
    const closing = new Promise<void>((resolve) => setTimeout(() => void reader.close().then(resolve), 30));
    await writeFileAtomic(file, 'new');
    await closing;
    expect(await readFile(file, 'utf8')).toBe('new');
    expect(await strayFiles()).toEqual([]);
  });
});

describe('writeFileAtomic serialization', () => {
  it('starts a write to a file only after the one before it is done', async () => {
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let firstStarted!: () => void;
    const started = new Promise<void>((resolve) => (firstStarted = resolve));
    const slowRename: AtomicWriteDeps['rename'] = async (from, to) => {
      const which = (await readFile(from, 'utf8')) === 'first' ? 'first' : 'second';
      order.push(`${which} start`);
      if (which === 'first') {
        firstStarted();
        await gate;
      }
      await rename(from, to);
      order.push(`${which} end`);
    };
    const first = writeFileAtomic(file, 'first', { ...windowsLike, rename: slowRename });
    const second = writeFileAtomic(file, 'second', { ...windowsLike, rename: slowRename });
    await started;
    // Time enough for the second write to start, were it not waiting.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(order).toEqual(['first start']);
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(['first start', 'first end', 'second start', 'second end']);
    expect(await readFile(file, 'utf8')).toBe('second');
  });

  it('goes on with the next write after one fails', async () => {
    const fake = failingRename([busy('ENOSPC')]);
    const failed = writeFileAtomic(file, 'lost', { ...windowsLike, rename: fake });
    const kept = writeFileAtomic(file, 'kept', { ...windowsLike, rename: fake });
    await expect(failed).rejects.toMatchObject({ code: 'ENOSPC' });
    await kept;
    expect(await readFile(file, 'utf8')).toBe('kept');
    expect(await strayFiles()).toEqual([]);
  });

  it('keeps the last of many saves at once, with no temporary file left', async () => {
    await Promise.all(Array.from({ length: 50 }, (_, i) => writeFileAtomic(file, `save ${i}`)));
    expect(await readFile(file, 'utf8')).toBe('save 49');
    expect(await strayFiles()).toEqual([]);
  });

  it('does not make writes to different files wait for each other', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const other = path.join(dir, 'other.json');
    const blocked = writeFileAtomic(file, 'a', {
      ...windowsLike,
      rename: async (from, to) => {
        await gate;
        await rename(from, to);
      },
    });
    await writeFileAtomic(other, 'b');
    expect(await readFile(other, 'utf8')).toBe('b');
    release();
    await blocked;
  });

  it('reads a file only after the write before it is done, never in the middle of it', async () => {
    await writeFile(file, 'previous');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const writing = writeFileAtomic(file, 'new', {
      ...windowsLike,
      rename: async (from, to) => {
        await gate;
        await rename(from, to);
      },
    });
    const reading = readFileInTurn(file);
    let read: string | undefined;
    void reading.then((text) => (read = text));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(read).toBeUndefined();
    release();
    await writing;
    expect(await reading).toBe('new');
  });
});
