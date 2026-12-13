import type { SoundMode } from '../../audio/AudioEngine.ts';
import type { InputManager } from '../../input/InputManager.ts';
import { findFocus, type Interactable, type InteractionHandler, InteractionRouter, type Viewer } from '../../interaction/InteractionSystem.ts';
import type { HUD } from '../../ui/HUD.ts';
import { t } from '../../ui/strings.ts';

export interface InteractionFlowHost {
  readonly input: InputManager;
  readonly hud: HUD;
  /** Where the player stands and looks (camera forward on the ground). */
  viewer(out: Viewer): void;
  cycleSound(): SoundMode;
  /** Build mode owns the keys while it is on. */
  readonly construction: { readonly active: boolean; update(): void };
  readonly rover: { readonly driving: boolean; exit(): void };
  journalOpen(): boolean;
  /** The resource the player looks at gets a highlight. */
  setFocusedResource(id: string | null): void;
}

/**
 * Per frame: inventory and sound keys, build mode, what "E" can reach and
 * using it (US-02: moved out of Game.ts). Every system that offers "E" is an
 * `InteractionHandler`; the first one that owns an id wins.
 */
export class InteractionFlow {
  private readonly host: InteractionFlowHost;
  private readonly router = new InteractionRouter();
  private readonly interactables: Interactable[] = [];
  private readonly viewerPoint: Viewer = { x: 0, y: 0, z: 0, viewX: 0, viewZ: -1 };

  constructor(host: InteractionFlowHost, handlers: (InteractionHandler & { interactables(): Interactable[] })[]) {
    this.host = host;
    this.router.add(...handlers);
    for (const h of handlers) this.interactables.push(...h.interactables());
  }

  update(): void {
    const { input, hud } = this.host;
    if (input.consumePress('inventory')) hud.setInventoryOpen(!hud.inventoryOpen);
    if (input.consumePress('mute')) {
      const mode = this.host.cycleSound();
      hud.showToast(t(mode === 'all' ? 'toastSoundOn' : mode === 'sfx' ? 'toastSoundSfx' : 'toastSoundOff'));
    }
    const { construction, rover } = this.host;
    if (construction.active) {
      construction.update();
      return;
    }
    input.consumePress('rotate');
    if (rover.driving) {
      hud.setInteractPrompt('promptRoverExit');
      if (input.consumePress('interact')) rover.exit();
      return;
    }
    if (this.host.journalOpen()) {
      hud.setInteractPrompt(null);
      input.consumePress('interact');
      return;
    }

    const v = this.viewerPoint;
    this.host.viewer(v);
    const focus = findFocus(this.interactables, this.router.isAvailable, v);
    this.host.setFocusedResource(focus ? focus.id : null);
    hud.setInteractPrompt(focus ? this.router.promptFor(focus.id, focus.promptKey) : null);
    // Always consume the press, so one made with nothing in focus is not kept for later.
    if (input.consumePress('interact') && focus) this.router.use(focus.id);
  }
}
