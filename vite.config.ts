import { defineConfig } from 'vite';

/**
 * GitHub Pages serves the game from https://<user>.github.io/lunar-colony/,
 * so the production build needs that sub-path as its base. `npm run dev`
 * keeps working at http://localhost:5173/ as before; `npm run preview`
 * serves the built game at http://localhost:4173/lunar-colony/, like Pages.
 */
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/lunar-colony/' : '/',
}));
