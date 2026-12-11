import { describe, expect, it } from 'vitest';
import { FxLoadTracker } from './fxLoading';

const nothingLoaded = () => false;

describe('FxLoadTracker', () => {
  it('claims every sheet the first time', () => {
    const tracker = new FxLoadTracker();
    expect(tracker.claim(['fx-a', 'fx-b'], nothingLoaded)).toEqual(['fx-a', 'fx-b']);
  });

  it('skips sheets already loaded', () => {
    const tracker = new FxLoadTracker();
    expect(tracker.claim(['fx-a', 'fx-b'], (key) => key === 'fx-a')).toEqual(['fx-b']);
  });

  it('does not queue a sheet twice while the menu is still loading it', () => {
    const tracker = new FxLoadTracker();
    tracker.claim(['fx-a', 'fx-b'], nothingLoaded);
    expect(tracker.claim(['fx-a', 'fx-b', 'fx-c'], nothingLoaded)).toEqual(['fx-c']);
  });

  it('lets a sheet be claimed again once its load was dropped or failed', () => {
    const tracker = new FxLoadTracker();
    tracker.claim(['fx-a', 'fx-b'], nothingLoaded);
    tracker.dropped(['fx-a']);
    expect(tracker.claim(['fx-a', 'fx-b'], nothingLoaded)).toEqual(['fx-a']);
  });

  it('forgets a sheet once it arrived, and the texture check takes over', () => {
    const tracker = new FxLoadTracker();
    tracker.claim(['fx-a'], nothingLoaded);
    tracker.arrived('fx-a');
    // Arrived and then gone (never in practice): it may be loaded again.
    expect(tracker.claim(['fx-a'], nothingLoaded)).toEqual(['fx-a']);
    expect(tracker.claim(['fx-a'], () => true)).toEqual([]);
  });
});
