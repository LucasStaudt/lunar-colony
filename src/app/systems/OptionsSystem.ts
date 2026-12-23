import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { InputManager } from '../../input/InputManager.ts';
import type { CameraRig } from '../../rendering/CameraRig.ts';
import type { Lighting } from '../../rendering/Lighting.ts';
import { DynamicResolution } from '../../rendering/dynamicResolution.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { type GameSettings, graphicsPreset, loadSettings, saveSettings } from '../../settings/settings.ts';
import type { HUD } from '../../ui/HUD.ts';
import { PerfOverlay } from '../../ui/PerfOverlay.ts';

export interface OptionsHost {
  readonly container: HTMLElement;
  readonly hud: HUD;
  readonly input: InputManager;
  readonly audio: AudioEngine;
  readonly cameraRig: CameraRig;
  readonly renderer: Renderer;
  readonly lighting: Lighting;
}

/**
 * Player options (US-02: moved out of Game.ts): loads them, applies them to
 * sound, mouse look and graphics, keeps the options page and the saved copy
 * in step, runs the FPS panel (US-01; F3 or the option) and the automatic
 * resolution (US-03).
 */
export class OptionsSystem {
  private readonly host: OptionsHost;
  private settings: GameSettings = loadSettings();
  private readonly perf: PerfOverlay;
  private readonly resolution = new DynamicResolution();
  private readonly refreshPanel: (s: GameSettings) => void;

  constructor(host: OptionsHost) {
    this.host = host;
    this.perf = new PerfOverlay(host.container);
    this.apply();
    this.refreshPanel = host.hud.attachOptions(this.settings, (s) => this.change(s));
  }

  get rumble(): boolean {
    return this.settings.rumble;
  }

  /** Per frame: F3, and the FPS panel's numbers. */
  update(realDelta: number): void {
    if (this.host.input.consumePress('perf')) {
      this.change({ ...this.settings, showFps: !this.settings.showFps });
      this.refreshPanel(this.settings);
    }
    const ms = realDelta * 1000;
    const { renderer } = this.host;
    if (this.settings.autoResolution && this.resolution.update(ms)) {
      renderer.setRenderScale(this.resolution.scale);
      const g = graphicsPreset(this.settings.graphics);
      this.host.lighting.setShadowQuality(g.shadows, this.resolution.scale <= 0.8 ? 1024 : g.shadowMapSize);
    }
    this.perf.frame(ms, renderer.frameInfo, renderer.scale);
  }

  dispose(): void {
    this.perf.dispose();
  }

  private change(s: GameSettings): void {
    const reset = s.graphics !== this.settings.graphics || s.autoResolution !== this.settings.autoResolution;
    this.settings = s;
    this.apply(reset);
    saveSettings(s);
  }

  private apply(reset = true): void {
    const { audio, cameraRig, renderer, lighting } = this.host;
    const s = this.settings;
    audio.setLevels(s.master, s.sfx, s.music, s.footsteps, s.voice);
    cameraRig.sensitivityScale = s.sensitivity;
    cameraRig.invertY = s.invertY;
    const g = graphicsPreset(s.graphics);
    renderer.setMaxPixelRatio(g.maxPixelRatio);
    // New quality or the option turned off: start again from full resolution.
    if (reset) {
      this.resolution.reset();
      renderer.setRenderScale(1);
    }
    if (reset) lighting.setShadowQuality(g.shadows, g.shadowMapSize);
    if (this.perf.shown !== s.showFps) this.perf.setVisible(s.showFps);
  }
}
