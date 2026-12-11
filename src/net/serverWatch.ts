// Finds out whether a server is there, and keeps asking while it cannot be
// reached: a cold or far server may take longer to answer than the page first
// waits. Kept free of the browser, so the timing can be tested.

/** How long to wait before each new try: after the first failure, the second, ... then the last forever. */
export const RETRY_DELAYS_MS = [2500, 5000, 10_000, 30_000] as const;
/** How long each try waits for an answer: the first, the second, ... then the last for every later one. */
export const PROBE_TIMEOUTS_MS = [2500, 5000, 10_000, 15_000] as const;

/**
 * What a try learned: the server's offer, that the place answered without a
 * server behind it (no use asking again), or that nothing answered in time.
 */
export type ProbeResult<T> = { found: T } | 'absent' | 'unreachable';

export interface Clock {
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
}

type State = 'idle' | 'asking' | 'waiting' | 'due' | 'found' | 'absent';

export class ServerWatch<T> {
  private state: State = 'idle';
  private attempt = 0;
  private timer: number | null = null;
  private result: T | null = null;
  private readonly listeners: Array<(found: T) => void> = [];

  constructor(
    private readonly probe: (timeoutMs: number) => Promise<ProbeResult<T>>,
    private readonly clock: Clock,
    /** A hidden page holds its tries until it is woken. */
    private readonly isHidden: () => boolean,
  ) {}

  /** Asks for the first time. Later calls do nothing. */
  start(): void {
    if (this.state === 'idle') this.ask();
  }

  /** Tries again now if a try is waiting (the network came back, the page is seen again). */
  wake(): void {
    if (this.state !== 'waiting' && this.state !== 'due') return;
    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.ask();
  }

  /** Called once with the server's offer when it is found, right away if it already was. */
  onFound(listener: (found: T) => void): void {
    if (this.state === 'found') listener(this.result as T);
    else this.listeners.push(listener);
  }

  private ask(): void {
    this.state = 'asking';
    const timeout = PROBE_TIMEOUTS_MS[Math.min(this.attempt, PROBE_TIMEOUTS_MS.length - 1)];
    this.probe(timeout)
      .catch((): ProbeResult<T> => 'unreachable')
      .then((answer) => this.settle(answer));
  }

  private settle(answer: ProbeResult<T>): void {
    if (answer === 'absent') {
      this.state = 'absent';
      return;
    }
    if (answer !== 'unreachable') {
      this.state = 'found';
      this.result = answer.found;
      for (const listener of this.listeners.splice(0)) listener(answer.found);
      return;
    }
    const delay = RETRY_DELAYS_MS[Math.min(this.attempt, RETRY_DELAYS_MS.length - 1)];
    this.attempt++;
    this.state = 'waiting';
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      if (this.isHidden()) this.state = 'due';
      else this.ask();
    }, delay);
  }
}
