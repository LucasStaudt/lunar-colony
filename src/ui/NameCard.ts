import { PLAYER_NAME_MAX, sanitizePlayerName } from '../progression/playerName.ts';
import { languageButton } from './languageButton.ts';
import { t } from './strings.ts';

/**
 * Crew registry before the opening: the player types the name the game will
 * call them by (mission log, Cado, the field journal). Plain DOM over a
 * black screen; calls `onConfirm` once with a cleaned, non-empty name.
 */
export class NameCard {
  private readonly root: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private done = false;

  constructor(parent: HTMLElement, initial: string, onConfirm: (name: string) => void) {
    this.root = document.createElement('div');
    this.root.className = 'name-card';
    const panel = this.add('div', 'name-card-panel');
    panel.append(this.text('div', 'hud-card-header', t('nameHeader')), this.text('h1', 'name-card-prompt', t('namePrompt')));

    const form = document.createElement('form');
    form.className = 'name-card-form';
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = PLAYER_NAME_MAX;
    this.input.placeholder = t('namePlaceholder');
    this.input.value = initial;
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.setAttribute('aria-label', t('namePrompt'));
    const button = document.createElement('button');
    button.type = 'submit';
    button.className = 'name-card-confirm';
    button.textContent = t('nameConfirm');
    form.append(this.input, button);
    panel.append(form, this.text('p', 'name-card-hint', t('nameHint')), languageButton());
    this.root.append(panel);
    parent.append(this.root);

    const sync = (): void => {
      button.disabled = sanitizePlayerName(this.input.value) === '';
    };
    this.input.addEventListener('input', sync);
    sync();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = sanitizePlayerName(this.input.value);
      if (!name || this.done) return;
      this.done = true;
      this.root.classList.add('is-leaving');
      window.setTimeout(() => this.root.remove(), 500);
      onConfirm(name);
    });
    // Next frame, so the click that started the page doesn't steal focus.
    requestAnimationFrame(() => this.input.focus());
  }

  dispose(): void {
    this.root.remove();
  }

  private add(tag: 'div', className: string): HTMLDivElement {
    const el = document.createElement(tag);
    el.className = className;
    this.root.append(el);
    return el;
  }

  private text(tag: 'div' | 'h1' | 'p', className: string, text: string): HTMLElement {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }
}
