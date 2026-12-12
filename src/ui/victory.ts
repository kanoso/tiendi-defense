// The timing of the victory celebration: the stars earned pop in one at a
// time, each with a small burst and a note higher than the last. Only what the
// screen shows; the game itself is already over.

/** The victory sting plays first; the first star waits for it. */
const FIRST_STAR_MS = 550;
/** Between one star and the next. */
const STAR_GAP_MS = 320;
/** How long a star takes to pop: past its size and back. */
export const POP_MS = 260;
/** The bigger size a star reaches halfway through its pop. */
const POP_PEAK = 1.35;
/** How long the opening bursts by the title take, when no star follows them. */
const OPENING_MS = 700;

/** The burst sheet plays in this many ticks (60 a second). */
export const BURST_TICKS = 36;

/** A firework plays in this many ticks: its 46 frames at the 15 a second it was exported at. */
export const FIREWORK_TICKS = 184;

/**
 * The fireworks going off beside the end title, one after another, in ms after
 * the end screen shows, and where each bursts: well to the left and right of
 * the title (centred on `centerX`, at `titleY`), so they cover neither its
 * letters nor the buttons under it.
 */
export function fireworkBursts(centerX: number, titleY: number): { x: number; y: number; atMs: number }[] {
  return [
    { x: centerX - 345, y: titleY - 50, atMs: 200 },
    { x: centerX + 345, y: titleY - 60, atMs: 650 },
    { x: centerX - 340, y: titleY + 10, atMs: 1100 },
    { x: centerX + 340, y: titleY, atMs: 1550 },
  ].map((burst) => ({ ...burst, x: Math.round(burst.x), y: Math.round(burst.y) }));
}

/** When the last firework has faded. */
export function fireworksEndMs(): number {
  const last = Math.max(...fireworkBursts(0, 0).map((burst) => burst.atMs));
  return last + (FIREWORK_TICKS * 1000) / 60;
}

/** The end title of a won game. */
export function victoryTitle(stars: number): string {
  return `Victoria ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
}

/** The word and the stars of a victory title, or null for any other title. */
export function victoryStars(title: string): { word: string; stars: string[] } | null {
  const match = /^(.*\S)\s+([★☆]+)$/u.exec(title);
  if (!match) return null;
  return { word: match[1], stars: [...match[2]] };
}

/** When each earned star pops, in ms after the end screen shows. */
export function starPopTimes(stars: number): number[] {
  const count = Math.max(0, Math.min(3, stars));
  return Array.from({ length: count }, (_, index) => FIRST_STAR_MS + index * STAR_GAP_MS);
}

/** When the celebration is over and the title can be left alone. */
export function celebrationEndMs(stars: number): number {
  const times = starPopTimes(stars);
  const lastPop = times.length > 0 ? times[times.length - 1] + POP_MS : 0;
  return Math.max(OPENING_MS, lastPop, ...times.map((at) => at + burstMs()));
}

/** How big a star is `sinceMs` after it starts to pop: hidden before, its own size once settled. */
export function popScale(sinceMs: number): number {
  if (sinceMs < 0) return 0;
  if (sinceMs >= POP_MS) return 1;
  const t = sinceMs / POP_MS;
  if (t < 0.5) {
    // Out fast, slowing as it reaches the peak.
    const rise = t / 0.5;
    return POP_PEAK * (1 - (1 - rise) * (1 - rise));
  }
  return POP_PEAK + (1 - POP_PEAK) * ((t - 0.5) / 0.5);
}

/** The playback rate of each star's note: a step up the scale each time. */
export function starRate(index: number): number {
  // Two semitones a star.
  return 2 ** ((2 * index) / 12);
}

/** Ticks since a burst that starts at `startMs` began, at `nowMs`. Negative before it starts. */
export function burstAge(nowMs: number, startMs: number): number {
  return Math.floor(((nowMs - startMs) * 60) / 1000);
}

function burstMs(): number {
  return (BURST_TICKS * 1000) / 60;
}

/**
 * Where each of `count` sparks of a hand-drawn burst is, `age` ticks in,
 * relative to its middle: thrown out in every direction, slowing down. Whole
 * pixels, like the rest of the pixel art. Drawn while the burst sheet is not
 * loaded.
 */
export function sparkOffsets(age: number, count: number): { x: number; y: number }[] {
  const t = Math.max(0, Math.min(1, age / BURST_TICKS));
  const reach = 6 + 22 * (1 - (1 - t) * (1 - t));
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.round(Math.cos(angle) * reach), y: Math.round(Math.sin(angle) * reach) };
  });
}
