import { randomBytes } from 'node:crypto';
import { readFile, rename as fsRename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Replacing a file whole: written aside, then moved into place, so a crash
// never leaves half a file.
//
// On Windows the move fails now and then with EPERM, EBUSY or EACCES while the
// file being replaced is open somewhere else for a moment: a request reading
// it, an antivirus scan, a backup tool. Those are tried again for a short,
// bounded time before giving up. Elsewhere such errors are real and come back
// at once. Reads made here wait their turn with the writes, so the process
// never gets in its own way; the retries are for everyone else.

/** Errors a Windows rename gives while the target is open for a moment. */
const WINDOWS_BUSY_CODES: ReadonlySet<string> = new Set(['EPERM', 'EBUSY', 'EACCES']);

/** Waits between tries: about a third of a second in all before giving up. */
export const RENAME_RETRY_DELAYS_MS: readonly number[] = [10, 20, 40, 80, 160];

export interface AtomicWriteDeps {
  rename: (from: string, to: string) => Promise<void>;
  sleep: (ms: number) => Promise<void>;
  /** Whether an error from rename is worth trying again. */
  retryable: (error: unknown) => boolean;
  delaysMs: readonly number[];
}

const defaultDeps: AtomicWriteDeps = {
  rename: fsRename,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  retryable: process.platform === 'win32' ? isWindowsBusyError : () => false,
  delaysMs: RENAME_RETRY_DELAYS_MS,
};

export function isWindowsBusyError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && WINDOWS_BUSY_CODES.has(code);
}

/** Work on one file waiting for the work before it, across every store in the process. */
const queues = new Map<string, Promise<unknown>>();

function inTurn<T>(file: string, work: () => Promise<T>): Promise<T> {
  const key = path.resolve(file);
  const previous = queues.get(key) ?? Promise.resolve();
  const next = previous.then(work, work);
  const settled = next.catch(() => {});
  queues.set(key, settled);
  void settled.then(() => {
    if (queues.get(key) === settled) queues.delete(key);
  });
  return next;
}

/**
 * Replaces `file` with `data`. Writes to one file never overlap: each waits for
 * the one before it, so two saves never race on the same file.
 */
export function writeFileAtomic(file: string, data: string, deps: Partial<AtomicWriteDeps> = {}): Promise<void> {
  return inTurn(file, () => replace(file, data, { ...defaultDeps, ...deps }));
}

/**
 * Reads `file` in turn with the writes to it, so this process never holds the
 * file open just as one of its own writes moves the new one into place.
 */
export function readFileInTurn(file: string): Promise<string> {
  return inTurn(file, () => readFile(file, 'utf8'));
}

async function replace(file: string, data: string, deps: AtomicWriteDeps): Promise<void> {
  // Unique, so even a write from another process never shares the temporary file.
  const temporary = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    await writeFile(temporary, data);
    await renameWithRetry(temporary, file, deps);
  } catch (error) {
    // The file in place is still the previous, whole one; only the attempt goes.
    await rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

async function renameWithRetry(from: string, to: string, deps: AtomicWriteDeps): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await deps.rename(from, to);
      return;
    } catch (error) {
      if (attempt >= deps.delaysMs.length || !deps.retryable(error)) throw error;
      await deps.sleep(deps.delaysMs[attempt]);
    }
  }
}
