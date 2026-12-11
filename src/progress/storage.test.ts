import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyProgress, recordVictory } from './progress';
import { saveProgress, whenProgressSaved } from './storage';

const victory = () => recordVictory(emptyProgress(), 'canyon', 'normal', 3);

afterEach(() => whenProgressSaved(null));

describe('telling about saved progress', () => {
  it('tells the listener about every progress saved', () => {
    const listener = vi.fn();
    whenProgressSaved(listener);
    saveProgress(victory());
    expect(listener).toHaveBeenCalledWith(victory());
  });

  it('does not tell about progress that came from elsewhere', () => {
    const listener = vi.fn();
    whenProgressSaved(listener);
    saveProgress(victory(), true);
    expect(listener).not.toHaveBeenCalled();
  });

  it('hands a progress saved before anyone listened to the first listener', () => {
    // A game opened straight from a link can be won before the server answers.
    saveProgress(victory());
    const listener = vi.fn();
    whenProgressSaved(listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(victory());
  });

  it('hands it over only once', () => {
    saveProgress(victory());
    whenProgressSaved(() => {});
    const later = vi.fn();
    whenProgressSaved(later);
    expect(later).not.toHaveBeenCalled();
  });

  it('keeps nothing for later from progress that came from elsewhere', () => {
    saveProgress(victory(), true);
    const listener = vi.fn();
    whenProgressSaved(listener);
    expect(listener).not.toHaveBeenCalled();
  });
});
