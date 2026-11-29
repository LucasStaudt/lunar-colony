import { AdditiveBlending, CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';

let shared: CanvasTexture | null = null;

/** Soft radial gradient generated at runtime (no external asset). Shared by all glows. */
function glowTexture(): CanvasTexture {
  if (shared) return shared;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  shared = new CanvasTexture(canvas);
  shared.colorSpace = SRGBColorSpace;
  return shared;
}

/** Billboard glow used for beacons and lamps. Size in meters. */
export function createGlow(color: number, size: number): Sprite {
  const sprite = new Sprite(
    new SpriteMaterial({ map: glowTexture(), color, blending: AdditiveBlending, depthWrite: false, transparent: true }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

/** Releases the shared texture (call once on teardown). */
export function disposeGlowTexture(): void {
  shared?.dispose();
  shared = null;
}
