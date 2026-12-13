import { type InputAction, keyBindings } from './keyBindings.ts';
import { LookFilter } from './lookFilter.ts';

/**
 * Collects raw keyboard/mouse input. Gameplay reads actions and consumes
 * accumulated deltas once per frame; this class has no gameplay rules.
 */
export class InputManager {
  private readonly pressed = new Set<string>();
  private readonly target: HTMLElement;
  /** Actions pressed since they were last consumed (edge-triggered). */
  private readonly queued = new Set<InputAction>();
  private lookX = 0;
  private lookY = 0;
  private zoom = 0;
  private dragging = false;
  private readonly lookFilter = new LookFilter();
  private readonly lockListeners = new Set<(locked: boolean) => void>();

  constructor(target: HTMLElement) {
    this.target = target;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    target.addEventListener('mousedown', this.onMouseDown);
    target.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  get pointerLocked(): boolean {
    return document.pointerLockElement === this.target;
  }

  isDown(action: InputAction): boolean {
    return keyBindings[action].some((code) => this.pressed.has(code));
  }

  /** Returns true once per key press of the action (ignores key repeat). */
  consumePress(action: InputAction): boolean {
    const was = this.queued.has(action);
    this.queued.delete(action);
    return was;
  }

  /** Mouse movement (pixels) since the last call. */
  consumeLook(out: { x: number; y: number }): void {
    out.x = this.lookX;
    out.y = this.lookY;
    this.lookX = 0;
    this.lookY = 0;
  }

  /** Wheel steps since the last call (positive = zoom out). */
  consumeZoom(): number {
    const z = this.zoom;
    this.zoom = 0;
    return z;
  }

  onPointerLock(listener: (locked: boolean) => void): void {
    this.lockListeners.add(listener);
  }

  requestPointerLock(): void {
    if (this.pointerLocked) return;
    try {
      const result: unknown = this.target.requestPointerLock();
      // Newer browsers return a Promise that may reject (e.g. inside iframes).
      if (result instanceof Promise) result.catch(() => undefined);
    } catch {
      // Pointer lock unavailable: mouse-drag look still works.
    }
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.target.removeEventListener('mousedown', this.onMouseDown);
    this.target.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.lockListeners.clear();
    if (this.pointerLocked) document.exitPointerLock();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Typing in a text field (crew name) is not playing.
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    // F3 is "find again" in some browsers: the game uses it for the FPS panel.
    if (e.code === 'Space' || e.code === 'Tab' || e.code === 'F3') e.preventDefault();
    if (!e.repeat) {
      for (const action of Object.keys(keyBindings) as InputAction[]) {
        if ((keyBindings[action] as readonly string[]).includes(e.code)) this.queued.add(action);
      }
    }
    this.pressed.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressed.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.queued.clear();
    this.dragging = false;
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    // While playing, a click is the tool action; the first click only grabs the mouse.
    if (this.pointerLocked) {
      this.queued.add('tool');
      return;
    }
    this.dragging = true;
    this.requestPointerLock();
  };

  private readonly onMouseUp = (): void => {
    this.dragging = false;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked && !this.dragging) return;
    if (!this.lookFilter.accept(e.movementX, e.movementY)) return;
    this.lookX += e.movementX;
    this.lookY += e.movementY;
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoom += Math.sign(e.deltaY);
  };

  private readonly onPointerLockChange = (): void => {
    const locked = this.pointerLocked;
    if (!locked) this.dragging = false;
    this.lookFilter.reset();
    for (const listener of this.lockListeners) listener(locked);
  };
}
