import '../ui/styles.css';
import { currentLocale } from '../ui/strings.ts';
import { Game } from './Game.ts';

const container = document.querySelector<HTMLElement>('#app');
if (!container) throw new Error('Missing #app container');
document.documentElement.lang = currentLocale;

/**
 * Painted textures draw text into canvases, so the UI font must be loaded
 * first. Never block start-up for long: fall back to the system font.
 */
async function fontsReady(timeoutMs: number): Promise<void> {
  const loads = Promise.all(['500', '700'].map((w) => document.fonts.load(`${w} 32px "Barlow Condensed"`)));
  await Promise.race([loads, new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}

await fontsReady(1500);
const game = new Game(container);
game.start();

// Avoid leaking WebGL contexts, listeners and loops during Vite hot reloads.
if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
