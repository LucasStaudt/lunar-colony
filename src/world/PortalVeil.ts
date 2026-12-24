import { AdditiveBlending, BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, Points, ShaderMaterial } from 'three';
import { createRandom } from '../utils/math.ts';

/** What is on the other side. */
export type Beyond = 'vesper' | 'nivea' | 'moon' | 'inertia' | 'tides' | 'axis' | 'wing' | 'spine';

const places: Record<Beyond, { sky: number; low: number; far: number; near: number; glow: number; scene: 0 | 1 | 2 | 3 }> = {
  vesper: { sky: 0x38184a, low: 0xff8a4c, far: 0x8f3d3c, near: 0x4e1f33, glow: 0xffb04d, scene: 0 },
  nivea: { sky: 0x062c4c, low: 0x7fd2d8, far: 0x3f80a8, near: 0x1f4f78, glow: 0x8fe9ff, scene: 1 },
  moon: { sky: 0x070a1c, low: 0x26365e, far: 0x8b877f, near: 0x5c5a5c, glow: 0xbfd4ff, scene: 2 },
  inertia: { sky: 0x0a1c38, low: 0x2f7f92, far: 0x2f5f78, near: 0x1b3650, glow: 0x77ffdd, scene: 3 },
  tides: { sky: 0x24112f, low: 0xb2603c, far: 0x70424a, near: 0x40243a, glow: 0xffb442, scene: 3 },
  axis: { sky: 0x120c2c, low: 0x6a3f86, far: 0x4d3a72, near: 0x2a2148, glow: 0xd2a0ff, scene: 3 },
  wing: { sky: 0x0b2440, low: 0x3f9fb5, far: 0x2f6f88, near: 0x173f58, glow: 0x7ef5f1, scene: 3 },
  spine: { sky: 0x260f2e, low: 0xc0605a, far: 0x7a3550, near: 0x431b36, glow: 0xffba70, scene: 3 },
};
export const portalGlow = (to: Beyond): number => places[to].glow;

/**
 * The skin of a portal: a real window. The picture is worked out per pixel from
 * where the camera is, so walking past it shifts the hills behind each other
 * and leaning in shows more of the ground, without drawing a second scene.
 */
export function portalVeil(to: Beyond, radius: number, floor: number): Mesh<CircleGeometry, ShaderMaterial> {
  const p = places[to], tone = (hex: number): { value: Color } => ({ value: new Color(hex) });
  const material = new ShaderMaterial({
    side: DoubleSide,
    defines: { SCENE: p.scene, SEED: `${Object.keys(places).indexOf(to)}.` },
    uniforms: { clock: { value: 0 }, open: { value: 1 }, radius: { value: radius }, ground: { value: floor }, sky: tone(p.sky), low: tone(p.low), far: tone(p.far), near: tone(p.near), glow: tone(p.glow) },
    vertexShader: `varying vec3 at, eye;
      void main(){ at = position; eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform float clock, open, radius, ground; uniform vec3 sky, low, far, near, glow; varying vec3 at, eye;
      float hash(float n){ return fract(sin(n*91.345)*47453.5453); }
      float hash2(vec2 p){ vec3 q = fract(p.xyx*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float line(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(hash(i),hash(i+1.),f); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
      // Skyline at a distance: flat tables, sharp peaks or worn hills.
      float ridge(float x, float seed){
      #if SCENE == 0
        float h = line(x*.16+seed)*.75+line(x*.5+seed*3.)*.25; return smoothstep(.42,.5,h)*.55+smoothstep(.62,.66,h)*.55+h*.25;
      #elif SCENE == 1
        float a = abs(fract(x*.13+seed)-.5)*2., b = abs(fract(x*.29+seed*2.)-.5)*2.; return max(a*.95, b*.62)*(.65+.5*line(x*.11+seed));
      #else
        return line(x*.1+seed)*.17+line(x*.37+seed)*.05;
      #endif
      }
      // A stone island adrift: flat on top, a spike below.
      vec3 isle(vec3 col, vec3 ro, vec3 rd, vec3 c, float r, vec3 tint){
        float t = (c.z-ro.z)/rd.z; vec2 q = (ro.xy+rd.xy*t-c.xy)/r; float w = q.y < 0. ? 1.+q.y*.62+.12*line(q.x*7.+c.x) : 0.;
        float body = step(abs(q.x),w)*step(-1.5,q.y);
        col = mix(col, mix(tint, tint*.45, clamp(-q.y,0.,1.)), body);
        return mix(col, glow, step(abs(q.x),1.02)*step(0.,q.y)*step(q.y,.07));
      }
      void main(){
        float r = length(at.xy)/radius, a = atan(at.y,at.x);
        float mouth = open*(1.+.025*sin(a*7.+clock*2.)*(1.-step(.999,open)));
        if (r > mouth) discard;
        float side = eye.z < 0. ? -1. : 1.;
        vec3 ro = vec3(at.x*side, at.y, 0.), from = vec3(eye.x*side, eye.y, abs(eye.z));
        vec3 rd = normalize(ro-from);
        // The skin breathes: slow rings run in from the rim.
        float wave = sin(r*17.+clock*2.1)*smoothstep(.45,1.,r);
        rd = normalize(rd+vec3(cos(a)*side,sin(a),0.)*wave*(SCENE == 3 ? .012 : .035));
        rd.z = -max(.12,abs(rd.z));
        float up = rd.y/length(rd.xz);
        vec3 col = mix(low, sky, smoothstep(-.02,.62,up));
        vec2 dome = vec2(atan(rd.x,-rd.z)*26., rd.y*26.);
        float star = step(.985,hash2(floor(dome)))*smoothstep(.45,.05,length(fract(dome)-.5));
        col += star*smoothstep(.12,.5,up)*.9;
      #if SCENE == 0
        vec2 sun = vec2(rd.x+.17, up-.2); float sd = length(sun);
        col = mix(col, vec3(1.,.86,.55), smoothstep(.105,.098,sd)); col += vec3(1.,.42,.14)*exp(-sd*6.)*.5;
        col = mix(col, low*1.05, smoothstep(.5,.72,noise(vec2(rd.x*5.+clock*.02,up*26.)))*smoothstep(.45,.1,up)*.45);
      #elif SCENE == 1
        float aur = noise(vec2(rd.x*5.+clock*.07,clock*.11)); float band = up-.3-.16*aur;
        col += mix(vec3(.12,.9,.62),vec3(.35,.4,1.),clamp(band*5.,0.,1.))*smoothstep(-.03,.02,band)*exp(-max(0.,band)*8.)*(.5+.5*sin(rd.x*46.+aur*9.))*.62;
      #elif SCENE == 2
        vec2 e = vec2(rd.x+.07, up-.15); float ed = length(e);
        if (ed < .09) { float n = noise(e*46.); vec3 sea = mix(vec3(.05,.2,.46),vec3(.72,.8,.88),smoothstep(.55,.8,n)); float crack = smoothstep(.07,.0,abs(noise(e*28.+4.)-.5));
          col = (sea*(.35+.75*clamp(-e.x*5.+e.y*4.+.5,0.,1.))+vec3(1.,.36,.08)*crack*1.1)*smoothstep(.09,.084,ed); }
        col += vec3(1.,.4,.15)*exp(-max(0.,ed-.09)*34.)*.22;
      #endif
      #if SCENE == 3
        // The void where the trials are kept.
        col = mix(sky*.55, col, smoothstep(-.7,.1,up));
        col += glow*.16*pow(noise(vec2(rd.x*4.-clock*.05,up*4.)),3.);
        for (int i=0;i<10;i++){ float f=float(i), z=-64.+f*5.4; vec3 c = vec3((hash(f+2.+SEED*4.)-.5)*(34.-f*2.7), -6.5+hash(f*3.+1.+SEED*9.)*12.+.35*sin(clock*.6+f*2.), z);
          col = isle(col, ro, rd, c, 1.1+hash(f*5.+SEED)*1.9, mix(far,near,f/10.)); }
        col = isle(col, ro, rd, vec3(0.,ground-.35,-5.5), 2.1, near*1.35);
      #else
        for (int i=0;i<3;i++){ float f=float(i), z=mix(-70.,-13.,f*.5), t=(z-ro.z)/rd.z; vec2 q=ro.xy+rd.xy*t; float top=ground+ridge(q.x*mix(.42,1.,f*.5),f*7.3+1.7)*mix(15.,2.3,f*.5);
          vec3 tint = mix(mix(far,low,.42), near, f*.5); float edge = top-q.y;
      #if SCENE == 1
          tint = mix(tint, vec3(.86,.97,1.), smoothstep(.55,.0,edge/(3.4-f*1.3))*.75);
      #elif SCENE == 0
          tint = mix(tint, glow, step(.0,edge)*step(edge,.12*(3.-f))*.75); tint *= .85+.15*step(.5,fract(edge*(.7+f)));
      #endif
          col = mix(col, tint, step(0.,edge)); }
        if (rd.y < 0.) { float t=(ground-ro.y)/rd.y; vec2 g=ro.xz+rd.xz*t; if (t < 34. && g.y > -13.) {
          float fog=smoothstep(2.,14.,-g.y); float n=noise(g*1.3)*.6+noise(g*4.)*.4;
          vec3 soil = mix(near*1.5, mix(far,low,.35), n);
      #if SCENE == 0
          float river = abs(g.x-1.5*sin(g.y*.45)-.4); soil = mix(soil, vec3(1.,.5,.12)*(1.05+.3*sin(g.y*3.+clock*2.)), smoothstep(.55,.42,river)); soil = mix(soil, near*.7, smoothstep(.75,.6,river)*smoothstep(.42,.55,river));
      #elif SCENE == 1
          soil = mix(vec3(.62,.86,.95), vec3(.32,.62,.8), smoothstep(.35,.6,n)); soil = mix(soil, glow, smoothstep(.045,.0,abs(noise(g*.9+9.)-.5))*.8);
      #else
          soil = mix(vec3(.62,.6,.57), vec3(.42,.41,.42), smoothstep(.4,.7,n)); 
      #endif
          col = mix(soil, col, fog*.75); } }
      #endif
        // The rim: light gathered where the stone holds it.
        float rim = pow(r/max(.05,mouth),9.);
        col = mix(col, glow, rim*.85); col += glow*smoothstep(.55,1.,r)*(.16+.1*wave);
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new CircleGeometry(radius, 72), material);
  mesh.userData.noMerge = true;
  return mesh;
}

/** What the other side breathes out: embers rise, snow falls, light drifts. Both faces of the arch. */
export function portalMotes(to: Beyond, radius: number, count = 46): Points<BufferGeometry, ShaderMaterial> {
  const random = createRandom(to.length * 97 + 5), seat: number[] = [];
  for (let i = 0; i < count; i++) seat.push(random() * Math.PI * 2, Math.sqrt(random()), random() * (i % 2 ? 1 : -1));
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(seat, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { clock: { value: 0 }, open: { value: 1 }, radius: { value: radius }, fall: { value: to === 'nivea' ? -1.5 : to === 'vesper' ? 1.5 : 0.25 }, tint: { value: new Color(places[to].glow) } },
    // position = angle round the ring, distance from the middle, side and phase
    vertexShader: `uniform float clock, open, radius, fall; varying float k;
      void main(){ float u = fract(clock*.16*(.7+.6*fract(position.x*7.))+abs(position.z)*9.7), s = sign(position.z);
        float a = position.x+u*.9, r = radius*(.35+.62*position.y)*(1.-.12*u);
        vec3 p = vec3(sin(a)*r, cos(a)*r+fall*u*u, s*(.1+2.4*u*(.5+position.y*.5)));
        k = smoothstep(0.,.12,u)*(1.-smoothstep(.5,1.,u))*step(.9,open);
        vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = clamp((26.+22.*fract(position.x*13.))/-q.z,1.5,9.); }`,
    fragmentShader: `uniform vec3 tint; varying float k; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(tint*k*smoothstep(.5,.15,d),1.); }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
