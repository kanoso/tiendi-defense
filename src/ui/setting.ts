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

/** The notice when the Lord of the Portal himself comes out, on the last wave of the heart of the abyss. */
export const LORD_NOTICE = '¡El Señor del Portal en persona sale a la batalla!';

/** The line under the title when the heart of the abyss is won: the end of the campaign. */
export const SEALED_LINE = 'El portal se cierra. La Horda del Abismo no volverá.';

/** One line under the big title when a game ends. */
export const ENDING_LINE = {
  won: 'La Horda retrocede. Valdemora resiste un día más.',
  lost: 'La Horda del Abismo rompió la defensa.',
  /** An endless game always ends in defeat; what counts is how long it held. */
  endless: 'Ninguna guardia resiste para siempre.',
} as const;

/** The line under the title at the end of a game on map `mapId`. */
export function endingLine(phase: 'won' | 'lost', endless: boolean, mapId: string): string {
  if (phase === 'won') return mapId === 'abyss_heart' ? SEALED_LINE : ENDING_LINE.won;
  return endless ? ENDING_LINE.endless : ENDING_LINE.lost;
}
