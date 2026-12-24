import { GamepadInput, type MenuCommand, type PadMode } from '../input/GamepadInput.ts';
import type { InputManager } from '../input/InputManager.ts';
import type { HUD } from '../ui/HUD.ts';
import { type PadStyle, padStyleOf } from '../ui/padLabels.ts';
import { setPadStyle, t } from '../ui/strings.ts';

export interface PadFlowHost {
  readonly input: InputManager;
  readonly hud: HUD;
  readonly container: HTMLElement;
  readonly opening: () => boolean;
  readonly reading: () => boolean;
  readonly page: (step: -1 | 1) => void;
  /** Sound still held by the browser (it only trusts a key or a click). */
  readonly silent: () => boolean;
  readonly rumble: () => boolean;
}

/** Joins the controller to the page: menus, name card, labels and rumble. */
export class PadFlow {
  private readonly host: PadFlowHost;
  private readonly pad: GamepadInput;
  private style: PadStyle | undefined;
  private last = performance.now();
  private toldSound = false;
  private playingFor = 0;

  constructor(host: PadFlowHost) {
    this.host = host;
    const { input } = host;
    this.pad = new GamepadInput({
      mode: () => this.mode(),
      key: (code, down) => {
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true }));
      },
      fire: () => input.fire(),
      holdFire: (on) => input.setPadFire(on),
      move: (f, s) => input.setStick(f, s),
      look: (x, y) => input.addLook(x, y),
      menu: (c) => this.menu(c),
      page: host.page,
      pause: () => input.releasePointer(),
      woke: (id) => this.use(padStyleOf(id)),
    });
    // Capture: before the game reads the same event.
    window.addEventListener('keydown', this.onOther, true);
    window.addEventListener('mousedown', this.onOther, true);
    window.addEventListener('blur', this.onBlur);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onOther, true);
    window.removeEventListener('mousedown', this.onOther, true);
    window.removeEventListener('blur', this.onBlur);
  }

  /** A real key or click: the keyboard and mouse are back. */
  private readonly onOther = (e: Event): void => {
    if (e.isTrusted) this.use(undefined);
  };

  private readonly onBlur = (): void => this.pad.release();

  private use(style: PadStyle | undefined): void {
    if (style === this.style) return;
    this.style = style;
    this.host.input.padActive = style !== undefined;
    this.host.container.classList.toggle('is-pad', style !== undefined);
    setPadStyle(style);
    this.host.hud.relabel();
  }

  private mode(): PadMode {
    if (this.nameCard()) return 'name';
    if (this.host.opening()) return 'play';
    if (!this.host.input.pointerLocked) return 'menu';
    return this.host.reading() ? 'journal' : 'play';
  }

  private nameCard(): HTMLElement | null {
    return this.host.container.querySelector<HTMLElement>('.name-card:not(.is-leaving)');
  }

  update(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    let pad: Gamepad | undefined;
    if (document.hasFocus()) for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && (!pad || p.timestamp > pad.timestamp)) pad = p;
    this.pad.update(pad, dt);
    if (this.toldSound || !this.style || !this.host.input.pointerLocked) return;
    this.playingFor += dt;
    if (this.playingFor < 3) return;
    this.toldSound = true;
    if (this.host.silent()) this.host.hud.showToast(t('padSound'));
  }

  /** The camera shook: so does the controller. */
  shake(amount: number): void {
    if (!this.style || !this.host.rumble() || amount < 0.05) return;
    const k = Math.min(1, amount * 1.6);
    for (const p of navigator.getGamepads?.() ?? []) {
      void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 260 * k, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => undefined);
    }
  }

  private menu(command: MenuCommand): void {
    const { container, input } = this.host;
    const name = this.nameCard();
    if (name) {
      const field = name.querySelector('input'), form = name.querySelector('form');
      if (field && !field.value.trim()) {
        field.value = t('defaultPlayerName');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      form?.requestSubmit();
      return;
    }
    const card = container.querySelector<HTMLElement>('.hud-prompt');
    if (!card) return;
    const items = [...card.querySelectorAll<HTMLElement>('.hud-stamp, button, input, summary')]
      .filter((e) => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const now = items[at];
    if (command === 'toggle') {
      input.requestPointerLock();
      return;
    }
    if (command === 'back') {
      const back = items.find((e) => e.classList.contains('hud-options-back'));
      if (back) back.click();
      else input.requestPointerLock();
      return;
    }
    if (command === 'confirm') {
      if (now) now.click();
      else if (items[0]?.classList.contains('hud-stamp')) items[0].click();
      else items[0]?.focus();
      return;
    }
    if ((command === 'left' || command === 'right') && now instanceof HTMLInputElement && now.type === 'range') {
      now.value = String(Number(now.value) + (command === 'right' ? 5 : -5));
      now.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const step = command === 'up' || command === 'left' ? -1 : 1;
    const next = items[at < 0 ? 0 : (at + step + items.length) % items.length];
    next?.focus();
    next?.scrollIntoView({ block: 'nearest' });
  }
}
