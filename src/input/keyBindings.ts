/** Provisional bindings (KeyboardEvent.code). Remapping comes later. */
export const keyBindings = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  run: ['ShiftLeft', 'ShiftRight'],
  interact: ['KeyE'],
  inventory: ['Tab', 'KeyI'],
  rotate: ['KeyR'],
  /** Equipped tool (Pulsador push). Left mouse button also triggers it while playing. */
  tool: ['KeyF'],
  scan: ['KeyQ'],
  journal: ['KeyJ'],
  /**
   * Slide on slopes. C, not Ctrl: Ctrl+W would close the browser tab while
   * running forward (browsers don't let pages block it).
   */
  slide: ['KeyC'],
  /** Sound on/off. */
  mute: ['KeyM'],
  page1: ['Digit1'],
  page2: ['Digit2'],
  page3: ['Digit3'],
} as const satisfies Record<string, readonly string[]>;

export type InputAction = keyof typeof keyBindings;
