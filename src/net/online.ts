import { startCloudSync } from '../progress/cloudSync';
import { coopServerBase, probeServer, type ServerOffer } from './CoopLink';
import { ServerWatch } from './serverWatch';

// What the server offers, asked as soon as the game loads, whatever the first
// screen is: a page opened straight into a game must still keep its progress.
// A server that is slow to answer (cold, far, busy) is asked again in the
// background until it answers; one that is not there at all is left alone.

let watch: ServerWatch<ServerOffer> | null = null;
let found: Promise<ServerOffer> | null = null;

function startWatching(): ServerWatch<ServerOffer> {
  if (watch) return watch;
  const base = coopServerBase();
  const started = new ServerWatch<ServerOffer>(
    (timeoutMs) => probeServer(base, timeoutMs),
    {
      setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: (id) => window.clearTimeout(id),
    },
    () => document.visibilityState === 'hidden',
  );
  watch = started;
  found = new Promise((resolve) => started.onFound(resolve));
  // Progress keeping starts the moment the server is known, before anyone asks.
  started.onFound((offer) => {
    if (offer.accounts) startCloudSync(base);
  });
  window.addEventListener('online', () => started.wake());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') started.wake();
  });
  started.start();
  return started;
}

/** Starts looking for the server, if not already looking. */
export function watchForServer(): void {
  startWatching();
}

/**
 * The server's offer, once it answers. Never settles when there is no server,
 * so whoever waits on it must check it still cares when it does.
 */
export function onlineFeatures(): Promise<ServerOffer> {
  startWatching();
  return found as Promise<ServerOffer>;
}
