import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROBE_TIMEOUTS_MS, RETRY_DELAYS_MS, ServerWatch, type ProbeResult } from './serverWatch';

type Answer = ProbeResult<string>;

/** A probe whose answers the test gives one by one. */
function scriptedProbe() {
  const pending: Array<(answer: Answer) => void> = [];
  const timeouts: number[] = [];
  const probe = vi.fn((timeoutMs: number) => {
    timeouts.push(timeoutMs);
    return new Promise<Answer>((resolve) => pending.push(resolve));
  });
  const answer = async (result: Answer) => {
    const next = pending.shift();
    if (!next) throw new Error('no probe is waiting for an answer');
    next(result);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { probe, answer, timeouts };
}

const clock = {
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => clearTimeout(id),
};

let hidden = false;
const isHidden = () => hidden;

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
});
afterEach(() => vi.useRealTimers());

describe('watching for the server', () => {
  it('asks once on start, with the shortest timeout', () => {
    const { probe, timeouts } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    watch.start();
    expect(probe).toHaveBeenCalledTimes(1);
    expect(timeouts).toEqual([PROBE_TIMEOUTS_MS[0]]);
  });

  it('tells about the server when the first answer is good', async () => {
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    const found = vi.fn();
    watch.onFound(found);
    watch.start();
    await answer({ found: 'features' });
    expect(found).toHaveBeenCalledWith('features');
  });

  it('keeps asking with growing waits while the server cannot be reached', async () => {
    const { probe, answer, timeouts } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length + 2; attempt++) {
      await answer('unreachable');
      const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(probe).toHaveBeenCalledTimes(attempt + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(probe).toHaveBeenCalledTimes(attempt + 2);
    }
    // Each new try also waits longer for its answer, up to a cap.
    expect(timeouts.slice(0, 4)).toEqual(PROBE_TIMEOUTS_MS.slice(0, 4));
    expect(timeouts.at(-1)).toBe(PROBE_TIMEOUTS_MS.at(-1));
  });

  it('waits at most 30 seconds between tries', () => {
    expect(Math.max(...RETRY_DELAYS_MS)).toBe(30_000);
  });

  it('tells about a server found after failed tries, exactly once', async () => {
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    const found = vi.fn();
    watch.onFound(found);
    watch.start();
    await answer('unreachable');
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
    await answer({ found: 'late' });
    watch.wake();
    watch.start();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(found).toHaveBeenCalledTimes(1);
    expect(found).toHaveBeenCalledWith('late');
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('tells a listener added after the server was found', async () => {
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    await answer({ found: 'features' });
    const late = vi.fn();
    watch.onFound(late);
    expect(late).toHaveBeenCalledWith('features');
  });

  it('stops asking when the place answers that there is no server there', async () => {
    // A static site with no game server: asking again would only fill the console.
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    await answer('absent');
    watch.wake();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('asks right away when woken while waiting to try again', async () => {
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    await answer('unreachable');
    watch.wake();
    expect(probe).toHaveBeenCalledTimes(2);
    // The try that was waiting does not happen as well.
    await answer('unreachable');
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1] - 1);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('does not ask twice at once when woken while a question is out', () => {
    const { probe } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    watch.wake();
    watch.wake();
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('does not ask before it is started', () => {
    const { probe } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.wake();
    expect(probe).not.toHaveBeenCalled();
  });

  it('holds a try while the page is hidden, and makes it when woken', async () => {
    const { probe, answer } = scriptedProbe();
    const watch = new ServerWatch(probe, clock, isHidden);
    watch.start();
    await answer('unreachable');
    hidden = true;
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(probe).toHaveBeenCalledTimes(1);
    hidden = false;
    watch.wake();
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('treats a probe that throws as a server that cannot be reached', async () => {
    let calls = 0;
    const probe = vi.fn(async () => {
      calls++;
      if (calls === 1) throw new Error('boom');
      return { found: 'ok' } as Answer;
    });
    const watch = new ServerWatch(probe, clock, isHidden);
    const found = vi.fn();
    watch.onFound(found);
    watch.start();
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);
    expect(found).toHaveBeenCalledWith('ok');
  });
});
