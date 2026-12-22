import {
  AdditiveBlending, BackSide, CanvasTexture, Mesh, MeshBasicMaterial,
  SphereGeometry, SRGBColorSpace,
} from 'three';
import { createRandom, fbm, smoothstep } from '../utils/math.ts';

// Orthographic texture coordinates would squeeze the horizon. Map angular
// distance from the zenith instead, with no seam across the dust lanes.
const size = 768;
let painted: HTMLCanvasElement | undefined;

function paintSky(): HTMLCanvasElement {
  const field = document.createElement('canvas');
  field.width = field.height = size;
  const ctx = field.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  const random = createRandom(713);
  for (let j = 0; j < size; j++) {
    const y = 2 * j / size - 1;
    for (let i = 0; i < size; i++) {
      const x = 2 * i / size - 1;
      const altitude = 1 - Math.sqrt(x * x + y * y);
      if (altitude <= 0) continue;
      const u = .82 * x + .57 * y;
      const v = .82 * y - .57 * x;
      const warp = fbm(4 * u + 9, 4 * v + 6, 3);
      const cloud = fbm(8 * u + warp, 11 * v + 3 * warp, 4);
      const dust = fbm(26 * u, 32 * v + 5 * cloud, 3);
      const d = v + .34 * warp + .093 * Math.sin(6 * u) + .06;
      const rift = d + .12 * cloud + .045 * dust;
      const core = Math.exp(-24 * d * d) * (1 - .85 * Math.exp(-490 * rift * rift));
      const veil = Math.exp(-6 * d * d);
      const wisp = u - .44 + .21 * Math.sin(5 * v) + .44 * warp;
      const strand = Math.exp(-52 * wisp * wisp) * (.42 + cloud);
      const grain = Math.max(.08, .68 + 1.4 * cloud + .83 * dust + .1 * random());
      const light = smoothstep(.02, .31, altitude) *
        (.15 + .44 * veil + .9 * core + strand) * grain;
      const violet = smoothstep(-.35, .32, warp + .26 * Math.cos(u * 6 + v * 2));
      const k = (j * size + i) * 4;
      pixels.data[k] = light * (28 + 84 * violet + 34 * strand);
      pixels.data[k + 1] = light * (103 - 40 * violet + 24 * core);
      pixels.data[k + 2] = light * (178 + 38 * violet);
      pixels.data[k + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);

  // Keep fine stars sharp without paying for high-resolution noise.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  const brush = canvas.getContext('2d')!;
  brush.drawImage(field, 0, 0, canvas.width, canvas.height);
  brush.translate(size, size);
  brush.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7200; i++) {
    const u = random() * 2 - 1;
    const v = (random() + random() - 1) * (i % 3 ? .47 : 1.25) - .093 * Math.sin(6 * u) - .06;
    if (u * u + v * v > .88) continue;
    const x = size * (.82 * u - .57 * v);
    const y = size * (.57 * u + .82 * v);
    const bright = i % 97 === 0;
    const tint = i % 6 === 0 ? '#ffdcab' : i % 3 ? '#b0daff' : '#ebdcff';
    if (bright) {
      const glow = brush.createRadialGradient(x, y, 0, x, y, 10);
      glow.addColorStop(0, tint);
      glow.addColorStop(.22, tint + '55');
      glow.addColorStop(1, tint + '00');
      brush.globalAlpha = .78;
      brush.fillStyle = glow;
      brush.fillRect(x - 10, y - 10, 20, 20);
      brush.fillStyle = tint;
      brush.globalAlpha = .48;
      brush.fillRect(x - 4, y, 8, .8);
      brush.fillRect(x, y - 5, .8, 10);
    }
    brush.fillStyle = tint;
    brush.globalAlpha = bright ? 1 : .16 + .65 * random();
    const width = bright ? 1.8 : .55 + random();
    brush.fillRect(x - width / 2, y - width / 2, width, width);
  }
  return canvas;
}

export function nebulaDome(radius: number, rotation = 0, opacity = 1) {
  painted ??= paintSky();
  const texture = new CanvasTexture(painted);
  texture.colorSpace = SRGBColorSpace;
  const geometry = new SphereGeometry(radius, 72, 24, 0, 2 * Math.PI, 0, Math.PI / 2);
  const uv = geometry.getAttribute('uv');
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const angle = Math.atan2(pos.getZ(i), pos.getX(i));
    const r = .5 * (1 - uv.getY(i));
    uv.setXY(i, .5 + r * Math.cos(angle), .5 - r * Math.sin(angle));
  }
  const dome = new Mesh(geometry, new MeshBasicMaterial({
    map: texture, transparent: true, opacity, blending: AdditiveBlending,
    depthWrite: false, fog: false, side: BackSide,
  }));
  dome.rotation.y = rotation;
  dome.name = 'galactic-arc';
  dome.renderOrder = -10;
  return dome;
}

