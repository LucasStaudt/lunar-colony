/**
 * The Moonhold logo, drawn here (no image files): a moon disc with a small
 * orange habitat dome sitting on its rim — a hold on the Moon. In the
 * wordmark it replaces the second O of MOONHOLD. ART_BIBLE palette only.
 */

/** The mark as SVG markup (also used as the favicon). */
export function logoMarkSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="30" r="25" fill="#efe6d2" stroke="#2a2622" stroke-width="4"/>
  <path d="M32 5a25 25 0 0 1 0 50a19 25 0 0 0 0-50z" fill="#d8ccb2"/>
  <circle cx="17" cy="27" r="6" fill="#d8ccb2" stroke="#2a2622" stroke-width="2.5"/>
  <circle cx="42" cy="13" r="2.5" fill="#d8ccb2" stroke="#2a2622" stroke-width="2"/>
  <circle cx="47" cy="26" r="3.5" fill="#d8ccb2" stroke="#2a2622" stroke-width="2"/>
  <path d="M14 51a18 13 0 0 1 36 0z" fill="#d4622a" stroke="#2a2622" stroke-width="4" stroke-linejoin="round"/>
  <path d="M17 46h30" stroke="#2f5d62" stroke-width="4"/>
  <path d="M32 38v-9" stroke="#2a2622" stroke-width="3" stroke-linecap="round"/>
  <path d="M32 29h8l-2 3h-6" fill="#e0a83a" stroke="#2a2622" stroke-width="2" stroke-linejoin="round"/>
  <path d="M6 53h52" stroke="#2a2622" stroke-width="4" stroke-linecap="round"/>
</svg>`;
}

/** Favicon data URL. */
export function logoFaviconHref(): string {
  return `data:image/svg+xml,${encodeURIComponent(logoMarkSvg())}`;
}

/** The wordmark: MO + mark + NHOLD, with an optional tagline under it. */
export function createLogo(tagline?: string): HTMLDivElement {
  const root = document.createElement('div');
  root.className = 'logo';
  const word = document.createElement('div');
  word.className = 'logo-word';
  word.setAttribute('role', 'img');
  word.setAttribute('aria-label', 'Moonhold');
  const a = document.createElement('span');
  a.textContent = 'MO';
  const mark = document.createElement('span');
  mark.className = 'logo-mark';
  mark.innerHTML = logoMarkSvg();
  const b = document.createElement('span');
  b.textContent = 'NHOLD';
  word.append(a, mark, b);
  root.append(word);
  if (tagline) {
    const p = document.createElement('div');
    p.className = 'logo-tagline';
    p.textContent = tagline;
    root.append(p);
  }
  return root;
}
