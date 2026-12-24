/**
 * Controller support (23/12). Reads the standard gamepad layout once per
 * frame and turns it into what the game already understands: the same keys,
 * plus analog walking and camera. No gameplay rules here, and no DOM, so it
 * can be tested with a fake pad (tests/gamepad.test.ts).
 */
export type PadMode = 'play' | 'journal' | 'menu' | 'name';
export type MenuCommand = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'toggle';

export interface PadSnapshot {
  readonly id: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}

export interface PadHost {
  mode(): PadMode;
  /** Same as a key on the keyboard. */
  key(code: string, down: boolean): void;
  /** Same as the left mouse button. */
  fire(): void;
  /** The trigger is being kept down. */
  holdFire?(on: boolean): void;
  move(forward: number, strafe: number): void;
  look(dx: number, dy: number): void;
  menu(command: MenuCommand): void;
  /** Journal pages: -1 back, 1 forward. */
  page(step: -1 | 1): void;
  pause(): void;
  /** First input from a pad: its name, for the button labels. */
  woke(id: string): void;
}

export const padConfig = {
  deadZone: 0.18,
  /** Look speed at full tilt, in mouse pixels per second. */
  lookSpeed: 1050,
  lookCurve: 1.9,
  verticalLook: 0.62,
  trigger: 0.4,
  /** Menu repeat while the stick or D-pad is held. */
  repeatDelay: 0.4,
  repeatEvery: 0.12,
} as const;

const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, up: 12, down: 13, left: 14, right: 15 } as const;

/** Buttons that are simply a key while playing. */
const playKeys: readonly (readonly [number, string])[] = [
  [B.a, 'Space'], [B.x, 'KeyE'], [B.b, 'KeyC'], [B.y, 'KeyQ'], [B.lb, 'ShiftLeft'], [B.rb, 'KeyR'], [B.lt, 'KeyF'],
  [B.back, 'KeyJ'], [B.up, 'KeyV'], [B.down, 'KeyI'],
];
/** The three answers of a conversation share the D-pad (up also tracks the rover). */
const choiceKeys: readonly (readonly [number, string])[] = [[B.left, 'Digit1'], [B.up, 'Digit2'], [B.right, 'Digit3']];

/** Radial dead zone, rescaled so the edge of the zone is zero. */
export function stick(x: number, y: number, dead: number = padConfig.deadZone): { x: number; y: number; length: number } {
  const raw = Math.hypot(x, y);
  if (raw <= dead) return { x: 0, y: 0, length: 0 };
  const length = Math.min(1, (raw - dead) / (0.96 - dead));
  return { x: (x / raw) * length, y: (y / raw) * length, length };
}

export class GamepadInput {
  private readonly host: PadHost;
  private down: boolean[] = [];
  /** Keys this pad is holding, by button, so a release always matches its press. */
  private readonly held = new Map<string, string>();
  private running = false;
  private repeat = 0;
  private lastDir: MenuCommand | undefined;

  constructor(host: PadHost) {
    this.host = host;
  }

  /** Lets go of everything (pad unplugged, window lost focus). */
  release(): void {
    for (const code of this.held.values()) this.host.key(code, false);
    this.held.clear();
    this.running = false;
    this.down = [];
    this.host.move(0, 0);
  }

  private hold(slot: string, code: string, on: boolean): void {
    const now = this.held.get(slot);
    if (on && now === undefined) {
      this.held.set(slot, code);
      this.host.key(code, true);
    } else if (!on && now !== undefined) {
      this.held.delete(slot);
      this.host.key(now, false);
    }
  }

  private tap(code: string): void {
    this.host.key(code, true);
    this.host.key(code, false);
  }

  update(pad: PadSnapshot | undefined, dt: number): void {
    if (!pad) {
      if (this.down.length) this.release();
      return;
    }
    const c = padConfig;
    const now = pad.buttons.map((b, i) => (i === B.lt || i === B.rt ? b.value > c.trigger || (b.pressed && b.value === 0) : b.pressed));
    const hit = (i: number): boolean => !!now[i] && !this.down[i];
    const left = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0), right = stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    if (now.some((v, i) => v && !this.down[i]) || left.length > 0.25 || right.length > 0.25) this.host.woke(pad.id);

    // Whatever was pressed is let go, whichever screen is up by now.
    for (const slot of [...this.held.keys()]) {
      const i = Number(slot.split(':')[0]);
      if (slot !== 'run' && !now[i]) this.hold(slot, '', false);
    }

    const mode = this.host.mode();
    const playing = mode === 'play';
    this.host.move(playing ? -left.y : 0, playing ? left.x : 0);
    if (playing) {
      const k = right.length > 0 ? (c.lookSpeed * right.length ** c.lookCurve * dt) / right.length : 0;
      if (k > 0) this.host.look(right.x * k, right.y * k * c.verticalLook);
      for (const [i, code] of playKeys) if (hit(i)) this.hold(`${i}:key`, code, true);
      for (const [i, code] of choiceKeys) if (hit(i)) this.hold(`${i}:choice`, code, true);
      if (hit(B.rt)) this.host.fire();
      this.host.holdFire?.(!!now[B.rt]);
      // Stick click: run until the stick is let go.
      if (hit(B.l3)) this.running = !this.running;
      if (left.length === 0) this.running = false;
      this.hold('run', 'ShiftLeft', this.running);
      if (hit(B.start)) this.host.pause();
    } else {
      this.running = false;
      this.host.holdFire?.(false);
      this.hold('run', '', false);
      this.navigate(mode, now, hit, left, dt);
    }
    this.down = now;
  }

  private navigate(mode: PadMode, now: readonly boolean[], hit: (i: number) => boolean, left: { x: number; y: number; length: number }, dt: number): void {
    const { host } = this;
    if (mode === 'name') {
      if (hit(B.a) || hit(B.start)) host.menu('confirm');
      return;
    }
    const flick = left.length > 0.6;
    const vertical = Math.abs(left.y) >= Math.abs(left.x);
    const dir: MenuCommand | undefined = now[B.up] || (flick && vertical && left.y < 0) ? 'up'
      : now[B.down] || (flick && vertical && left.y > 0) ? 'down'
      : now[B.left] || (flick && !vertical && left.x < 0) ? 'left'
      : now[B.right] || (flick && !vertical && left.x > 0) ? 'right' : undefined;
    let step = false;
    if (dir !== this.lastDir) {
      step = dir !== undefined;
      this.repeat = padConfig.repeatDelay;
    } else if (dir) {
      this.repeat -= dt;
      if (this.repeat <= 0) {
        step = true;
        this.repeat = padConfig.repeatEvery;
      }
    }
    this.lastDir = dir;
    if (mode === 'journal') {
      if (step && (dir === 'up' || dir === 'down')) this.tap(dir === 'up' ? 'KeyW' : 'KeyS');
      if (hit(B.a)) this.tap('Enter');
      if (hit(B.lb) || (step && dir === 'left')) host.page(-1);
      if (hit(B.rb) || (step && dir === 'right')) host.page(1);
      if (hit(B.b) || hit(B.back)) this.tap('KeyJ');
      if (hit(B.start)) host.pause();
      return;
    }
    if (step && dir) host.menu(dir);
    if (hit(B.a)) host.menu('confirm');
    if (hit(B.b)) host.menu('back');
    if (hit(B.start)) host.menu('toggle');
  }
}
