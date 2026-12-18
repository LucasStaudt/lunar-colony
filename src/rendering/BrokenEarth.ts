import {
  CanvasTexture, Color, DodecahedronGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, NoColorSpace, Object3D, RepeatWrapping, Vector2, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { Impactor } from './Impactor.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { css, palette } from './palette.ts';

// Surface and shader share the strike longitude and latitude.
const strike = { lon: -56, lat: -13 };
export const EARTH_DIRECTION = new Vector3(0.3, 0.42, 0.86).normalize();

/** North stays up in the opening shot. The front of a Three sphere is u=.25.
 * Centre the Atlantic, keeping both South America and Africa in view. */
export class BrokenEarth {
  readonly root = new Group();
  private readonly fragments: InstancedMesh;
  private readonly impact = { value: 12 };
  private readonly air;
  private incoming?: Impactor;
  private readonly contact = new Vector3(
    -Math.cos((122 + strike.lon)*Math.PI/180)*Math.cos(strike.lat*Math.PI/180),
    Math.sin(strike.lat*Math.PI/180),1.04,
  );
  private readonly radius: number;
  private readonly time = { value: 0 };
  constructor(distance: number) {
    this.root.name = 'broken-earth';
    this.root.position.copy(EARTH_DIRECTION).multiplyScalar(distance);
    this.root.quaternion.setFromRotationMatrix(new Matrix4().lookAt(
      EARTH_DIRECTION.clone().negate(), new Vector3(), new Vector3(0, 1, 0),
    ));
    const radius = this.radius = distance * 0.126;
    const { texture: land, damage } = atlas();
    const surface = new ShaderMaterial({
      uniforms: {
        epicenter: { value: new Vector2((122 + strike.lon) / 360, (90 + strike.lat) / 180) },
        age: this.impact, land: { value: land }, vapor: { value: clouds() }, fault: { value: damage }, time: this.time,
      },
      vertexShader: `
        varying vec2 st;
        varying vec3 n;
        void main() {
          st = uv;
          n = normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform vec2 epicenter;
        uniform sampler2D land, vapor, fault;
        uniform float time, age;
        varying vec2 st;
        varying vec3 n;
        // Turbulence follows the weather, independent of the slow globe rotation.
        float hash(vec2 p) {
          vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
          q += dot(q, q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float haze(vec2 p) {
          vec2 v = floor(p), f = fract(p);
          f = f*f*(3.-2.*f);
          return mix(mix(hash(v),hash(v+vec2(1.,0.)),f.x),
                     mix(hash(v+vec2(0.,1.)),hash(v+vec2(1.,1.)),f.x), f.y);
        }
        void main(){
          vec3 N = normalize(n);
          float light = dot(N, normalize(vec3(-.63,.56,.57)));
          float day = smoothstep(-.22,.34,light);
          vec2 uv = st + vec2(.013*sin(.008*time)*smoothstep(3.,12.,age),0.);
          vec3 base = texture2D(land,uv).rgb;
          vec3 wound = texture2D(fault,uv).rgb;
          float earth = smoothstep(-.025,.055,base.g-base.b);
          vec2 d = (uv - epicenter)*vec2(352.,180.);
          float dist = length(d);
          float burned = 1.-smoothstep(10.,34.,dist);
          float rock = haze(uv*vec2(122.,61.))*.62 + haze(uv*vec2(334.,167.))*.38;
          float lum = dot(base,vec3(.25,.56,.19));
          vec3 continent = mix(vec3(.098,.042,.049),vec3(.51,.242,.086),rock);
          continent *= .53+lum*1.8;
          vec3 ocean = base*vec3(.71,.52,.62) + vec3(.014,.016,.035);
          vec3 color = mix(ocean,continent,earth);
          color *= mix(vec3(.06,.064,.142),vec3(.66+.36*max(light,0.)),day);
          color = mix(color, vec3(.024,.009,.018),clamp(.78*burned + .8*wound.b,0.,1.));

          vec2 wind = uv + vec2(.00044*time,0.);
          float clouds = texture2D(vapor,wind).a;
          vec2 p = wind*vec2(17.,16.);
          p.y += .47*sin(p.x*3.1)+.32*haze(p*2.5);
          float soot = .59*haze(p*2.)+.28*haze(p*5.)+.13*haze(p*17.);
          float cover = smoothstep(.32,.78,soot+.24*clouds);
          float jet = exp(-abs(d.y + d.x*.35 - 4.*sin(d.x*.14))*.086)*smoothstep(3.,24.,-d.x);
          // A broad, broken front of ash reaches east across the ocean.
          float front = d.y - 7.*sin(.11*d.x)+d.x*.11+10.*(soot-.5);
          float plume = (1.-smoothstep(0.,17.,abs(front)))*smoothstep(6.,23.,d.x)*(1.-smoothstep(47.,83.,d.x));
          float smoke = clamp(.64*cover+.31*clouds+.56*jet+.6*plume,0.,.93);
          vec3 ash = mix(vec3(.026,.021,.042),vec3(.32,.27,.30),day*soot);
          ash += vec3(.24,.066,.014)*burned;
          ash = mix(ash,vec3(.032,.016,.021)+vec3(.29,.088,.022)*cover,plume);
          ash += vec3(.25,.069,.01)*smoothstep(.57,.71,soot)*plume;
          color = mix(color,ash,smoke);

          // Cracked plate edges stay legible on the night side and at thumbnail size.
          float visibility = clamp(.60+rock*.95-cover*.30, .38,1.1);
          float vein = clamp(wound.g*1.24*visibility,0.,1.);
          float ember = wound.r*(.84+.16*sin(time*1.31+rock*12.));
          color += vec3(.37,.016,.001)*ember*ember*visibility;
          color += vec3(1.05,.153,.002)*vein;
          color += vec3(.4,.47,.108)*smoothstep(.62,1.,vein);
          color += vec3(.185,.038,.004)*burned*(1.-wound.b);
          color += vec3(.52,.052,.004)*earth*smoothstep(.64,.90,rock)*(1.-smoke);
          color *= 1.-.52*burned*cover;
          float limb = 1.-smoothstep(.122,.53,N.z);
          vec3 rim = mix(vec3(.18,.45,.86),vec3(1.1,.19,.027),smoothstep(.02,.62,soot-.28+burned+.35*wound.r));
          color += rim*limb*limb*(.42+.4*day);
          if (age < 8.) {
            vec3 home = mix(base,vec3(.96,.98,1.),.88*clouds);
            home *= mix(vec3(.035,.07,.15),vec3(.65+.47*max(light,0.)),day);
            home += vec3(.15,.46,1.)*limb*limb;
            float r = max(0.,age)*31.;
            float reach = r - dist + (rock-.5)*min(12.,r);
            color = mix(home,color,smoothstep(0.,8.,reach));
            float wave = exp(-abs(reach)*.36)*smoothstep(0.,.13,age)*(1.-smoothstep(1.,4.,age));
            float core = exp(-dist*dist/(42.+r*9.))*smoothstep(0.,.13,age)*(1.-smoothstep(.2,2.7,age));
            color += vec3(4.,1.27,.28)*wave + vec3(11.,5.,1.7)*core;
          }
          gl_FragColor = vec4(color,1.);
        }`,
    });
    this.root.add(new Mesh(new SphereGeometry(radius, 96, 64), surface));
    this.fragments = ejecta(radius);
    this.root.add(this.fragments);
    const air = this.air = createGlow(palette.orange, radius * 3.28);
    air.material.fog = false;
    air.material.opacity = 0.53;
    air.position.z = -radius * 0.1;
    this.root.add(air);
  }
  // Age is relative to contact. Loaded games start in the permanent aftermath.
  stageImpact(age: number): void {
    this.impact.value = age;
    const spread = Math.min(1, Math.max(0, age / 3));
    this.fragments.visible = spread > 0;
    this.fragments.scale.setScalar(.62 + spread * .38);
    this.air.material.color.setHex(age < 0 ? 0x54bfff : palette.orange);
    this.air.material.opacity = age < 0 ? .48 : .53 + 2.4 * Math.exp(-age * 1.8);
    if (age >= 2 || age < -8) {
      this.incoming?.dispose();
      this.incoming = undefined;
      return;
    }
    if (!this.incoming) {
      this.incoming = new Impactor();
      this.root.add(this.incoming.root);
    }
    this.incoming.update(age,this.radius,this.contact);
  }

  update(elapsed: number, _dt = 0): void {
    this.time.value = elapsed;
    this.fragments.rotation.z = Math.sin(elapsed * .073)*.064;
  }
}

/** Original simplified coastlines in longitude and latitude, painted once.
 * The chart covers -122° to +238°. Wrap land that crosses the date seam. */
function chart() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  const scale = canvas.width / 360;
  ctx.setTransform(scale, 0, 0, -scale, 122 * scale, 90 * scale);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return { ctx, texture };
}

function atlas(): { texture: CanvasTexture; damage: CanvasTexture } {
  const { ctx: c, texture } = chart();
  const sea = c.createLinearGradient(-15, 73, -25, -78);
  sea.addColorStop(0, css.deepOcean);
  sea.addColorStop(0.44, css.atlantic);
  sea.addColorStop(1, css.deepOcean);
  c.fillStyle = sea;
  c.fillRect(-122, -90, 360, 180);
  c.lineJoin = 'round';
  const poly = (color: string, path: number[], coast = false) => {
    for (const wrap of [0,360]) {
      c.beginPath();
      for (let i = 0; i < path.length; i += 2) c.lineTo(path[i]! + wrap, path[i+1]!);
      c.closePath();
      if (coast) {
        c.strokeStyle = css.shelf;
        c.lineWidth = 1.7;
        c.stroke();
      }
      c.fillStyle = color;
      c.fill();
    }
  };
  // North America, the Gulf, Yucatán and the isthmus.
  poly(css.earthLand, [-168,66,-148,71,-125,69,-104,72,-86,67,-94,62,-91,56,-81,52,-76,59,-78,63,-67,59,-56,52,-59,48,-67,47,-60,45,-70,42,-74,40,-76,35,-81,31,-80,25,-82,25,-84,30,-90,29,-96,28,-98,22,-95,18,-91,19,-90,22,-86,21,-88,16,-83,15,-83,10,-79,9,-77,9,-78,7,-84,8,-88,13,-98,16,-105,20,-110,27,-114,32,-110,23,-115,27,-124,42,-123,49,-134,57,-145,60,-163,55],true);
  poly(css.earthDry,[-115,35,-106,41,-99,37,-102,24,-106,26]);
  poly(css.ice,[-74,78,-61,82,-30,84,-11,78,-22,71,-23,66,-43,59,-51,65,-55,73],true);
  poly(css.ice,[-25,65,-18,67,-13,65,-17,63,-23,64]);
  poly(css.earthLand,[-85,22,-80,23,-74,20,-78,20]);
  poly(css.earthLand,[-74,20,-69,20,-68,18,-72,18]);
  poly(css.earthLand,[-81,8,-73,12,-70,11,-65,11,-61,9,-58,7,-52,4,-50,0,-45,-1,-41,-3,-35,-6,-35,-9,-39,-15,-40,-20,-43,-23,-48,-25,-51,-31,-54,-34,-58,-35,-56,-38,-62,-40,-65,-43,-66,-47,-69,-51,-65,-55,-71,-55,-75,-50,-74,-42,-72,-35,-70,-25,-71,-18,-76,-14,-81,-5,-79,1,-77,5],true);
  poly(css.rainforest,[-76,2,-68,7,-60,4,-52,1,-49,-2,-44,-5,-51,-10,-57,-8,-64,-13,-74,-9]);
  poly(css.earthDry,[-78,4,-75,-9,-68,-18,-69,-32,-72,-25,-72,-18,-80,-6]);
  poly(css.ice,[-74,-47,-69,-54,-73,-53]);
  // Africa and the Mediterranean.
  poly(css.earthLand,[-17,15,-16,22,-10,28,-6,35,2,36,10,37,12,33,18,31,22,33,28,31,33,31,37,22,43,12,51,12,49,6,42,-1,39,-7,40,-15,35,-20,33,-26,29,-32,19,-35,16,-29,12,-18,14,-12,12,-5,9,1,10,4,5,4,1,6,-7,5,-12,8,-17,14],true);
  poly(css.desert,[-16,18,-15,22,-9,28,-5,34,8,35,12,32,18,30,24,32,32,30,39,16,33,13,22,15,15,13,6,16,-3,14,-12,16]);
  poly(css.earthDry,[-10,23,0,27,8,24,13,26,25,22,21,17,10,19,2,16,-7,20]);
  poly(css.rainforest,[9,4,18,5,28,4,29,-4,20,-8,12,-5]);
  poly(css.earthDry,[13,-17,23,-19,27,-26,20,-30,16,-24]);
  poly(css.earthLand,[50,-12,49,-20,45,-25,44,-21,46,-16]);
  poly(css.earthLand,[-9,36,-9,43,-2,43,-5,48,1,49,5,53,11,55,14,54,23,55,27,60,22,64,14,57,5,58,9,63,20,70,28,71,40,66,47,68,75,72,112,73,161,67,178,64,162,56,144,58,139,47,125,39,121,27,109,19,106,9,99,15,92,23,86,20,78,8,70,22,60,25,48,30,40,36,30,37,26,40,20,37,15,44,12,45,16,40,14,38,9,44,4,43,0,39,-5,36],true);
  poly(css.desert,[34,32,45,34,51,26,58,23,49,16,43,13,40,20]);
  poly(css.earthLand,[-6,50,1,51,-3,58,-6,58,-4,54]);
  poly(css.rainforest,[-10,51,-7,55,-6,52]);
  poly(css.earthDry,[113,-22,122,-16,130,-13,139,-17,144,-11,153,-26,146,-38,130,-32,116,-35],true);
  poly(css.ice,[-122,-72,-70,-68,-63,-64,-57,-72,-37,-78,-20,-71,20,-69,59,-64,145,-69,182,-77,238,-72,238,-90,-122,-90]);
  const damage = impactMap(c.getImageData(0,0,c.canvas.width,c.canvas.height));
  return { texture, damage };
}

function clouds(): CanvasTexture {
  const { ctx: c, texture } = chart();
  const rng = createRandom(438);
  c.fillStyle = css.ice;
  function wisp(x: number, y: number, angle: number, size: number) {
    c.beginPath();
    c.ellipse(x,y,size,size*(.09+.16*rng()),angle,0,Math.PI*2);
    c.globalAlpha = .22 + rng()*.48;
    c.fill();
  }
  for (let j = 0; j < 122; j++) {
    const x = rng()*360-122, y = rng()*148-74;
    for (let i = 0; i < 17; i++) {
      const t = i/17;
      const lat = y + 3*Math.sin(4*t+j) + 3*rng();
      const lon = x+22*t;
      const size = (.5+rng()*4.4)*Math.sin(t*Math.PI);
      wisp(lon,lat,.51*Math.cos(4*t+j),size);
    }
  }
  return texture;
}

/** Channels are data, not sRGB: radiant heat, incandescent fissures, char.
 * All positions below are degrees on the same chart as the coastlines. */
function impactMap(land: ImageData): CanvasTexture {
  const { ctx: c, texture } = chart();
  texture.colorSpace = NoColorSpace;
  c.fillStyle = 'black';
  c.fillRect(-122, -90, 360, 180);
  const rng = createRandom(2061);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.globalCompositeOperation = 'lighter';

  // Trace the main ruptures on land before painting the basin over their roots.
  type Path = [number, number][];
  function rupture(points: Path, width: number) {
    const path = new Path2D();
    const [x0, y0] = points[0]!;
    path.moveTo(x0,y0);
    const branches: Path[] = [];
    for (let j = 1; j < points.length; ++j) {
      const [x, y] = points[j-1]!, [u, v] = points[j]!;
      const steps = Math.ceil(Math.hypot(u-x, v-y) / 2.2);
      for (let k = 1; k <= steps; k++) {
        const m = k === steps ? 0 : 2.9;
        const a = x + (u-x)*k/steps + m*(rng()-.5);
        const b = y + (v-y)*k/steps + m*(rng()-.5);
        path.lineTo(a,b);
        if (width > .85 && rng() < .23) {
          const angle = Math.atan2(v-y, u-x) + (rng()-.5)*2.5;
          branches.push([[a,b],[a+Math.cos(angle)*7,b+Math.sin(angle)*7]]);
        }
      }
    }
    for (const [w, ink] of [[7,'#240049'], [3,'#570525'], [1,'#eb7400'], [.38,'#59bc00']] as const) {
      c.strokeStyle = ink;
      c.lineWidth = w*width;
      c.stroke(path);
    }
    for (const branch of branches) rupture(branch, width*.43);
  }

  // The original strike is on the Brazilian plateau, well inside the coastline.
  const { lon: x, lat: y } = strike;
  rupture([[x,y],[-66,-6],[-68,2],[-74,5],[-77,9],[-85,12],[-93,16],[-104,21]],1.52);
  rupture([[x,y],[-52,-4],[-57,1],[-59,6],[-66,10]],1.1);
  rupture([[x,y],[-43,-5],[-38,-8]],1.13);
  rupture([[x,y],[-62,-26],[-68,-31],[-69,-41],[-73,-47],[-70,-53]],1.77);
  rupture([[x,y],[-49,-21],[-51,-28],[-57,-34]],.96);
  rupture([[x,y],[-73,-17],[-79,-7]],1.15);
  rupture([[-97,65],[-86,52],[-83,44],[-88,39],[-86,31],[-81,26]],1.55);
  rupture([[-88,39],[-76,39],[-68,46],[-59,50]],.84);
  rupture([[-17,18],[-9,19],[-1,15],[9,19],[18,11],[29,14],[36,8],[46,9]],1.18);
  rupture([[10,19],[4,29],[10,36],[7,45],[14,51],[11,59]],.98);
  rupture([[18,11],[17,1],[24,-7],[18,-21],[22,-32]],1.23);
  rupture([[24,-7],[32,-6],[39,-14]],.72);
  rupture([[-8,39],[-3,43],[3,46],[9,44]],.81);

  // Scattered fire fronts. Sample only the original continental paint, never sea.
  for (let j = 0; j < 3300; j++) {
    const lon = -111 + rng()*166, lat = -54 + rng()*118;
    const col = Math.floor((122+lon)*land.width/360);
    const row = Math.floor((90-lat)*land.height/180);
    const i = 4*(row*land.width+col);
    if (land.data[i+2]! >= land.data[i+1]! || land.data[i+2]! > 155) continue;
    const size = .20 + rng()**4*.96;
    c.beginPath();
    c.ellipse(lon,lat,size*1.45,size*.7,rng()*Math.PI,0,Math.PI*2);
    c.fillStyle = rng()<.28 ? '#fb7a00' : '#670735';
    c.fill();
  }

  // An uneven collapsed rim and hot shelves around a dark, fractured floor.
  c.translate(x, y);
  const radius = 10.65;
  const peaks = Array.from({length: 96}, (_,i) =>
    radius*(1 + .097*Math.cos(i*.3927) + .065*Math.sin(i*.98175) + (rng()-.5)*.19));
  function basin(scale: number) {
    const path = new Path2D();
    peaks.forEach((peak, i) => {
      const a = i*Math.PI*2/peaks.length;
      const r = peak*scale;
      path.lineTo(Math.cos(a)*r*1.05, Math.sin(a)*r);
    });
    path.closePath();
    return path;
  }
  c.globalCompositeOperation = 'source-over';
  const lava = c.createRadialGradient(-1,1,0,0,0,radius*1.15);
  lava.addColorStop(0,'#4800fb');
  lava.addColorStop(.47,'#7400ff');
  lava.addColorStop(.64,'#d41bc4');
  lava.addColorStop(.79,'#ff4966');
  lava.addColorStop(1,'#ee1aba');
  c.fillStyle = lava;
  c.fill(basin(1));
  c.globalCompositeOperation = 'lighter';
  for (const [scale, width, color] of [[1.2,5.9,'#46004e'],[1.16,.6,'#c74350'],[1,2.5,'#f92e55'],[1,1.05,'#ffff00'],[.72,.94,'#ad3800']] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(basin(scale));
  }
  // Cooling slabs break up the incandescent rim.
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 45; ++i) {
    const a = rng()*2*Math.PI;
    const r = radius*(.45+rng()*.84);
    c.save();
    c.translate(Math.cos(a)*r,Math.sin(a)*r);
    c.rotate(a+.25);
    c.scale(.35 + rng()*1.28,.36+rng()*1.6);
    c.beginPath();
    c.moveTo(-1,0);
    c.lineTo(.2,-.6);
    c.lineTo(1.9,-.2);
    c.lineTo(.52,.8);
    c.closePath();
    c.fillStyle = '#4c00ed';
    c.fill();
    c.restore();
  }
  c.globalCompositeOperation = 'lighter';
  rupture([[-9,-8],[-5,-1],[-1,0],[4,7],[10,6]],.94);
  rupture([[-8,8],[-5,4],[-4,-1],[4,-4],[9,-9]],.52);
  rupture([[1,-11],[3,-6],[1,1],[8,3]],.5);
  return texture;
}


/** A broken fan of rock and ejecta drifting away from the western limb. */
function ejecta(radius: number): InstancedMesh {
  const rng = createRandom(2061);
  const chips = new InstancedMesh(new DodecahedronGeometry(1,0), new MeshBasicMaterial({ fog: false }), 105);
  const dummy = new Object3D();
  const color = new Color();
  for (let i = 0; i < chips.count; ++i) {
    const f = rng();
    const a = (rng() < .76 ? Math.PI + .17 : -.03) + (rng()-.5)*(.55+f*.92);
    const orbit = radius*(1.013+f*.55);
    dummy.position.set(Math.cos(a)*orbit,Math.sin(a)*orbit,(rng()-.5)*radius*.42);
    dummy.rotation.set(i*1.8,a+rng()*.75,i*.785);
    const s = radius*(.003 + rng()**5*.024)*(1.12-f*.46);
    dummy.scale.set(s*1.43,s,s*.8);
    dummy.updateMatrix();
    chips.setMatrixAt(i,dummy.matrix);
    const hot = i%4 === 0 || s < radius*.005;
    color.setHex(hot ? palette.amber : palette.inkSoft);
    color.multiplyScalar(hot ? .45 + rng()*1.6 : .67+rng());
    chips.setColorAt(i,color);
  }
  return chips;
}
