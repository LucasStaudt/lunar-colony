import {
  type Color,
  DepthTexture,
  HalfFloatType,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  type Scene,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { GameConfig } from '../app/gameConfig.ts';
import { StylizePass } from './StylizePass.ts';

/**
 * Owns the WebGL renderer, the main camera, the post-processing chain and
 * viewport resizing. Chain: RenderPass → StylizePass (ink and display conversion).
 */
export class Renderer {
  readonly camera: PerspectiveCamera;
  private readonly webgl: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly stylize: StylizePass;
  private readonly renderPass: RenderPass;
  private readonly container: HTMLElement;
  private maxPixelRatio: number;
  /** US-03: automatic resolution scale (1 = full). */
  private renderScale = 1;
  private readonly resizeObserver: ResizeObserver;
  private resizePending = true;

  constructor(container: HTMLElement, scene: Scene, config: GameConfig) {
    this.container = container;
    this.maxPixelRatio = config.render.maxPixelRatio;

    this.webgl = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.webgl.setClearColor(config.render.clearColor);
    // Neutral keeps the palette's hues; ACES would shift oranges and creams.
    this.webgl.toneMapping = NeutralToneMapping;
    this.webgl.toneMappingExposure = config.render.exposure;
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = PCFShadowMap;
    // The FPS panel counts every pass of a frame, so reset per frame by hand.
    this.webgl.info.autoReset = false;
    container.appendChild(this.webgl.domElement);

    const { fov, near, far } = config.camera;
    this.camera = new PerspectiveCamera(fov, 1, near, far);

    // Composer buffers need a depth texture for the ink outlines, and MSAA
    // because the renderer's own antialias does not reach them.
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    target.depthTexture = new DepthTexture(1, 1);
    this.composer = new EffectComposer(this.webgl, target);
    this.renderPass = new RenderPass(scene, this.camera);
    this.stylize = new StylizePass(this.camera);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.stylize);
    // The last pass writes directly to the screen. Keep the scene in the
    // same multisampled depth target each frame, including after a resize.
    this.stylize.needsSwap = false;

    this.resizeObserver = new ResizeObserver(() => { this.resizePending = true; });
    this.resizeObserver.observe(container);
    this.resize();
  }

  get canvas(): HTMLCanvasElement {
    return this.webgl.domElement;
  }

  render(elapsed: number, cutaway?: Scene, haze=0,daylight=1): void {
    this.stylize.setHorizon(haze,daylight);
    // Resizing clears the drawing buffer. Only do it immediately before drawing.
    if (this.resizePending) this.resize();
    this.webgl.info.reset();
    this.stylize.setTime(elapsed);
    const world = this.renderPass.scene;
    if (cutaway) this.renderPass.scene = cutaway;
    try {
      this.composer.render();
    } finally {
      this.renderPass.scene = world;
    }
  }

  /** Draw calls and triangles of the last frame (all passes), for the FPS panel. */
  get frameInfo(): { calls: number; triangles: number } {
    return this.webgl.info.render;
  }

  /** Options → graphics: fewer pixels on slower machines. */
  setMaxPixelRatio(max: number): void {
    if (max === this.maxPixelRatio) return;
    this.maxPixelRatio = max;
    this.resizePending = true;
  }

  /** US-03: automatic resolution, a fraction of the preset's pixels. */
  setRenderScale(scale: number): void {
    if (scale === this.renderScale) return;
    this.renderScale = scale;
    this.resizePending = true;
  }

  get scale(): number {
    return this.renderScale;
  }

  private pixelRatio(): number {
    return Math.min(window.devicePixelRatio, this.maxPixelRatio) * this.renderScale;
  }

  /** Background behind the sky (changes with day and night). */
  setClearColor(color: Color): void {
    this.webgl.setClearColor(color);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.stylize.dispose();
    this.composer.dispose();
    this.webgl.dispose();
    this.webgl.domElement.remove();
  }

  private readonly resize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.resizePending = false;
    // The canvas fills the viewport via CSS. Both passes use actual pixels at DPR 1.
    const ratio = this.pixelRatio();
    const w = Math.max(1, Math.floor(width * ratio));
    const h = Math.max(1, Math.floor(height * ratio));
    if (this.canvas.width !== w || this.canvas.height !== h) this.webgl.setSize(w, h, false);
    // Only the scene pass uses geometry and depth. Avoid multisampling the
    // full-screen ink pass, and release MSAA when adaptive resolution drops.
    this.composer.renderTarget1.samples = 0;
    this.composer.renderTarget2.samples = this.renderScale < 0.9 ? 0 : 4;
    this.composer.setSize(w, h);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };
}
