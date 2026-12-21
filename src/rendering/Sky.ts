import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  PlaneGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  CanvasTexture,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import {gasGiant} from './OrbitalSky.ts';
import { createRandom, fbm, smoothstep } from '../utils/math.ts';
import { css, palette } from './palette.ts';

/**
 * Black sky with stars and a sun disc. The group is re-centred on the camera
 * every frame so the sky never gets closer.
 */
export function createSky(starCount: number, radius: number, sunDirection: Vector3): Group {
  const sky = new Group();
  sky.name = 'sky';

  const random = createRandom(1337);
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = random() * 2 - 1;
    const theta = random() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    positions[i * 3] = r * Math.cos(theta) * radius;
    positions[i * 3 + 1] = u * radius;
    positions[i * 3 + 2] = r * Math.sin(theta) * radius;
    // Warm, paper-like stars: no pure white points.
    const brightness = 0.3 + random() * random() * 0.6;
    colors[i * 3] = brightness * 0.95;
    colors[i * 3 + 1] = brightness * 0.9;
    colors[i * 3 + 2] = brightness * 0.78;
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  starGeometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const stars = new Points(
    starGeometry,
    new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false }),
  );
  sky.add(stars, galacticArc(radius * 0.99));
  sky.add(gasGiant(radius*.81,new Vector3(-.64,.67,-1)));

  // Sun: a crisp white-hot disc, a warm corona and long thin rays (no air on
  // the Moon: the sun is sharp, not a soft blob). Built along +Z inside a
  // group that is turned towards the sun every frame (it moves with the day).
  const sunDistance = radius * 0.9;
  const sun = new Group();
  sun.name = 'sun';
  const core = new Mesh(new CircleGeometry(11, 40), new MeshBasicMaterial({ color: palette.starWarm, fog: false }));
  core.position.set(0, 0, sunDistance);
  core.rotation.y = Math.PI; // face the centre
  sun.add(core);
  const corona = new Sprite(new SpriteMaterial({ map: sunTexture('corona'), color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  corona.scale.setScalar(120);
  const rays = new Sprite(new SpriteMaterial({ map: sunTexture('rays'), color: 0xffffff, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false, fog: false }));
  rays.scale.setScalar(330);
  for (const s of [corona, rays]) {
    s.position.set(0, 0, sunDistance * 0.995);
    sun.add(s);
  }
  rays.name = 'sun-rays';
  stars.name = 'stars';
  sky.add(sun);
  setSunDirection(sky, sunDirection);

  return sky;
}

// A painted strip wrapped over the zenith. Bake the dust lanes and pinprick
// stars once so the night sky costs one extra draw and no per-frame noise.
function galacticArc(radius: number) {
  const width = 1024, height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const horizon = smoothstep(0, 0.21, Math.min(u, 1 - u));
    const warm = smoothstep(0.33, 0.72, u);
    for (let y = 0; y < height; y++) {
      const v = y / height - 0.5;
      const cloud = fbm(x / 92, y / 76);
      const filament = fbm(x / 26, y / 18, 3);
      const offset = v + 0.26 * cloud + 0.06 * Math.sin(u * 21);
      const lane = 1 - 0.8 * Math.exp(-850 * (offset + filament * 0.13) ** 2);
      const glow = Math.exp(-24 * offset * offset) * lane;
      const light = horizon * (1 - smoothstep(0.32, 0.5, Math.abs(v))) *
        (0.18 + glow) * Math.max(0, 0.68 + 1.4 * cloud + filament);
      const i = (y * width + x) * 4;
      image.data[i] = (36 + 78 * warm) * light;
      image.data[i + 1] = (112 - 36 * warm) * light;
      image.data[i + 2] = 150 * light;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const random = createRandom(713);
  for (let i = 0; i < 1550; i++) {
    const x = width * (0.09 + 0.82 * random());
    const y = height * (0.5 + (random() + random() - 1) * 0.33);
    const bright = i % 47 === 0;
    ctx.fillStyle = i % 3 ? '#b8edff' : '#ffe4ac';
    ctx.globalAlpha = bright ? 0.94 : 0.2 + 0.52 * random();
    ctx.fillRect(x, y, 1, 1);
    if (bright) {
      ctx.globalAlpha = 0.46;
      ctx.fillRect(x - 1.5, y, 4, 1);
      ctx.fillRect(x, y - 2.5, 1, 6);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const geometry = new PlaneGeometry(1, 1, 64, 12);
  const points = geometry.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const angle = (points.getX(i) + 0.5) * Math.PI;
    const latitude = points.getY(i) * 0.8;
    const r = radius * Math.cos(latitude);
    points.setXYZ(i, r * Math.cos(angle), r * Math.sin(angle), radius * Math.sin(latitude));
  }
  const arc = new Mesh(geometry, new MeshBasicMaterial({
    map, transparent: true, blending: AdditiveBlending, depthWrite: false,
    fog: false, side: DoubleSide,
  }));
  arc.material.forceSinglePass = true;
  arc.rotation.set(0.14, 0.57, 0, 'YXZ');
  arc.name = 'galactic-arc';
  return arc;
}

const FORWARD = new Vector3(0, 0, 1);

function setSunDirection(sky: Group, direction: Vector3): void {
  const sun = sky.getObjectByName('sun');
  if (sun) sun.quaternion.setFromUnitVectors(FORWARD, direction);
}

/**
 * Per frame: turn the rays slowly, follow the sun across the sky, and let
 * the stars come out at night (they are dimmer by day, as if the eye were
 * adjusted to the bright ground — the Moon's sky itself is always black).
 */
export function updateSky(sky: Group, elapsed: number, sunDirection: Vector3, daylight: number): void {
  const arc = sky.getObjectByName('galactic-arc') as Mesh<PlaneGeometry, MeshBasicMaterial>;
  arc.material.opacity = 0.92 - daylight * 0.36;
  const rays = sky.getObjectByName('sun-rays') as Sprite | undefined;
  if (rays) rays.material.rotation = elapsed * 0.01;
  setSunDirection(sky, sunDirection);
  const sun = sky.getObjectByName('sun');
  // Sinking under the horizon: gone (terrain does not reach the sky sphere).
  if (sun) sun.visible = sunDirection.y > -0.04;
  const stars = sky.getObjectByName('stars') as Points | undefined;
  if (stars) (stars.material as PointsMaterial).color.setScalar(1.35 - daylight * 0.55);
}

/**
 * Painted sun layers. Corona: warm falloff around a hot centre. Rays: a
 * printed starburst — few long spikes, many short — like a lens/ink flare.
 */
function sunTexture(kind: 'corona' | 'rays'): CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  if (ctx) {
    if (kind === 'corona') {
      const g = ctx.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255,248,230,1)');
      g.addColorStop(0.09, 'rgba(255,240,205,0.95)');
      g.addColorStop(0.16, css.ember);
      g.addColorStop(0.35, 'rgba(224,168,58,0.25)');
      g.addColorStop(1, 'rgba(224,168,58,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    } else {
      const random = createRandom(9);
      ctx.translate(c, c);
      ctx.globalCompositeOperation = 'lighter';
      const spikes = 28;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + random() * 0.08;
        const long = i % 7 === 0;
        const len = c * (long ? 0.98 : 0.25 + random() * 0.35);
        const width = long ? 3.2 : 1.4 + random();
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0, 'rgba(255,240,205,0.9)');
        g.addColorStop(0.3, long ? 'rgba(224,168,58,0.55)' : 'rgba(224,168,58,0.35)');
        g.addColorStop(1, 'rgba(224,168,58,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
    }
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}
