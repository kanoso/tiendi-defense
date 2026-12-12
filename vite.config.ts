import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the built site works from any folder: GitHub Pages serves
  // it under /<repository>/ instead of the root of the domain.
  base: './',
  build: {
    // Phaser ships as one prebuilt module of about 1.2 MB minified, so its chunk
    // alone is above Vite's default 500 kB warning and cannot be split further.
    // The limit sits just above it: the game's own code, in its own chunk, would
    // still warn if it ever grew that large.
    chunkSizeWarningLimit: 1300,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // The engine changes far less often than the game: in a chunk of its
            // own it stays cached in the browser across releases of the game.
            { name: 'phaser', test: /[\\/]node_modules[\\/]phaser[\\/]/, priority: 2 },
            { name: 'vendor', test: /[\\/]node_modules[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
});
