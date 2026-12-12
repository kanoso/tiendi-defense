import { GAME_FONT_FAMILY } from '../entities/styles';

// Loading the bundled font before the game draws any text: Phaser draws a text
// once, with whatever font the browser has at that moment, and measures it to
// lay out the screen. A font that arrived later would leave the layout wrong.

export { GAME_FONT_FAMILY };

/** The font file, relative to the page, like the other assets. */
export const GAME_FONT_URL = 'assets/fonts/dotgothic16.woff2';

/** Longest the game waits for the font before it starts with the system fonts. */
export const GAME_FONT_TIMEOUT_MS = 2500;

/** What the loading needs from the browser, so the tests can stand in for it. */
export interface FontHost {
  /** A font face ready to load, or null where the browser has no way to load fonts. */
  makeFace(): { load(): Promise<unknown> } | null;
  /** Makes a loaded face available to the page's text. */
  addFace(face: unknown): void;
}

/** The real browser's fonts. */
export function browserFontHost(url = GAME_FONT_URL): FontHost {
  return {
    makeFace: () => {
      if (typeof FontFace !== 'function' || typeof document === 'undefined' || !document.fonts) return null;
      // A single regular weight: the browser thickens it for bold text.
      return new FontFace(GAME_FONT_FAMILY, `url(${url}) format('woff2')`);
    },
    addFace: (face) => document.fonts.add(face as FontFace),
  };
}

/**
 * Loads the game's font, waiting at most `timeoutMs`. True if it is ready;
 * false if it failed or was too slow, in which case it is never used, so every
 * text of the visit is drawn in the same (system) font. Never rejects: the game
 * must start even offline.
 */
export function loadGameFont(host: FontHost = browserFontHost(), timeoutMs = GAME_FONT_TIMEOUT_MS): Promise<boolean> {
  let face: { load(): Promise<unknown> } | null;
  try {
    face = host.makeFace();
  } catch {
    face = null;
  }
  if (!face) return Promise.resolve(false);
  const loading = face;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (loaded: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (loaded) host.addFace(loading);
      resolve(loaded);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    loading.load().then(
      () => finish(true),
      () => finish(false),
    );
  });
}
