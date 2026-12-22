// The game's name and the few lines of story it tells. The heroes' names are
// with the rest of how they look, in `entities/styles.ts`.
//
// index.html and public/manifest.webmanifest repeat the title and the short
// name; the browser tests check that they match these.

export const GAME_TITLE = 'Valdemora: La Última Guardia';

/** For a phone's home screen, where a long name is cut. */
export const APP_SHORT_NAME = 'Valdemora';

/** One line under the title in the menu. */
export const GAME_SUBTITLE = 'Se abrió un portal y la Horda del Abismo marcha sobre Valdemora.';

/** The notice when a boss comes onto the map. */
export const BOSS_NOTICE = '¡Un Señor del Abismo cruza el portal!';


/** One line under the big title when a game ends. */
export const ENDING_LINE = {
  won: 'La Horda retrocede. Valdemora resiste un día más.',
  lost: 'La Horda del Abismo rompió la defensa.',
  /** An endless game always ends in defeat; what counts is how long it held. */
  endless: 'Ninguna guardia resiste para siempre.',
} as const;

/** The line under the title at the end of a game: a won map's own line (see `GameMap.endingLine`) if it has one. */
export function endingLine(phase: 'won' | 'lost', endless: boolean, mapLine: string | undefined): string {
  if (phase === 'won') return mapLine ?? ENDING_LINE.won;
  return endless ? ENDING_LINE.endless : ENDING_LINE.lost;
}
