import type { InputManager } from '../../input/InputManager.ts';
import type { MoveIntent } from '../../player/PlayerController.ts';

/** Actions swallowed while the opening, the name card or the sleep black-out has control. */
const LOCKED_ACTIONS = ['jump', 'tool', 'interact', 'scan', 'journal', 'inventory'] as const;

export interface MoveBlocks {
  /** Opening, naming, sleeping or blacking out: nothing works. */
  readonly locked: boolean;
  /** Journal open: stand still, no jump. */
  readonly reading: boolean;
  /** In the rover: W/S and A/D go to the rover; no jumping or shooting. */
  readonly driving: boolean;
}

/**
 * Fixed step: keys → the player's move intent, relative to the camera on the
 * ground plane (US-02: moved out of Game.ts). Returns the raw axes too, for
 * the rover.
 */
export function readMoveInput(input: InputManager, forwardX: number, forwardZ: number, blocks: MoveBlocks, intent: MoveIntent): { forward: number; strafe: number } {
  const forward = (input.isDown('forward') ? 1 : 0) - (input.isDown('back') ? 1 : 0);
  const strafe = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
  let mx = forwardX * forward - forwardZ * strafe;
  let mz = forwardZ * forward + forwardX * strafe;
  const len = Math.hypot(mx, mz);
  if (len > 1) {
    mx /= len;
    mz /= len;
  }
  const { locked, reading, driving } = blocks;
  if (locked) for (const action of LOCKED_ACTIONS) input.consumePress(action);
  if (driving) {
    input.consumePress('jump');
    input.consumePress('tool');
  }
  const still = reading || locked || driving;
  intent.moveX = still ? 0 : mx;
  intent.moveZ = still ? 0 : mz;
  intent.run = input.isDown('run');
  intent.slidePressed = input.consumePress('slide') && !still;
  intent.blockSlide = still;
  intent.jumpPressed = input.consumePress('jump') && !reading && !locked;
  intent.jumpHeld = input.isDown('jump');
  return { forward, strafe };
}
