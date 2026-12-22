import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { createRandom, smoothstep } from '../utils/math.ts';

// Broad shoulders on the western rim, a double crest framing the pass and
// lower shelves in the south. No change on the pod plateau or at Collins.
const peaks = [
  [-57, -15, 16, 18, 6.2], [-59, 3, 12, 13, 3.4],
  [-28, -55, 12, 13, 5.8], [10, -59, 13, 14, 7.1],
  [21, -54, 10, 12, 3.3], [48, -33, 14, 15, 4.7],
  [49, 34, 17, 13, 3.7], [18, 57, 20, 15, 4.2],
  [-13, 57, 15, 12, 2.7], [-35, 49, 12, 14, 4.4],
] as const;

export function rimRelief(x: number, z: number, radius: number): number {
  if (radius < 43 || radius > 81) return 0;
  let lift = 0;
  for (const [cx, cz, width, depth, height] of peaks) {
    const u = (x - cx) / width;
    const v = (z - cz) / depth;
    const r2 = u*u + v*v;
    if (r2 >= 1) continue;
    const shoulder = 1 - r2;
    lift += height * shoulder * shoulder;
  }
  if (!lift) return 0;
  const broken = Math.sin(.54*x + .25*z) * Math.cos(.61*z - .21*x);
  return lift * (1 + .12*broken) * smoothstep(43, 52, radius);
}

const shale = new Color(0x595674);
const ochre = new Color(0xbe805b);
const chalk = new Color(0xe8dfc8);

export function paintBasin(out: Color, x: number, z: number, h: number, patch: number) {
  const r2 = x*x + z*z;
  if (r2 > 82*82) return;
  const radius = Math.sqrt(r2);
  const rim = smoothstep(40, 58, radius) * (1 - smoothstep(61, 82, radius));
  const layer = h + .035*x + .018*z + .48*patch;
  const stripe = smoothstep(.35, .94, Math.sin(layer*2.36));
  out.lerp(shale, rim * (.14 + .42*stripe));
  out.lerp(ochre, rim * .54 * (1-smoothstep(.3, 1.55, Math.abs(layer-4.9))));
  out.lerp(chalk, rim * .44 * smoothstep(7, 10, h));

  // Rays of ejecta radiate from Armstrong, fading into the central basin.
  const dx = x-24, dz = z+20;
  const d = Math.sqrt(dx*dx+dz*dz);
  if (d < 38) {
    const a = Math.atan2(dz,dx);
    const rays = Math.sin(13*a+.4*patch) + .6*Math.sin(23*a);
    const fan = smoothstep(8,11,d)*(1-smoothstep(12,38,d));
    out.lerp(chalk, fan*(.13+.42*smoothstep(.52,1.48,rays)));
    out.lerp(shale, .27*(1-smoothstep(3,9,d)));
  }
}

// A seamless print of overlapping pits and mineral chips. Baked once, with
// mipmaps so fine grains disappear smoothly at grazing camera angles.
export function regolithPrint() {
  const size = 512;
  const random = createRandom(19690720);
  const pixels = new Uint8Array(size*size*4);
  function write(i: number, value: number) {
    const v = Math.max(0,Math.min(255,Math.round(value)));
    pixels[i] = pixels[i+1] = pixels[i+2] = v;
    pixels[i+3] = 255;
  }
  for (let i=0; i<pixels.length; i+=4) write(i, 236+random()*18);
  for (let n=0; n<1400; n++) {
    const cx = Math.floor(random()*size), cz = Math.floor(random()*size);
    const pit = n<58;
    const radius = pit ? 4+random()*12 : 1+random()**3*4;
    const squash = pit ? .84 : .42+random()*.42;
    const angle = random()*Math.PI, s = Math.sin(angle), c = Math.cos(angle);
    const edge = Math.ceil(radius*1.3);
    for (let z=-edge; z<=edge; z++) for (let x=-edge; x<=edge; x++) {
      const u = (x*c+z*s)/radius, v = (z*c-x*s)/(radius*squash);
      const r = Math.sqrt(u*u+v*v);
      if (r>1) continue;
      const i = 4*(((cz+z+size)%size)*size+(cx+x+size)%size);
      const shade = pit ? (r<.73 ? -22-17*u : 9+12*u) : (u+v>.25 ? 14 : -38);
      write(i, pixels[i]!+shade*(1-smoothstep(.8,1,r)));
    }
  }
  const map = new DataTexture(pixels,size,size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
