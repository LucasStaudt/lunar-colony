import { Color, type DepthTexture, type PerspectiveCamera, ShaderMaterial, Vector2, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { palette } from './palette.ts';

/**
 * One full-screen pass that turns the render into a "printed page"
 * (ART_BIBLE §1, §8):
 *  - ink outlines from depth discontinuities and creases (Laplacian of 1/z,
 *    which is flat on planes, so large surfaces stay clean),
 *  - colour grade: cool petrol shadows, warm cream highlights, slight desaturation,
 *  - paper grain and a soft ink vignette.
 * Works in linear space until the final tone mapping and display conversion.
 */
const shader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    resolution: { value: new Vector2(1, 1) },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 900 },
    inkColor: { value: new Color(palette.ink) },
    shadowTint: { value: new Color(0.8, 0.92, 1.0) },
    highlightTint: { value: new Color(1.0, 0.99, 0.95) },
    outlineStrength: { value: 0.85 },
    outlineWidth: { value: 1.0 },
    grain: { value: 0.045 },
    vignette: { value: 0.32 },
    saturation: { value: 0.9 },
    time: { value: 0 },
    rim: {value:new Vector2()},
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 resolution;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform vec3 inkColor;
    uniform vec3 shadowTint;
    uniform vec3 highlightTint;
    uniform float outlineStrength;
    uniform float outlineWidth;
    uniform float grain;
    uniform float vignette;
    uniform float saturation;
    uniform float time;
    uniform vec2 rim;
    varying vec2 vUv;

    // Positive view distance in world units.
    float viewDist(vec2 uv) {
      float d = texture2D(tDepth, uv).r;
      return -perspectiveDepthToViewZ(d, cameraNear, cameraFar);
    }

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // --- Ink outline ---
      vec2 px = outlineWidth / resolution;
      float zc = viewDist(vUv);
      float zl = viewDist(vUv - vec2(px.x, 0.0));
      float zr = viewDist(vUv + vec2(px.x, 0.0));
      float zd = viewDist(vUv - vec2(0.0, px.y));
      float zu = viewDist(vUv + vec2(0.0, px.y));
      // Inverse depth is affine across a plane in screen space.
      float ic = 1.0 / zc;
      float lap = abs((1.0 / zl + 1.0 / zr + 1.0 / zd + 1.0 / zu) - 4.0 * ic) / ic;
      // Silhouettes: the nearer side of a big depth jump draws the line.
      float nearest = min(min(zl, zr), min(zd, zu));
      float silhouette = step(1.12, max(max(zl, zr), max(zd, zu)) / zc) * step(zc, nearest * 1.001 + 0.001);
      float crease = smoothstep(0.035, 0.09, lap);
      float edge = max(silhouette, crease);
      // Fade lines with distance so far terrain stays calm; never outline the sky.
      float far = smoothstep(55.0, 140.0, zc);
      float isSky = step(cameraFar * 0.98, zc);
      edge *= (1.0 - far) * (1.0 - isSky) * outlineStrength;
      col = mix(col, inkColor * 0.35, edge);

      // --- Colour grade ---
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col *= mix(shadowTint, highlightTint, smoothstep(0.02, 0.45, lum));
      col = mix(vec3(lum), col, saturation);

      // Only soften the far field during the crossing. Keep the suit and ground sharp.
      if(rim.x>0.0){
        float mist=smoothstep(10.0,32.0,zc)*rim.x;
        vec3 dust=mix(vec3(.043,.087,.155),vec3(.49,.56,.59),rim.y);
        col=mix(col,dust,mist*(1.0-.42*smoothstep(.64,1.0,vUv.y)));
      }
      // --- Paper grain + vignette ---
      float n = hash(vUv * resolution + fract(time * 7.0) * 100.0) - 0.5;
      col += n * grain * (0.35 + lum);
      vec2 v = vUv - 0.5;
      float vig = smoothstep(0.35, 0.85, length(v * vec2(resolution.x / resolution.y, 1.0)));
      col = mix(col, inkColor * 0.25, vig * vignette);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export class StylizePass extends ShaderPass {
  private readonly camera: PerspectiveCamera;

  constructor(camera: PerspectiveCamera) {
    super(new ShaderMaterial(shader));
    this.camera = camera;
  }

  setHorizon(d:number,light:number){
    (this.uniforms['rim']!.value as Vector2).set(d,light);
  }
  setTime(seconds: number): void {
    this.uniforms['time']!.value = seconds;
  }

  override setSize(width: number, height: number): void {
    (this.uniforms['resolution']!.value as Vector2).set(width, height);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    this.uniforms['tDepth']!.value = readBuffer.depthTexture as DepthTexture | null;
    this.uniforms['cameraNear']!.value = this.camera.near;
    this.uniforms['cameraFar']!.value = this.camera.far;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }
}
