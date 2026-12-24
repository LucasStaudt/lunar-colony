import { defineConfig } from 'vite';

/**
 * GitHub Pages serves the game from https://<user>.github.io/lunar-colony/,
 * so the production build needs that sub-path as its base. `npm run dev`
 * keeps working at http://localhost:5173/ as before; `npm run preview`
 * serves the built game at http://localhost:4173/lunar-colony/, like Pages.
 *
 * itch.io serves it from a folder we don't know: `npm run build:itch` uses
 * relative paths and writes to dist-itch/ (its files go in a ZIP).
 */
export default defineConfig(({ command, isPreview, mode }) =>
  mode === 'itch'
    ? { base: './', build: { outDir: 'dist-itch' } }
    : { base: command === 'build' || isPreview ? '/lunar-colony/' : '/' },
);
