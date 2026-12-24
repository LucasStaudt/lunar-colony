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
  /** A controller is in use: playing does not need the mouse. */
  padActive = false;
  private padLocked = false;
  private mouseFire = false;
  private padFire = false;
  private stickForward = 0;
  private stickStrafe = 0;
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

  /** Playing: the mouse is held by the game, or a controller took over. */
  get pointerLocked(): boolean {
    return this.padLocked || this.mouseLocked;
  }

  private get mouseLocked(): boolean {
    return document.pointerLockElement === this.target;
  }

  private setPadLock(on: boolean): void {
    if (on === this.padLocked) return;
    const before = this.pointerLocked;
    this.padLocked = on;
    if (this.pointerLocked !== before) for (const listener of this.lockListeners) listener(!before);
  }

  /** Pause: lets go of the mouse and of the controller. */
  releasePointer(): void {
    if (this.mouseLocked) document.exitPointerLock();
    this.setPadLock(false);
  }

  /** Left stick, -1 to 1 (0, 0 = let go). */
  setStick(forward: number, strafe: number): void {
    this.stickForward = forward;
    this.stickStrafe = strafe;
  }

  /** Right stick, already in mouse pixels. */
  addLook(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  /** Mouse button or trigger kept down (the Lance fires on while it is). */
  get firing(): boolean {
    return this.pointerLocked && (this.mouseFire || this.padFire);
  }

  setPadFire(on: boolean): void {
    this.padFire = on;
  }

  /** The trigger: same as the left mouse button while playing. */
  fire(): void {
    if (this.pointerLocked) this.queued.add('tool');
  }

  /** Forward/back or right/left from -1 to 1: keys are all or nothing, the stick is not. */
  axis(which: 'forward' | 'strafe'): number {
    const [plus, minus, tilt] = which === 'forward' ? (['forward', 'back', this.stickForward] as const) : (['right', 'left', this.stickStrafe] as const);
    const keys = Number(this.held(plus)) - Number(this.held(minus));
    return keys || tilt;
  }

  isDown(action: InputAction): boolean {
    if (action === 'forward' && this.stickForward > 0.45) return true;
    if (action === 'back' && this.stickForward < -0.45) return true;
    if (action === 'right' && this.stickStrafe > 0.45) return true;
    if (action === 'left' && this.stickStrafe < -0.45) return true;
    return this.held(action);
  }

  private held(action: InputAction): boolean {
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
    if (this.mouseLocked) return;
    if (this.padActive) {
      this.setPadLock(true);
      return;
    }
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
    if (this.mouseLocked) document.exitPointerLock();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Typing in a text field (crew name) is not playing.
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    // F3 is "find again" in some browsers: the game uses it for the FPS panel.
    // Arrows would scroll the page around the game when it is embedded in one.
    const scrolls = this.mouseLocked && e.code.startsWith('Arrow');
    if (e.code === 'Space' || e.code === 'Tab' || e.code === 'F3' || scrolls) e.preventDefault();
    if (!e.repeat) {
      for (const action of Object.keys(keyBindings) as InputAction[]) {
        if ((keyBindings[action] as readonly string[]).includes(e.code)) this.queued.add(action);
      }
    }
    this.pressed.add(e.code);
    // The browser only handles Esc by itself when it holds the mouse.
    if (e.code === 'Escape' && this.padLocked) this.releasePointer();
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressed.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.queued.clear();
    this.dragging = this.mouseFire = this.padFire = false;
    this.setStick(0, 0);
    if (this.padLocked) this.setPadLock(false);
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    // While playing, a click is the tool action; the first click only grabs the mouse.
    if (this.mouseLocked) {
      this.queued.add('tool');
      this.mouseFire = true;
      return;
    }
    this.dragging = true;
    this.requestPointerLock();
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseFire = false;
    this.dragging = false;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.mouseLocked && !this.dragging) return;
    if (!this.lookFilter.accept(e.movementX, e.movementY)) return;
    this.lookX += e.movementX;
    this.lookY += e.movementY;
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoom += Math.sign(e.deltaY);
  };

  private readonly onPointerLockChange = (): void => {
    const locked = this.mouseLocked;
    if (!locked) this.dragging = this.mouseFire = false;
    this.lookFilter.reset();
    // The mouse takes over from the controller without a pause in between.
    const already = this.padLocked;
    this.padLocked = false;
    if (already && locked) return;
    for (const listener of this.lockListeners) listener(locked);
  };
}
