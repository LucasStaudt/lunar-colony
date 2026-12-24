import { currentLocale, saveLocale, t } from './strings.ts';

/** "English" / "Português". The whole interface is built once, so another language means loading again. */
export function languageButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hud-options-button hud-language';
  button.textContent = t('otherLanguage');
  button.addEventListener('click', (e) => {
    e.stopPropagation(); // on the start card a click starts playing
    if (saveLocale(currentLocale === 'en' ? 'pt-BR' : 'en')) window.location.reload();
  });
  return button;
}
