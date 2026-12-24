import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshPhongMaterial, Object3D, OctahedronGeometry, Points, PointsMaterial, RingGeometry, Scene,
  ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, Vector4,
} from 'three';
import { faunaPart, mandibles } from '../creatures/Fauna.ts';
import { cracks, type Duel, duelConfig, ease, heartAt, type P3 } from '../progression/duel.ts';
import { BrokenEarth, EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { PlayerModel } from '../player/PlayerModel.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom, smoothstep } from '../utils/math.ts';
import { heartSeed } from './HeartSeed.ts';
import { LanceFx, type Struck } from './LanceFx.ts';
import { mapGeometry, mapMaterial, mapModel } from './models/mapModel.ts';

const TAU = Math.PI * 2;
const up = new Vector3(0, 1, 0);
const glow = (color: number, opacity = 1): MeshBasicMaterial => new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
const band = (inner: number, color: number, opacity: number): Mesh<RingGeometry, MeshBasicMaterial> => {
  const m = new Mesh(new RingGeometry(inner, 1, 56), new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
};

/** Heat (or the glow that says "now") around a rock: strongest at its edge, gone at its own. */
const aura = (radius: number): Mesh<SphereGeometry, ShaderMaterial> => new Mesh(new SphereGeometry(radius, 40, 26), new ShaderMaterial({
  side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: { tint: { value: new Color(0xff7a35) }, power: { value: 1 } },
  vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix*normal); vec4 q = modelViewMatrix*vec4(position,1.); v = normalize(q.xyz); gl_Position = projectionMatrix*q; }',
  fragmentShader: 'uniform vec3 tint; uniform float power; varying vec3 n, v; void main(){ float k = clamp(dot(n,v),0.,1.); gl_FragColor = vec4(tint*pow(k,3.2)*1.15*power,1.); }',
}));

/** Moments of the downfall (s into the act). */
export const fallBeats = { stir: 2.7, burst: 3.7, risen: 6.4 } as const;
/** After the last blow: the mountain comes back, hits, and the heart is let go. */
export const endBeats = { hit: 1.6, heart: 2.7, taken: 4.7, done: 7 } as const;

const walls = 15, chips = 90, dustCount = 700;

/**
 * Where the Echo Eater is fought (rules in progression/duel.ts). Two places in
 * one: its nest, closed, dark, on the ground; and, after it goes down for the
 * first time, what its field makes of that nest — the floor in pieces round it,
 * the walls gone off into the sky, the wrecks it brought down turning with
 * them, and the broken Earth behind.
 */
export class DuelArena {
  readonly scene = new Scene();
  readonly suit = new PlayerModel();
  readonly beast = new Group();
  readonly heart = heartSeed();
  private readonly heat = glow(0xff6a34);
  /** The light in the walls: quieter, so the beast reads against it. */
  private readonly ember = glow(0x8a3222);
  private readonly eye = new MeshBasicMaterial({ color: 0xff2009 });
  private readonly halo = new Group();
  private readonly jaws: Group[];
  private readonly wings: Group[] = [];
  private readonly wounds: Group[] = [];
  private readonly wound = glow(0x7dfff0);
  private readonly floor = new Group();
  private readonly wall: InstancedMesh;
  private readonly wallLight: InstancedMesh;
  private readonly slabs: Group[] = [];
  private readonly rims: Mesh<TorusGeometry, MeshBasicMaterial>[] = [];
  private readonly drop: { t: number; y: number; back: number }[] = [];
  private readonly rings: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
  private readonly walls3: ShaderMaterial[] = [];
  /** Light drawn in towards the beast before it lets a wave go. */
  private readonly gather = band(0.8, 0xffd27a, 0.9);
  private readonly giantLast = new Vector3(0, 40, -90);
  private readonly warning = band(0.86, 0xffb650, 0.95);
  private readonly fill = band(0, 0xff4a2a, 0.3);
  private readonly arms = new Group();
  private readonly rock = mapModel('duel-giant');
  private readonly rockGlow = aura(1.75);
  private readonly tether = new Mesh(new CylinderGeometry(0.07, 0.16, 1, 7), glow(0xffa04a));
  private readonly lance = new LanceFx();
  /** The shell as it takes shots: it glows from inside. */
  private readonly shell = { heat: { value: 0 }, flash: { value: 0 }, clock: { value: 0 } };
  /** Burns left by the last shots, stuck to the body. */
  private readonly burns = Array.from({ length: 10 }, () => ({ glow: createGlow(0xff8a3a, 1), age: 9 }));
  private nextBurn = 0;
  private spark = 0;
  private readonly giant = mapModel('duel-giant');
  private readonly giantFire = aura(1.5);
  private shove = 0;
  private readonly orbits: Group[] = [];
  private readonly earth = new BrokenEarth(150);
  /** Turned once, so the Earth hangs behind the beast for whoever knocked it down. */
  private readonly horizon = new Group();
  private turned = false;
  private readonly stars: Points<BufferGeometry, PointsMaterial>;
  private readonly dust: Points<BufferGeometry, PointsMaterial>;
  private readonly burst = new InstancedMesh(new OctahedronGeometry(1), glow(0xffffff), chips);
  private readonly bits = Array.from({ length: chips }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }));
  private nextBit = 0;
  private readonly sun = new DirectionalLight(0xffcf9e, 2.5);
  private readonly fillLight = new HemisphereLight(0xa9c8f2, 0x6d4a86, 1.15);
  private readonly dummy = new Object3D();
  private readonly tmp = new Vector3();
  private flinch = 0;
  private ward = 1;
  private readonly sky = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: { clock: { value: 0 }, open: { value: 0 }, calm: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // Closed: the dark of the nest. Open: dust the field drags round, over the stars. Calm: only the sky.
    fragmentShader: `uniform float clock, open, calm; varying vec3 d;
      float hash(vec2 p){ vec3 q = fract(p.xyx*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float haze(vec2 p){ vec2 v=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        float w=48.; // wraps, so the turn has no seam
        float a=hash(vec2(mod(v.x,w),v.y)), b=hash(vec2(mod(v.x+1.,w),v.y)), c=hash(vec2(mod(v.x,w),v.y+1.)), e=hash(vec2(mod(v.x+1.,w),v.y+1.));
        return mix(mix(a,b,f.x),mix(c,e,f.x),f.y); }
      void main(){
        vec3 n = normalize(d);
        float turn = atan(n.x,n.z)/6.2831853;
        vec3 nest = mix(vec3(.052,.018,.05), vec3(.012,.008,.03), smoothstep(-.1,.7,n.y));
        float arm = haze(vec2((turn + clock*.012 + n.y*.42)*48., n.y*5.));
        float fine = haze(vec2(fract(turn*2. + clock*.03 + n.y*.8)*48., n.y*13.+7.));
        float storm = smoothstep(.42,.95, arm*.68+fine*.42) * smoothstep(1.,.25,abs(n.y));
        vec3 deep = mix(vec3(.012,.008,.035), vec3(.055,.016,.05), smoothstep(.35,-.35,n.y));
        vec3 wide = deep + storm*mix(vec3(.2,.05,.09), vec3(.55,.17,.06), fine)*.5;
        vec3 quiet = mix(vec3(.035,.05,.12), vec3(.012,.014,.05), smoothstep(-.2,.6,n.y));
        gl_FragColor = vec4(mix(mix(nest, wide, open), quiet, calm), 1.);
        #include <colorspace_fragment>
      }`,
  });
  /** The hole under the slabs: what the field turns round. */
  private readonly well = new Mesh(new RingGeometry(0.4, 26, 72, 1), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { clock: { value: 0 }, open: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float clock, open; varying vec2 p;
      void main(){ float r = length(p), a = atan(p.x,p.y);
        float arm = pow(.5+.5*sin(a*3.+log(r+.5)*7.-clock*1.7), 3.);
        float fade = smoothstep(26.,9.,r)*smoothstep(.4,3.,r);
        gl_FragColor = vec4(mix(vec3(1.,.32,.12), vec3(.5,.12,.6), r/26.)*(arm*.42+.05)*fade*open, 1.);
      }`,
  }));
  /** The field itself, a skin of light round the beast. */
  private readonly shield = new Mesh(new SphereGeometry(4.5, 40, 26), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    // Up to four places where it was hit: xyz on the unit sphere, w = age.
    uniforms: { clock: { value: 0 }, power: { value: 0 }, weak: { value: 0 }, taps: { value: [0, 1, 2, 3].map(() => new Vector4(0, 1, 0, 9)) } },
    vertexShader: 'varying vec3 n, v, o; void main(){ n = normalize(normalMatrix*normal); o = position; vec4 q = modelViewMatrix*vec4(position,1.); v = normalize(-q.xyz); gl_Position = projectionMatrix*q; }',
    fragmentShader: `uniform float clock, power, weak; uniform vec4 taps[4]; varying vec3 n, v, o;
      float dice(vec3 p){ p = fract(p*vec3(.1031,.103,.0973)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(dice(i),dice(i+vec3(1,0,0)),f.x),mix(dice(i+vec3(0,1,0)),dice(i+vec3(1,1,0)),f.x),f.y),mix(mix(dice(i+vec3(0,0,1)),dice(i+vec3(1,0,1)),f.x),mix(dice(i+vec3(0,1,1)),dice(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float rim = pow(1.-abs(dot(n,v)), 2.6);
        // Lines of a magnet, pole to pole.
        float a = atan(o.x,o.z)+clock*.5, lines = pow(abs(sin(a*7.+sin(o.y*.9)*1.2)), 26.);
        float run = pow(.5+.5*sin(o.y*2.2-clock*6.), 3.);
        vec3 light = mix(vec3(1.,.36,.14), vec3(1.,.8,.45), rim)*(rim*.85+lines*(.12+.4*run));
        vec3 q = normalize(o);
        for (int i=0;i<4;i++){ float age = taps[i].w, d = acos(clamp(dot(q,taps[i].xyz),-1.,1.));
          light += (vec3(.55,.95,1.)*smoothstep(.1,.0,abs(d-age*1.7))+vec3(1.,.9,.7)*smoothstep(.2,.0,d)*.8)*max(0.,1.-age*1.6); }
        // Worn thin, it cracks like glass and flickers.
        float torn = abs(noise(o*.95)-.5)+.4*abs(noise(o*2.3+3.)-.5), w = .11*weak;
        light += vec3(.6,.95,1.)*smoothstep(w,w*.2,torn)*step(.05,weak)*(.75+.25*sin(clock*21.+o.y*3.));
        gl_FragColor = vec4(light*power, 1.);
      }`,
  }));

  constructor() {
    const scene = this.scene, rng = createRandom(77);
    scene.background = new Color(0x080513);
    scene.add(new Mesh(new SphereGeometry(180, 40, 24), this.sky));
    this.sun.position.set(-7, 13, 6);
    this.earth.root.visible = false;
    this.horizon.add(this.earth.root);
    scene.add(this.sun, this.fillLight, this.horizon, this.suit.root, this.beast, this.heart, this.lance.root, this.tether, this.rock, this.giant);
    this.suit.mountLance();
    this.suit.seedSuit.setStage(1);
    this.suit.setPulsadorVisible(true);

    const stars: number[] = [];
    for (let i = 0; i < 1300; i++) {
      const y = rng() * 2 - 1, a = rng() * TAU, r = Math.sqrt(1 - y * y) * 165;
      stars.push(Math.sin(a) * r, y * 165, Math.cos(a) * r);
    }
    const starGeo = new BufferGeometry();
    starGeo.setAttribute('position', new Float32BufferAttribute(stars, 3));
    this.stars = new Points(starGeo, new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xcfd6ff, transparent: true, opacity: 0, depthWrite: false }));
    const dust: number[] = [];
    for (let i = 0; i < dustCount; i++) {
      const a = rng() * TAU, r = 5 + rng() * 27;
      dust.push(Math.sin(a) * r, -9 + rng() * 21, Math.cos(a) * r);
    }
    const dustGeo = new BufferGeometry();
    dustGeo.setAttribute('position', new Float32BufferAttribute(dust, 3));
    this.dust = new Points(dustGeo, new PointsMaterial({ size: 0.075, color: 0xffb27a, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(this.stars, this.dust);

    // --- the nest
    this.floor.add(mapModel('duel-floor'));
    const seams = new Mesh(mapGeometry('duel-cracks'), this.heat);
    seams.position.y = 0.012;
    seams.userData.noMerge = true;
    this.floor.add(seams);
    scene.add(this.floor);
    this.wall = new InstancedMesh(mapGeometry('duel-wall'), mapMaterial(), walls * 2);
    this.wallLight = new InstancedMesh(mapGeometry('duel-wall-light'), this.ember, walls);
    this.wall.frustumCulled = this.wallLight.frustumCulled = this.burst.frustumCulled = false;
    scene.add(this.wall, this.wallLight, this.burst);
    this.well.rotation.x = -Math.PI / 2;
    this.well.position.y = -7;
    scene.add(this.well);

    // --- the pieces of the floor
    for (let i = 0; i < duelConfig.slabs; i++) {
      const g = new Group(), body = mapModel((['duel-slab-1', 'duel-slab-2', 'duel-slab-3'] as const)[i % 3]!), r = duelConfig.orbit.size + 0.2;
      body.scale.set(r, r * 0.9, r);
      body.rotation.y = i * 1.9;
      const rim = new Mesh(new TorusGeometry(r * 0.87, 0.045, 5, 40), glow(0x5fe9da));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.03;
      g.add(body, rim);
      g.visible = false;
      this.rims.push(rim);
      this.slabs.push(g);
      this.drop.push({ t: -1, y: 0, back: 1 });
      scene.add(g);
    }

    // --- what it brought down over the years, turning with it
    const wrecks = ['tear', 'fin', 'scrap-1', 'scrap-2', 'rock-2', 'scrap-3', 'rock-4', 'scrap-4', 'rock-1', 'crag'] as const;
    for (let o = 0; o < 3; o++) {
      const orbit = new Group();
      for (let i = 0; i < 9; i++) {
        const piece = mapModel(wrecks[(i * 3 + o) % wrecks.length]!), a = (i / 9) * TAU + rng() * 0.5, r = 21 + o * 9 + rng() * 6;
        piece.position.set(Math.sin(a) * r, -7 + rng() * 17, Math.cos(a) * r);
        piece.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        const box = piece.geometry.boundingSphere ?? (piece.geometry.computeBoundingSphere(), piece.geometry.boundingSphere!);
        piece.scale.setScalar((1.3 + rng() * 1.9 + o * 0.7) / box.radius);
        orbit.add(piece);
      }
      mergeStaticMeshes(orbit);
      orbit.visible = false;
      this.orbits.push(orbit);
      scene.add(orbit);
    }

    // --- the beast
    faunaPart(this.beast, 'eater', this.eye);
    for (const side of [-1, 1]) {
      const fin = new Group();
      fin.position.set(side * 1.3, 0.4, 0);
      faunaPart(fin, side === 1 ? 'eaterR' : 'eaterL');
      this.wings.push(fin);
      this.beast.add(fin);
    }
    this.jaws = mandibles(this.beast);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12, fang = new Mesh(new OctahedronGeometry(1), this.heat);
      fang.position.set(Math.cos(a) * 2.77, Math.sin(a) * 2.77, -0.4);
      fang.rotation.z = a;
      fang.scale.set(0.33, 0.16, 0.34);
      this.halo.add(fang);
    }
    const hoop = new Mesh(new TorusGeometry(2.6, 0.045, 5, 60), this.heat);
    hoop.position.z = -0.46;
    this.halo.add(hoop);
    mergeStaticMeshes(this.halo);
    this.beast.add(this.halo);
    this.beast.traverse((m) => { if (m instanceof Mesh && m.material instanceof MeshPhongMaterial) this.kindle(m.material); });
    for (const b of this.burns) {
      b.glow.visible = false;
      this.beast.add(b.glow);
    }
    this.beast.scale.setScalar(1.4);
    // Cracks: a star of split shell, lit while it is open, burnt after the hit.
    for (const c of cracks) {
      const g = new Group(), out = new Vector3(c.x, c.y * 0.5, c.z).normalize();
      for (let i = 0; i < 7; i++) {
        const s = new Mesh(new OctahedronGeometry(0.5), this.wound), a = (i / 7) * TAU + 0.3 * Math.sin(i * 5);
        const L = 0.5 + 0.28 * Math.sin(i * 9.1);
        s.position.set(Math.cos(a) * L * 0.62, Math.sin(a) * L * 0.62, 0);
        s.rotation.z = a;
        s.scale.set(L * 1.25, 0.17, 0.22);
        g.add(s);
      }
      const core = new Mesh(new OctahedronGeometry(0.3, 1), this.wound);
      core.scale.z = 0.7;
      g.add(core);
      g.position.set(c.x, c.y, c.z).divideScalar(1.4);
      g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), out);
      g.scale.setScalar(1 / 1.4);
      g.visible = false;
      mergeStaticMeshes(g);
      this.wounds.push(g);
      this.beast.add(g);
    }
    scene.add(this.shield);

    // --- attacks
    for (let i = 0; i < 5; i++) {
      const r = band(0.94, 0xffc456, 0.95), wash = new Mesh(new CylinderGeometry(1, 1, 1, 96, 1, true), wallMaterial());
      wash.rotation.x = Math.PI / 2;
      // Taller than it needs to be cleared by a jump, so it is seen coming over the floor.
      wash.position.z = 0.42;
      wash.scale.y = 0.84;
      this.walls3.push(wash.material);
      r.add(wash);
      this.rings.push(r);
      scene.add(r);
    }
    for (const side of [-1, 1]) {
      const arm = new Mesh(new BoxGeometry(0.5, 0.42, duelConfig.floorRadius), glow(0xff5a36, 0.78)), core = new Mesh(new BoxGeometry(0.2, 0.18, duelConfig.floorRadius), glow(0xffe0a0));
      arm.position.set(0, 0.32, (side * duelConfig.floorRadius) / 2);
      core.position.copy(arm.position);
      this.arms.add(arm, core);
    }
    this.arms.visible = false;
    this.gather.visible = false;
    scene.add(this.warning, this.fill, this.arms, this.gather);
    this.rock.add(this.rockGlow);
    this.rock.scale.setScalar(1.05);
    this.giant.add(this.giantFire);
    this.giant.castShadow = this.rock.castShadow = false;
    this.tether.visible = this.rock.visible = this.giant.visible = false;
  }

  /** A shower of splinters. */
  chips(at: P3, count: number, speed: number, color: number): void {
    const tint = new Color(color), pale = new Color(0xffffff);
    for (let i = 0; i < count; i++) {
      const slot = this.nextBit++ % chips, b = this.bits[slot]!, a = i * 2.4, k = speed * (0.4 + 0.6 * Math.abs(Math.sin(i * 7.7)));
      Object.assign(b, { x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * k, vy: speed * 0.7 * Math.abs(Math.sin(i * 3.1)) + 1, vz: Math.sin(a) * k, life: 1, size: 0.09 + 0.13 * Math.abs(Math.sin(i * 5.3)) });
      this.burst.setColorAt(slot, i % 3 ? tint : pale);
    }
    if (this.burst.instanceColor) this.burst.instanceColor.needsUpdate = true;
  }

  /** The mountain, while it is up there to be shot at. */
  get giantAt(): { at: P3; radius: number } | null {
    return this.giant.visible ? { at: this.giant.position, radius: this.giant.scale.x * 0.92 } : null;
  }

  /** The Lance is fired at a point whose surface looks along `normal`. */
  fire(from: P3, to: P3, normal: P3, kind: Struck): void {
    this.lance.fire(from, to, normal, kind);
  }

  /** Heat shows as seams of fire opening in the shell, a hit as light along its edges. */
  private kindle(skin: MeshPhongMaterial): void {
    skin.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uHeat: this.shell.heat, uFlash: this.shell.flash, uClock: this.shell.clock });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBody; uniform float uHeat, uFlash, uClock;
        float seed(vec3 p){ p = fract(p*vec3(.1031,.103,.0973)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
        float grain(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(seed(i),seed(i+vec3(1,0,0)),f.x),mix(seed(i+vec3(0,1,0)),seed(i+vec3(1,1,0)),f.x),f.y),mix(mix(seed(i+vec3(0,0,1)),seed(i+vec3(1,0,1)),f.x),mix(seed(i+vec3(0,1,1)),seed(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimlight = pow(clamp(1.-abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),2.2);
        float vein = abs(grain(vBody*2.6)-.5)+.35*abs(grain(vBody*6.)-.5), wide = .16*uHeat;
        float lava = smoothstep(wide, wide*.25, vein)*smoothstep(.04,.3,uHeat);
        totalEmissiveRadiance += vec3(1.,.3,.06)*(lava*(1.1+.5*sin(uClock*7.+vBody.y*4.))+rimlight*uHeat*.7);
        totalEmissiveRadiance += vec3(.75,.95,1.)*uFlash*(rimlight*1.1+.1);`);
    };
    skin.customProgramCacheKey = () => 'moonhold-eater-shell-v1';
  }

  /** The beast was hit where it hurts. */
  hit(): void {
    this.flinch = 1;
  }

  /** A shot that only met the shell, the field or a rock: it still leaves its mark. */
  tap(at: P3, kind: Struck): void {
    this.spark = 1;
    if (kind === 'ward') {
      const taps = this.shield.material.uniforms.taps!.value as Vector4[], oldest = taps.reduce((a, b) => (b.w > a.w ? b : a)), c = this.beast.position;
      const d = this.tmp.set(at.x - c.x, at.y - c.y, at.z - c.z).normalize();
      oldest.set(d.x, d.y, d.z, 0);
    } else if (kind === 'shell') {
      const b = this.burns[this.nextBurn++ % this.burns.length]!;
      b.age = 0;
      b.glow.position.copy(this.beast.worldToLocal(this.tmp.set(at.x, at.y, at.z)));
    }
  }

  /** Draws the state of the duel. `end` = seconds since the last blow landed. */
  draw(d: Duel, dt: number, time: number, player: P3, end: number): void {
    const fall = d.act === 'fall' ? d.clock : d.act === 'armor' ? 0 : 99;
    const open = smoothstep(fallBeats.burst, fallBeats.risen, fall), burst = fall >= fallBeats.burst, calm = d.act === 'won' ? smoothstep(endBeats.hit, endBeats.heart + 1, end) : 0;
    this.flinch = Math.max(0, this.flinch - dt * 2.4);
    this.sky.uniforms.clock!.value = time;
    this.sky.uniforms.open!.value = open;
    this.sky.uniforms.calm!.value = calm;
    this.stars.material.opacity = Math.max(open * 0.75, calm);
    this.dust.material.opacity = open * 0.8 * (1 - calm * 0.75);
    this.dust.visible = this.stars.visible = open > 0;
    this.dust.rotation.y = time * 0.22 * d.spin;
    if (burst && !this.turned) {
      this.turned = true;
      this.horizon.rotation.y = Math.atan2(player.x, player.z) + Math.PI + 0.42 - Math.atan2(EARTH_DIRECTION.x, EARTH_DIRECTION.z);
    }
    this.earth.root.visible = open > 0.02;
    if (open > 0.02) this.earth.update(time + 40);
    const well = this.well.material as ShaderMaterial;
    this.well.visible = open > 0 && calm < 1;
    well.uniforms.clock!.value = time;
    well.uniforms.open!.value = open * (1 - calm);
    this.sun.intensity = 2.3 + 0.5 * open;
    this.sun.color.setHex(calm > 0.5 ? 0xfff1d8 : 0xffcf9e);
    this.fillLight.intensity = 1.05 + 0.45 * open + 0.4 * calm;
    this.heat.color.setHex(d.act === 'armor' ? 0xff6a34 : 0xff4a22);
    if (calm > 0) this.heat.color.lerp(new Color(0x7dffd2), calm);
    else if (fall < fallBeats.stir) this.heat.color.multiplyScalar(fall === 0 ? 0.85 + 0.15 * Math.sin(time * 2.4) : 0.16);
    else if (fall < 99) this.heat.color.multiplyScalar(0.3 + 1.6 * smoothstep(fallBeats.stir, fallBeats.burst, fall));
    this.ember.color.copy(this.heat.color).multiplyScalar(0.5);
    this.floor.visible = !burst;
    this.floor.position.y = fall > fallBeats.stir && !burst ? 0.05 * Math.sin(time * 60) * smoothstep(fallBeats.stir, fallBeats.burst, fall) : 0;
    this.drawWalls(burst ? fall - fallBeats.burst : -1, time);
    this.orbits.forEach((o, i) => {
      o.visible = open > 0;
      o.position.y = -26 * (1 - open);
      o.rotation.y = time * (0.07 - i * 0.016) * (1 - 0.8 * calm);
      o.rotation.z = 0.05 * (i - 1);
    });
    this.drawSlabs(d, dt, time, fall, burst);
    this.drawBeast(d, dt, time, fall, end);
    this.drawAttacks(d, time, player, end);
    this.drawBits(dt, burst);
    this.lance.update(dt);
  }

  private drawWalls(since: number, time: number): void {
    // Once they have gone off they are the outer ring of the storm.
    const o = this.dummy, out = since < 0 ? 0 : ease(since / 3);
    for (let i = 0; i < walls * 2; i++) {
      const row = i < walls ? 0 : 1, a = ((i % walls) / walls) * TAU + row * (Math.PI / walls), wild = Math.abs(Math.sin(i * 12.9));
      const turn = a + (since < 0 ? 0 : out * (0.5 + 0.3 * wild)), r = (row ? 22.5 : 18.8) + out * (24 + 26 * wild);
      o.position.set(Math.sin(turn) * r, (row ? 1.6 : -1) + out * (-9 + 30 * Math.abs(Math.sin(i * 4.1))), Math.cos(turn) * r);
      o.rotation.set(out * (2 + wild * 3) + (since < 0 ? 0 : time * 0.1 * wild), turn, out * (wild - 0.5) * 5);
      // The model leans towards -z: turned to face the middle.
      o.scale.setScalar((row ? 2.6 : 1.95) * (0.88 + 0.24 * wild));
      o.updateMatrix();
      this.wall.setMatrixAt(i, o.matrix);
      if (row) continue;
      o.scale.multiplyScalar(0.72);
      o.updateMatrix();
      this.wallLight.setMatrixAt(i, o.matrix);
    }
    this.wall.instanceMatrix.needsUpdate = this.wallLight.instanceMatrix.needsUpdate = true;
  }

  private drawSlabs(d: Duel, dt: number, time: number, fall: number, burst: boolean): void {
    const rise = ease((fall - fallBeats.burst) / 1.9);
    d.slabs.forEach((s, i) => {
      const g = this.slabs[i]!, m = this.drop[i]!, rim = this.rims[i]!;
      g.visible = burst;
      if (!burst) return;
      if (s.gone) {
        // It breaks loose and goes down the hole, tumbling.
        m.t = m.t < 0 ? 0 : m.t + dt;
        m.back = 0;
        g.position.set(s.x, m.y - 5.5 * m.t * m.t, s.z);
        g.rotation.x = m.t * 0.7;
        g.visible = m.t < 2.2;
        return;
      }
      m.t = -1;
      m.back = Math.min(1, m.back + dt * 1.6);
      m.y = s.top;
      const shake = s.marked >= 0 ? 0.05 + 0.05 * (s.marked / duelConfig.drop.warn) : 0;
      g.rotation.x = 0;
      g.position.set(s.x + shake * Math.sin(time * 71 + i), s.top * rise - (1 - rise) * 0.15 - 9 * (1 - ease(m.back)) + shake * Math.sin(time * 57), s.z + shake * Math.cos(time * 63));
      const danger = s.marked >= 0;
      rim.material.color.setHex(danger ? (Math.sin(s.marked * (12 + 14 * s.marked)) > 0 ? 0xff3a22 : 0xffd06a) : 0x5fe9da);
      rim.scale.setScalar(danger ? 1.02 : 1);
      rim.scale.z = danger ? 2 : 1;
    });
  }

  private drawBeast(d: Duel, dt: number, time: number, fall: number, end: number): void {
    const b = this.beast, down = fall < 99 ? smoothstep(0, 0.55, fall) * (1 - smoothstep(fallBeats.stir, fallBeats.burst + 1.6, fall)) : 0;
    const stuck = d.act === 'armor' && d.move === 'stuck', bare = d.act === 'field' && d.move === 'bare', dead = d.act === 'won' && end >= endBeats.hit;
    b.position.set(d.boss.x, d.boss.y, d.boss.z);
    b.rotation.set(0, d.boss.yaw, 0);
    if (fall < 99 && fall > 0) {
      // Falls where it was hit, then is drawn to the middle as the field takes hold.
      const home = ease((fall - fallBeats.stir) / 2.6);
      b.position.set(d.boss.x * (1 - home), 3.2 + (1.45 - 3.2) * down + home * -0.6 * (1 - down), d.boss.z * (1 - home));
      b.rotation.z = 0.42 * down;
      b.rotation.x = 0.34 * down;
    }
    const slamming = d.act === 'armor' && (d.move === 'slam' || d.move === 'chain') && d.aim.locked;
    b.rotation.x += (slamming ? 0.35 : 0) + (stuck ? 0.16 + 0.03 * Math.sin(time * 26) : 0) - 0.5 * this.flinch + (bare ? -0.22 : 0);
    b.rotation.z += stuck ? 0.1 * Math.sin(time * 9) : 0.06 * Math.sin(time * 1.9);
    b.position.y += 0.35 * this.flinch;
    // Small shots shove it a little; it never just ignores them.
    this.spark = Math.max(0, this.spark - dt * 7);
    b.position.x -= Math.sin(b.rotation.y) * 0.13 * this.spark;
    b.position.z -= Math.cos(b.rotation.y) * 0.13 * this.spark;
    b.rotation.x -= 0.035 * this.spark;
    const hot = d.act === 'armor' ? d.heat : 0, flash = this.spark * 0.3 + this.flinch, throb = 0.8 + 0.2 * Math.sin(time * (4 + 14 * hot));
    this.shell.heat.value = hot * throb;
    this.shell.flash.value = flash;
    this.shell.clock.value = time;
    for (const burn of this.burns) {
      burn.age += dt / 1.1;
      burn.glow.visible = burn.age < 1;
      burn.glow.scale.setScalar(0.85 * (1 - 0.5 * burn.age));
      burn.glow.material.opacity = (1 - burn.age) ** 2;
    }
    // Before a wave it rises and swells; then it comes down with all its weight.
    const swell = d.lost ? null : d.swell;
    if (swell !== null) b.position.y += swell > 0 ? 1.25 * swell * swell : -1.5 * Math.sin((1 + swell) * Math.PI) + 1.25 * swell * swell * swell * -1;
    if (d.act === 'giant') b.position.add(this.tmp.set(Math.sin(time * 31), Math.cos(time * 27), 0).multiplyScalar(0.05 + 0.1 * d.giant));
    b.visible = !dead || end < endBeats.hit + 0.9;
    b.scale.setScalar(1.4 * (dead ? Math.max(0.001, 1 - (end - endBeats.hit) / 0.9) : 1) * (1 + 0.1 * this.flinch + (swell !== null && swell > 0 ? 0.14 * swell : 0)));
    const flap = stuck || down > 0.5 ? 0.05 : d.move === 'wave' || d.move === 'pulse' || d.act === 'giant' ? 0.34 : 0.17;
    this.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (Math.sin(time * (flap > 0.3 ? 9 : 3.2)) * flap - 0.55 * down)));
    const gape = bare ? 1 : d.move === 'sling' || d.act === 'giant' ? 0.75 : slamming ? 0.85 : stuck ? 0.15 : 0.1;
    this.jaws.forEach((j, i) => {
      const side = i ? 1 : -1, want = side * (-0.12 + 0.07 * Math.sin(time * 3) + 0.62 * gape);
      j.rotation.y += (want - j.rotation.y) * Math.min(1, dt * 9);
      j.rotation.z = side * 0.3 * gape;
    });
    this.halo.rotation.z += dt * (down > 0.4 ? 0.05 : d.act === 'armor' ? 0.5 : d.act === 'giant' ? 3.4 : 1.6) * d.spin;
    const eyes = down > 0.6 && fall < fallBeats.stir ? 0x120308 : bare ? 0xfff2c0 : stuck ? 0xffb050 : 0xff2009;
    this.eye.color.setHex(eyes);
    this.wounds.forEach((w, i) => {
      // Those already used stay as scars all through the fight.
      const done = d.act !== 'armor' || i < d.hits;
      w.visible = done || (stuck && i === d.hits);
      w.scale.setScalar((done ? 0.62 : 1.06 + 0.16 * Math.sin(time * 13)) / 1.4);
    });
    this.wound.color.setHex(stuck ? 0x7dfff0 : 0xff7a3c);
    // The heart: inside until the field breaks, out for good at the end.
    const h = this.heart, at = this.tmp.set(heartAt.x, heartAt.y, heartAt.z).divideScalar(1.4);
    b.updateMatrixWorld();
    b.localToWorld(at);
    h.visible = bare || d.act === 'won' || d.act === 'giant' || (d.act === 'field' && this.flinch > 0);
    if (d.act !== 'won' || end < endBeats.hit) h.position.copy(at);
    h.rotation.y = time * 1.7;
    h.scale.setScalar(bare ? 1.25 + 0.14 * Math.sin(time * 9) : 0.7);
    const s = this.shield.material as ShaderMaterial, up_ = d.act === 'field' ? !bare : d.act === 'giant' || fall > fallBeats.risen - 0.6 && fall < 99;
    this.ward += ((up_ ? 1 : 0) - this.ward) * Math.min(1, dt * (up_ ? 3 : 14));
    this.shield.visible = this.ward > 0.02 && d.act !== 'won' && d.act !== 'armor';
    this.shield.position.copy(b.position);
    this.shield.scale.setScalar(1 + (bare ? (1 - this.ward) * 0.7 : 0));
    s.uniforms.clock!.value = time;
    s.uniforms.weak!.value = d.act === 'field' ? d.heat : 0;
    for (const tap of s.uniforms.taps!.value as Vector4[]) tap.w += dt;
    s.uniforms.power!.value = this.ward * (0.75 + 0.5 * this.flinch + 0.12 * Math.sin(time * 5));
  }

  private drawAttacks(d: Duel, time: number, player: P3, end: number): void {
    const slam = d.act === 'armor' && (d.move === 'slam' || d.move === 'chain') && !d.lost;
    this.warning.visible = this.fill.visible = slam;
    if (slam) {
      const m = duelConfig[d.move as 'slam' | 'chain'], k = Math.min(1, d.t / (m.track + m.lock));
      this.warning.position.set(d.aim.x, 0.06, d.aim.z);
      this.fill.position.set(d.aim.x, 0.05, d.aim.z);
      this.warning.scale.setScalar(m.radius);
      this.fill.scale.setScalar(Math.max(0.01, m.radius * k));
      this.warning.material.color.setHex(d.aim.locked ? 0xff3a22 : 0xffb650);
    }
    this.rings.forEach((r, i) => {
      const w = d.ripples[i];
      r.visible = !!w;
      if (!w) return;
      const field = d.act !== 'armor';
      r.position.set(w.x, field ? 0.5 : 0.07, w.z);
      r.scale.set(w.r, w.r, field ? 3 : 1);
      r.material.opacity = 0.95 * (1 - smoothstep(11, 18, w.r));
      const u = this.walls3[i]!.uniforms;
      u.time!.value = time;
      u.power!.value = 1 - smoothstep(11, 18, w.r);
      u.cold!.value = field ? 1 : 0;
    });
    const swell = d.lost ? null : d.swell;
    this.gather.visible = swell !== null && swell > 0;
    if (swell !== null && swell > 0) {
      const inward = (swell * 1.9) % 1;
      this.gather.position.set(d.act === 'armor' ? d.boss.x : 0, d.act === 'armor' ? 0.09 : 0.6, d.act === 'armor' ? d.boss.z : 0);
      this.gather.scale.setScalar(6.6 - 5.2 * inward);
      this.gather.material.opacity = 0.9 * swell * Math.sin(Math.min(1, inward + 0.15) * Math.PI);
    }
    const sweep = d.act === 'armor' && d.move === 'sweep';
    this.arms.visible = sweep;
    if (sweep) {
      const warm = Math.min(1, d.t / 1.1);
      this.arms.position.set(d.boss.x, 0, d.boss.z);
      this.arms.rotation.y = d.sweepAngle;
      this.arms.scale.set(warm < 1 ? 0.25 : 1, warm < 1 ? 0.2 : 1, warm);
    }
    const r = d.rock;
    this.rock.visible = this.tether.visible = !!r;
    if (r) {
      this.rock.position.set(r.x, r.y, r.z);
      this.rock.rotation.set(time * 3, time * 4.1, 0);
      const near = Math.hypot(r.x - player.x, r.y - player.y - 1, r.z - player.z) <= duelConfig.rock.reach;
      this.rockGlow.visible = r.stage !== 'windup';
      (this.rockGlow.material.uniforms.tint!.value as Color).setHex(r.stage === 'in' ? (near ? 0x8dfff2 : 0xff8a3a) : 0xc9fff8);
      this.rockGlow.material.uniforms.power!.value = near && r.stage === 'in' ? 1.5 : 0.6;
      this.rockGlow.scale.setScalar(near && r.stage === 'in' ? 1.3 : 1);
      this.tether.visible = r.stage === 'windup';
      const v = this.tmp.set(r.x - d.boss.x, r.y - d.boss.y, r.z - d.boss.z), L = v.length();
      this.tether.position.set(d.boss.x, d.boss.y, d.boss.z).addScaledVector(v, 0.5);
      this.tether.scale.set(1, L, 1);
      this.tether.quaternion.setFromUnitVectors(up, v.divideScalar(L));
    }
    const g = this.giant;
    g.visible = d.act === 'giant' || (d.act === 'won' && end < endBeats.hit);
    if (g.visible) {
      // Out of the sky behind the beast; sent back, it lands on it.
      const a = Math.atan2(d.boss.x - player.x, d.boss.z - player.z), k = d.giant;
      const far = this.tmp.set(Math.sin(a) * 112, 52, Math.cos(a) * 112), near = new Vector3(player.x + Math.sin(a) * 9.5, player.y + 11.5, player.z + Math.cos(a) * 9.5);
      if (d.act === 'giant') {
        g.position.copy(far).lerp(near, k * k * 0.55 + k * 0.45);
        g.scale.setScalar(12);
        // Held by the Lance: it shudders in the air and gives way, a little with every shot.
        const s = this.shove += (d.shoved - this.shove) * 0.16;
        if (s > 0.004) {
          // Away from the player, the way it came; the last shot drops it on whoever called it.
          g.position.lerp(far, 0.5 * s);
          const shake = d.shoved > 0 ? 0.35 : 0;
          g.position.x += Math.sin(time * 47) * shake;
          g.position.y += Math.cos(time * 53) * shake;
        }
        this.giantLast.copy(g.position);
      } else {
        const u = end / endBeats.hit;
        // From exactly where the last shot left it.
        g.position.copy(this.giantLast).lerp(new Vector3(d.boss.x, d.boss.y, d.boss.z), u * u * u).add(new Vector3(0, 9 * u * (1 - u), 0));
        g.scale.setScalar(12 - 7.5 * u);
      }
      g.rotation.set(time * 0.35, time * 0.22, 0.4);
      // Orange while it falls, the colour of the Lance as the Lance takes hold of it.
      const held = d.act === 'won' ? 1 : d.shoved > 0 ? 0.75 + 0.25 * d.shoved : 0.6 * d.heat;
      (this.giantFire.material.uniforms.tint!.value as Color).setHex(0xff7a35).lerp(cold, held);
      this.giantFire.material.uniforms.power!.value = 0.75 + 0.75 * held + (d.shoved > 0 ? 0.2 * Math.sin(time * 22) : 0);
    }
  }

  private drawBits(dt: number, floating: boolean): void {
    const o = this.dummy;
    o.rotation.set(0, 0, 0);
    this.bits.forEach((b, i) => {
      b.life -= dt * 0.9;
      b.vy -= (floating ? 1.5 : 9) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (!floating && b.y < 0.06 && b.life > 0) {
        b.y = 0.06;
        b.vy *= -0.35;
      }
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(i, b.life * 9, i * 2);
      o.scale.setScalar(b.life > 0 ? b.size * Math.min(1, b.life * 2) : 0);
      o.updateMatrix();
      this.burst.setMatrixAt(i, o.matrix);
    });
    this.burst.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.wall.dispose();
    this.wallLight.dispose();
    this.burst.dispose();
    disposeObject3D(this.scene);
  }
}

const cold = new Color(0x8dfff2);

/** A shockwave: a wall of broken fire (blue in orbit) with a ragged top. */
function wallMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { time: { value: 0 }, power: { value: 1 }, cold: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time, power, cold; varying vec2 at;
      void main(){ float a = at.x*6.28318, top = .66+.2*sin(a*38.+time*9.)*sin(a*17.-time*5.)+.12*sin(a*83.-time*13.);
        float h = at.y/max(.1,top); if (h > 1.) discard;
        vec3 low = mix(vec3(1.,.93,.66),vec3(.86,1.,1.),cold), high = mix(vec3(1.,.36,.08),vec3(.2,.62,1.),cold);
        gl_FragColor = vec4(mix(low,high,smoothstep(0.,.8,h)), (1.-.55*h)*power); }`,
  });
}
