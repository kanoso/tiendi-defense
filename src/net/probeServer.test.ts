import { afterEach, describe, expect, it, vi } from 'vitest';
import { probeServer } from './CoopLink';

// What a single question to the server concludes, from the way it was answered.

afterEach(() => {
  vi.unstubAllGlobals();
});

/** An answer whose headers arrive at once and whose body is read by `body`. */
function answer(status: number, body: () => Promise<string>): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: body,
    json: async () => JSON.parse(await body()),
  } as unknown as Response;
}

function serverAnswers(response: Response | Promise<Response>): void {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(response)));
}

const OFFER = JSON.stringify({ ok: true, accounts: true, google: 'client-id' });

describe('probeServer', () => {
  it('finds the server and what it offers', async () => {
    serverAnswers(answer(200, async () => OFFER));
    await expect(probeServer('http://server', 2500)).resolves.toEqual({
      found: { coop: true, accounts: true, googleClientId: 'client-id' },
    });
  });

  it('takes a page in place of the server for no server at all', async () => {
    serverAnswers(answer(200, async () => '<!doctype html><title>A static site</title>'));
    await expect(probeServer('http://server', 2500)).resolves.toBe('absent');
  });

  it('takes an answer that is not the server for no server at all', async () => {
    serverAnswers(answer(404, async () => 'Not found'));
    await expect(probeServer('http://server', 2500)).resolves.toBe('absent');
  });

  it('asks again later when nothing answers in time', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new DOMException('timed out', 'TimeoutError'))));
    await expect(probeServer('http://server', 2500)).resolves.toBe('unreachable');
  });

  it('asks again later when the server is busy', async () => {
    serverAnswers(answer(503, async () => 'busy'));
    await expect(probeServer('http://server', 2500)).resolves.toBe('unreachable');
  });

  it('asks again later when the server answers in time but its body comes too late', async () => {
    // A slow server, or a page too busy to read the answer: the wait runs out
    // between the headers and the body. The server is there, just slow.
    serverAnswers(answer(200, () => Promise.reject(new DOMException('timed out', 'TimeoutError'))));
    await expect(probeServer('http://server', 2500)).resolves.toBe('unreachable');
  });

  it('asks again later when the connection drops while the body arrives', async () => {
    serverAnswers(answer(200, () => Promise.reject(new TypeError('network error'))));
    await expect(probeServer('http://server', 2500)).resolves.toBe('unreachable');
  });
});
