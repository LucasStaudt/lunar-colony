import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  SphereGeometry,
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
import {nebulaDome} from './OrbitalSky.ts';
import { createRandom } from '../utils/math.ts';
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
  sky.add(stars, nebulaDome(radius * .99));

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
  const arc = sky.getObjectByName('galactic-arc') as Mesh<SphereGeometry, MeshBasicMaterial>;
  arc.material.opacity = 0.96 - daylight * 0.38;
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
