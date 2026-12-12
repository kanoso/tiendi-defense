import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_FONT_FAMILY, loadGameFont, type FontHost } from './gameFont';
import { FONT } from '../entities/styles';

function host(load: () => Promise<unknown>): FontHost & { added: unknown[] } {
  const added: unknown[] = [];
  return {
    added,
    makeFace: () => ({ load }),
    addFace: (face) => added.push(face),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('loadGameFont', () => {
  it('adds the font to the page once it has loaded', async () => {
    const page = host(() => Promise.resolve());
    await expect(loadGameFont(page, 1000)).resolves.toBe(true);
    expect(page.added).toHaveLength(1);
  });

  it('gives up when the file cannot be loaded, leaving the old fonts', async () => {
    const page = host(() => Promise.reject(new Error('offline')));
    await expect(loadGameFont(page, 1000)).resolves.toBe(false);
    expect(page.added).toHaveLength(0);
  });

  it('stops waiting after the timeout, and ignores the font if it arrives later', async () => {
    vi.useFakeTimers();
    let arrive = (): void => {};
    const page = host(() => new Promise<void>((resolve) => (arrive = resolve)));
    const loaded = loadGameFont(page, 1000);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(loaded).resolves.toBe(false);
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    // A font swapped in halfway would leave texts drawn in two different fonts.
    expect(page.added).toHaveLength(0);
  });

  it('gives up at once where the browser cannot load fonts', async () => {
    const page: FontHost = { makeFace: () => null, addFace: () => {} };
    await expect(loadGameFont(page, 1000)).resolves.toBe(false);
  });
});

describe('FONT', () => {
  it('asks for the bundled font first, then the old system fonts', () => {
    expect(FONT.startsWith(`"${GAME_FONT_FAMILY}"`)).toBe(true);
    expect(FONT).toContain('system-ui, sans-serif');
  });
});
