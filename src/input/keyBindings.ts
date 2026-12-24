/** Provisional bindings (KeyboardEvent.code). Remapping comes later. */
export const keyBindings = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  jet: ['KeyF'],
  run: ['ShiftLeft', 'ShiftRight'],
  interact: ['KeyE'],
  inventory: ['Tab', 'KeyI'],
  rotate: ['KeyR'],
  /** Equipped tool (Pulsador push): left mouse button only, while playing (author's call: shoot with the mouse). */
  tool: [],
  scan: ['KeyQ'],
  journal: ['KeyJ'],
  trackRoute: ['Enter'],
  roverMission: ['KeyV'],
  /**
   * Slide on slopes. C, not Ctrl: Ctrl+W would close the browser tab while
   * running forward (browsers don't let pages block it).
   */
  slide: ['KeyC'],
  /** Sound on/off. */
  mute: ['KeyM'],
  /** US-01: FPS panel. */
  perf: ['F3'],
  page1: ['Digit1'],
  page2: ['Digit2'],
  page3: ['Digit3'],
  page4: ['Digit4'],
} as const satisfies Record<string, readonly string[]>;

export type InputAction = keyof typeof keyBindings;
