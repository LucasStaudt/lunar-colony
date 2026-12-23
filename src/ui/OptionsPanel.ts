import { type GameSettings, type GraphicsQuality, sensitivityToSlider, sliderToSensitivity } from '../settings/settings.ts';
import { type StringKey, t } from './strings.ts';

/**
 * The options page of the title/pause card: four volume sliders, mouse
 * sensitivity, invert camera and graphics quality. Every change applies at
 * once (and is saved by the caller); "Voltar" returns to the card.
 */
export class OptionsPanel {
  readonly root: HTMLDivElement;
  private readonly onChange: (s: GameSettings) => void;
  private readonly onClose: () => void;
  private settings: GameSettings;
  private readonly refreshers: (() => void)[] = [];

  constructor(parent: HTMLElement, settings: GameSettings, onChange: (s: GameSettings) => void, onClose: () => void) {
    this.settings = { ...settings };
    this.onChange = onChange;
    this.onClose = onClose;
    this.root = document.createElement('div');
    this.root.className = 'hud-options';
    // Clicks in here never start or resume the game.
    this.root.addEventListener('click', (e) => e.stopPropagation());
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
    parent.append(this.root);

    this.heading('optionsSound');
    this.slider('optionsMaster', () => Math.round(this.settings.master * 100), (v) => (this.settings.master = v / 100), (v) => `${v}%`);
    this.slider('optionsSfx', () => Math.round(this.settings.sfx * 100), (v) => (this.settings.sfx = v / 100), (v) => `${v}%`);
    this.slider('optionsSteps', () => Math.round(this.settings.footsteps * 100), (v) => (this.settings.footsteps = v / 100), (v) => `${v}%`);
    this.slider('optionsVoice', () => Math.round(this.settings.voice * 100), (v) => (this.settings.voice = v / 100), (v) => `${v}%`);
    this.slider('optionsMusic', () => Math.round(this.settings.music * 100), (v) => (this.settings.music = v / 100), (v) => `${v}%`);
    this.heading('optionsControls');
    this.slider(
      'optionsSensitivity',
      () => sensitivityToSlider(this.settings.sensitivity),
      (v) => (this.settings.sensitivity = sliderToSensitivity(v)),
      () => `${this.settings.sensitivity.toFixed(2)}×`,
    );
    this.toggle('optionsInvertY', () => this.settings.invertY, (v) => (this.settings.invertY = v));
    this.toggle('optionsRumble', () => this.settings.rumble, (v) => (this.settings.rumble = v));
    this.heading('optionsGraphics');
    this.choice<GraphicsQuality>(
      [
        ['high', 'optionsGraphicsHigh'],
        ['medium', 'optionsGraphicsMedium'],
        ['low', 'optionsGraphicsLow'],
      ],
      () => this.settings.graphics,
      (v) => (this.settings.graphics = v),
    );
    this.toggle('optionsAutoResolution', () => this.settings.autoResolution, (v) => (this.settings.autoResolution = v));
    this.toggle('optionsShowFps', () => this.settings.showFps, (v) => (this.settings.showFps = v));
    const hint = document.createElement('p');
    hint.className = 'hud-options-hint';
    hint.textContent = t('optionsGraphicsHint');
    this.root.append(hint);

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'hud-options-back';
    back.textContent = t('optionsBack');
    back.addEventListener('click', () => this.onClose());
    this.root.append(back);
  }

  /** Shows the current values (the card may have been reopened). */
  set(settings: GameSettings): void {
    this.settings = { ...settings };
    for (const r of this.refreshers) r();
  }

  private changed(): void {
    this.onChange({ ...this.settings });
  }

  private heading(key: StringKey): void {
    const h = document.createElement('div');
    h.className = 'hud-options-heading';
    h.textContent = t(key);
    this.root.append(h);
  }

  private row(key: StringKey): HTMLLabelElement {
    const row = document.createElement('label');
    row.className = 'hud-options-row';
    const name = document.createElement('span');
    name.className = 'hud-options-name';
    name.textContent = t(key);
    row.append(name);
    this.root.append(row);
    return row;
  }

  private slider(key: StringKey, get: () => number, set: (v: number) => void, format: (v: number) => string): void {
    const row = this.row(key);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '1';
    const value = document.createElement('span');
    value.className = 'hud-options-value';
    row.append(input, value);
    const refresh = () => {
      input.value = String(get());
      value.textContent = format(get());
    };
    input.addEventListener('input', () => {
      set(Number(input.value));
      value.textContent = format(Number(input.value));
      this.changed();
    });
    this.refreshers.push(refresh);
    refresh();
  }

  private toggle(key: StringKey, get: () => boolean, set: (v: boolean) => void): void {
    const row = this.row(key);
    const input = document.createElement('input');
    input.type = 'checkbox';
    row.append(input);
    const refresh = () => {
      input.checked = get();
    };
    input.addEventListener('change', () => {
      set(input.checked);
      this.changed();
    });
    this.refreshers.push(refresh);
    refresh();
  }

  private choice<T extends string>(options: [T, StringKey][], get: () => T, set: (v: T) => void): void {
    const group = document.createElement('div');
    group.className = 'hud-options-choice';
    const buttons = options.map(([value, key]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t(key);
      b.addEventListener('click', () => {
        set(value);
        refresh();
        this.changed();
      });
      group.append(b);
      return [value, b] as const;
    });
    const refresh = () => {
      for (const [value, b] of buttons) b.classList.toggle('is-selected', value === get());
    };
    this.root.append(group);
    this.refreshers.push(refresh);
    refresh();
  }
}
