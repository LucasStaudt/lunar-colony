import {
  AdditiveBlending, BufferGeometry, Color, ConeGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points, PointsMaterial, Scene, ShaderMaterial,
  SphereGeometry, Texture, Vector3,
} from 'three';
import type { P3 } from '../progression/duel.ts';
import { type Rain, rainConfig, type Rock, type RockKind, veinAt } from '../progression/rain.ts';
import { BrokenEarth } from '../rendering/BrokenEarth.ts';
import { nebulaDome } from '../rendering/OrbitalSky.ts';
import { buildArk } from '../rendering/OrbitModels.ts';
import { disposeObject3D } from '../utils/dispose.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { createRandom } from '../utils/math.ts';
import { LanceFx, type Struck } from './LanceFx.ts';
import { mapGeometry, mapModel } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';

const moonRadius = 120;
const up = new Vector3(0, 1, 0), front = new Vector3(0, 0, 1);
const hot: Record<RockKind, number> = { small: 0.5, shard: 0.85, big: 0.45, amber: 1.5, giant: 0.35 };
const tailTint: Record<RockKind, number> = { small: 0xff8a45, shard: 0xffb060, big: 0xff7a38, amber: 0xffc23c, giant: 0xff6a30 };

interface Body { readonly root: Group; readonly stone: Mesh<BufferGeometry, ShaderMaterial>; readonly tail: Mesh<ConeGeometry, ShaderMaterial>; readonly spin: Vector3; id: number; flash: number }

/**
 * What LUNA-1's gunner sees: the ship from behind, Collins down on the curve
 * of the Moon, the broken Earth, and the rocks coming. The camera stays at the
 * origin looking towards -Z; the rules are in progression/rain.ts.
 */
export class RainView {
  readonly scene = new Scene();
  private readonly ship = new Group();
  private readonly muzzle = new Object3D();
  private readonly plate: Texture;
  private readonly flames: Mesh<ConeGeometry, MeshBasicMaterial>[] = [];
  private readonly earth = new BrokenEarth(150);
  private readonly sky = nebulaDome(420, 2.3, 0.9);
  private readonly lance = new LanceFx();
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly bodies: Body[] = [];
  private readonly giant: Body;
  private readonly veins: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  private readonly veinGlow = createGlow(0x6ff2ff, 1);
  private readonly blasts: { mesh: Mesh<SphereGeometry, ShaderMaterial>; age: number; size: number; life: number }[] = [];
  private readonly chips: InstancedMesh;
  private readonly chip: { p: Vector3; v: Vector3; age: number; life: number; size: number }[] = [];
  private nextChip = 0;
  private nextBlast = 0;
  private readonly stars: { mesh: Mesh<ConeGeometry, ShaderMaterial>; age: number; speed: number; from: Vector3 }[] = [];
  private readonly bank = new Vector3();
  private readonly dummy = new Object3D();
  private readonly random = createRandom(2061);

  constructor() {
    const s = this.scene;
    s.background = new Color(0x060b1c);
    const sun = new DirectionalLight(0xffe6c0, 3);
    sun.position.set(-50, 60, 45);
    s.add(sun, new HemisphereLight(0x9cc4ff, 0x5a4a55, 1.25));
    s.add(this.sky);
    const at: number[] = [];
    for (let i = 0; i < 1500; i++) {
      const v = new Vector3(this.random() * 2 - 1, this.random() * 1.1 - 0.2, -this.random()).normalize().multiplyScalar(400);
      at.push(v.x, v.y, v.z);
    }
    const dots = new BufferGeometry();
    dots.setAttribute('position', new Float32BufferAttribute(at, 3));
    s.add(new Points(dots, new PointsMaterial({ color: 0xd6e6ff, size: 1.1, sizeAttenuation: true })));
    this.earth.root.position.set(-118, 62, -215);
    this.earth.root.lookAt(0, 0, 0);
    s.add(this.earth.root);
    this.buildMoon();
    this.dome = this.buildCollins();
    this.plate = this.buildShip();
    for (let i = 0; i < 22; i++) this.bodies.push(this.body(i % 2 ? 'duel-giant' : 'dust-rock-1', i));
    this.giant = this.body('duel-giant', 99);
    this.giant.stone.material.uniforms.big!.value = 1;
    for (let i = 0; i < veinAt.length; i++) this.veins.push(this.crack(veinAt[i]!, i));
    this.veinGlow.visible = false;
    s.add(this.veinGlow, this.lance.root);
    const ball = new SphereGeometry(1, 28, 18);
    for (let i = 0; i < 8; i++) {
      const mesh = new Mesh(ball, new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { age: { value: 0 }, tint: { value: new Color() } },
        vertexShader: 'varying vec3 n, v; void main(){ vec4 q = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-q.xyz); gl_Position = projectionMatrix*q; }',
        fragmentShader: `uniform float age; uniform vec3 tint; varying vec3 n, v;
          void main(){ float f = clamp(dot(n,v),0.,1.), rim = (1.-f)*(1.-f), fade = (1.-age)*(1.-age);
            float k = rim*1.6*fade + f*f*f*max(0.,1.-age*3.2)*1.5;
            gl_FragColor = vec4(mix(tint, vec3(1.), max(0.,1.-age*4.))*k, 1.); }`,
      }));
      mesh.visible = false;
      this.blasts.push({ mesh, age: 9, size: 1, life: 0.6 });
      s.add(mesh);
    }
    this.chips = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshBasicMaterial(), 220);
    this.chips.frustumCulled = false;
    for (let i = 0; i < this.chips.count; i++) {
      this.chip.push({ p: new Vector3(), v: new Vector3(), age: 9, life: 1, size: 0 });
      this.chips.setColorAt(i, new Color(0xffffff));
    }
    s.add(this.chips);
  }

  // ------------------------------------------------------------------- building

  private buildMoon(): void {
    const c = rainConfig.collins, geo = new SphereGeometry(moonRadius, 128, 96);
    // The sphere touches Collins on the side that faces the camera.
    const drop = Math.sqrt(moonRadius ** 2 - 26 ** 2);
    const moon = new Mesh(geo, new ShaderMaterial({
      uniforms: { sun: { value: new Vector3(-0.55, 0.66, 0.5).normalize() }, home: { value: new Vector3(0, drop, 26) } },
      vertexShader: 'varying vec3 at, n; void main(){ at = position; n = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 at, n; uniform vec3 sun, home;
        float h(vec3 p){ p = fract(p*vec3(.1031,.103,.0973)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
        float g(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        // Craters: a dark bowl with one lit rim, in three sizes.
        vec2 bowls(vec3 p, float size){ vec3 q = p/size, i = floor(q), f = fract(q); vec2 r = vec2(0.);
          for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){ vec3 k = vec3(float(x),float(y),float(z)), s = i+k;
            float a = h(s); if (a < .45) continue;
            vec3 d = k+vec3(h(s+7.),h(s+19.),h(s+31.))-f; float R = .16+.26*a, l = length(d)/R; if (l > 1.35) continue;
            float side = dot(normalize(d), sun);
            r.x += smoothstep(1.,.5,l)*.5; r.y += side*smoothstep(1.3,1.,l)*smoothstep(.55,.95,l); }
          return r; }
        void main(){
          float lit = clamp(dot(n,sun),0.,1.), dust = .55*g(at*.16)+.3*g(at*.7)+.15*g(at*3.);
          vec2 a = bowls(at,17.), b = bowls(at+40.,6.5), c = bowls(at+90.,2.4);
          float shade = .5+.55*(dust-.35)-.42*(a.x+b.x*.8+c.x*.5)-.62*(a.y+b.y*.8+c.y*.5);
          vec3 col = mix(vec3(.075,.085,.15),vec3(.42,.40,.42),clamp(shade,0.,1.3));
          col *= .35+.8*smoothstep(-.05,.95,lit);
          // Lamp light and the root on the ground round Collins.
          float near = length(at-home); col += vec3(.55,.33,.13)*exp(-near*near*.035)+vec3(.05,.3,.24)*exp(-near*.16);
          gl_FragColor = vec4(col,1.); }`,
    }));
    moon.position.set(c.x, c.y - drop, c.z - 26);
    this.scene.add(moon);
  }

  /** The base we know, as small as it looks from up here, under the root's dome. */
  private buildCollins(): Mesh<SphereGeometry, ShaderMaterial> {
    const c = rainConfig.collins, home = new Group();
    home.position.set(c.x, c.y, c.z);
    home.rotation.x = 0.2;
    const put = (id: MapModelId, x: number, z: number, s: number, yaw: number): void => {
      const m = mapModel(id);
      m.position.set(x, -0.05, z);
      m.scale.setScalar(s);
      m.rotation.y = yaw;
      m.castShadow = m.receiveShadow = false;
      home.add(m);
    };
    put('habitat', 0, 0, 0.42, 0.3);
    put('greenhouse', -2, 0.8, 0.46, 0.9);
    put('workshop', 1.9, 0.5, 0.46, -0.7);
    put('canteen', 0.6, 1.9, 0.44, -0.2);
    for (const [x, y, z, r] of [[0, 1, 0, 3.4], [-2, 0.7, 0.8, 1.7], [1.9, 0.7, 0.6, 1.7], [0.6, 0.6, 2, 1.9]] as const) {
      const glow = createGlow(0xffc46a, r);
      glow.position.set(x, y, z + 0.6);
      glow.material.opacity = 0.42;
      home.add(glow);
    }
    this.scene.add(home);
    const dome = new Mesh(new SphereGeometry(rainConfig.dome, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { time: { value: 0 }, power: { value: 1 }, flash: { value: 0 } },
      vertexShader: 'varying vec3 n, v, at; void main(){ at = position; vec4 q = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-q.xyz); gl_Position = projectionMatrix*q; }',
      fragmentShader: `uniform float time, power, flash; varying vec3 n, v, at;
        void main(){ float rim = 1.-abs(dot(n,v)); rim *= rim; float a = atan(at.z,at.x);
          float root = clamp(1.-abs(sin(a*4.+at.y*1.1+sin(at.y*2.)*.35))*7.,0.,1.);
          float run = .5+.5*sin(at.y*3.-time*2.6);
          vec3 c = mix(vec3(1.,.42,.2),vec3(.3,1.,.8),power);
          gl_FragColor = vec4(c*(rim*.42+root*(.1+.16*run)*(.35+.65*power))+vec3(1.,.86,.6)*flash*(rim+.28+root*.7),1.); }`,
    }));
    dome.position.copy(home.position);
    dome.rotation.x = 0.2;
    this.scene.add(dome);
    return dome;
  }

  private buildShip(): Texture {
    const hull = new Group(), plate = buildArk(hull, true);
    hull.rotation.y = Math.PI / 2; // nose (+X) away from us
    this.ship.add(hull);
    const gold = new MeshLambertMaterial({ color: 0xffbe55, flatShading: true }), light = new MeshBasicMaterial({ color: 0x86fff2 });
    // The Lance of Orla, strapped to the roof: it has to be seen from behind.
    const lance = new Group();
    lance.position.set(0, 1.62, -2.6);
    lance.rotation.x = -Math.PI / 2;
    const shaft = new Mesh(new ConeGeometry(0.34, 6.2, 6), gold), tip = new Mesh(new ConeGeometry(0.24, 1.7, 6), light);
    tip.position.y = 3.6;
    lance.add(shaft, tip);
    for (const side of [-1, 1]) {
      const tine = new Mesh(new ConeGeometry(0.15, 2.6, 5), gold);
      tine.position.set(side * 0.62, 1.6, 0);
      tine.rotation.z = side * 0.16;
      lance.add(tine);
    }
    this.muzzle.position.set(0, 4.5, 0);
    lance.add(this.muzzle);
    this.ship.add(lance);
    for (const side of [-1, 1]) {
      const flame = new Mesh(new ConeGeometry(0.34, 2.6, 10, 1, true), new MeshBasicMaterial({ color: 0x7ff4ff, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false }));
      flame.rotation.x = Math.PI / 2;
      flame.position.set(0, side * 0.55, 7.4);
      this.flames.push(flame);
      this.ship.add(flame);
    }
    this.ship.scale.setScalar(0.42);
    this.ship.position.set(-5.2, -4.3, -15);
    this.scene.add(this.ship);
    return plate;
  }

  private body(model: MapModelId, seed: number): Body {
    const source = mapGeometry(model);
    const stone = new Mesh(source, new ShaderMaterial({
      vertexColors: true,
      uniforms: { heat: { value: 0.5 }, flash: { value: 0 }, near: { value: 0 }, time: { value: 0 }, big: { value: 0 }, way: { value: new Vector3(0, -1, 1) } },
      vertexShader: 'varying vec3 n, w, c, at, v; void main(){ c = color; at = position; vec4 q = modelMatrix*vec4(position,1.); w = q.xyz; n = normalize(mat3(modelMatrix)*normal); v = normalize(cameraPosition-w); gl_Position = projectionMatrix*viewMatrix*q; }',
      fragmentShader: `varying vec3 n, w, c, at, v; uniform float heat, flash, near, time, big; uniform vec3 way;
        float h(vec3 p){ p = fract(p*vec3(.1031,.103,.0973)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
        float g(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 N = normalize(n);
          float sun = max(0.,dot(N,normalize(vec3(-.55,.66,.5)))), grey = dot(c,vec3(.3,.5,.2));
          float step1 = smoothstep(.12,.2,sun)*.5+smoothstep(.55,.62,sun)*.5;
          vec3 rock = mix(vec3(.15,.10,.12),vec3(.40,.27,.23),clamp(grey*2.2,0.,1.))*(.3+step1*.9);
          float edge = abs(g(at*3.4+3.)-.5)+.35*abs(g(at*8.)-.5), wide = .035+.075*heat+.05*near;
          float seam = smoothstep(wide,wide*.25,edge)*(1.-.45*big);
          float nose = smoothstep(.0,1.,dot(N,normalize(way))), rim = 1.-max(0.,dot(N,normalize(v))); rim *= rim;
          vec3 fire = vec3(2.1,.6,.1)*(seam*(.7+heat*.9)*(.85+.15*sin(time*9.+at.y*6.))+nose*nose*heat*(.55+near*.7)+rim*heat*.8);
          gl_FragColor = vec4(rock+fire+vec3(.7,.95,1.)*flash*(.35+rim),1.); }`,
    }));
    const tail = new Mesh(new ConeGeometry(1, 1, 14, 5, true), tailMaterial());
    const root = new Group();
    root.add(stone, tail);
    root.visible = false;
    this.scene.add(root);
    const r = createRandom(seed * 77 + 5);
    return { root, stone, tail, id: -1, flash: 0, spin: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.5 + r() * 0.9) };
  }

  /** A crooked seam of blue light lying on the giant's face. */
  private crack(at: P3, seed: number): Mesh<BufferGeometry, MeshBasicMaterial> {
    const r = createRandom(seed * 31 + 11), spots: number[] = [], arms = seed === veinAt.length - 1 ? 7 : 4;
    for (let a = 0; a < arms; a++) {
      let ang = (a / arms) * Math.PI * 2 + r() * 0.6, x = 0, y = 0, w = 0.055;
      for (let k = 0; k < 5; k++) {
        const len = 0.055 + r() * 0.045, nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len, ex = -Math.sin(ang), ey = Math.cos(ang), w2 = w * 0.66;
        spots.push(x + ex * w, y + ey * w, 0, x - ex * w, y - ey * w, 0, nx + ex * w2, ny + ey * w2, 0, nx + ex * w2, ny + ey * w2, 0, x - ex * w, y - ey * w, 0, nx - ex * w2, ny - ey * w2, 0);
        x = nx;
        y = ny;
        w = w2;
        ang += (r() - 0.5) * 1.3;
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(spots, 3));
    const mesh = new Mesh(g, new MeshBasicMaterial({ color: 0x7ff6ff, side: DoubleSide, transparent: true, depthTest: false }));
    mesh.position.set(at.x, at.y, at.z).multiplyScalar(1.02);
    mesh.quaternion.setFromUnitVectors(front, new Vector3(at.x, at.y, at.z).normalize());
    mesh.renderOrder = 4;
    mesh.visible = false;
    this.giant.root.add(mesh);
    return mesh;
  }

  // --------------------------------------------------------------------- playing

  /** From the Lance on the ship to a point. */
  fire(to: P3, kind: Struck): void {
    this.muzzle.updateWorldMatrix(true, false);
    const from = this.muzzle.getWorldPosition(new Vector3()), d = Math.max(1, Math.hypot(to.x, to.y, to.z));
    this.lance.fire(from, to, { x: -to.x / d, y: -to.y / d, z: -to.z / d }, kind);
  }

  flash(id: number): void {
    const b = this.giant.id === id ? this.giant : this.bodies.find((q) => q.id === id);
    if (b) b.flash = 1;
  }

  blast(at: P3, size: number, tint: number, life = 0.6): void {
    const b = this.blasts[this.nextBlast++ % this.blasts.length]!;
    b.mesh.position.set(at.x, at.y, at.z);
    (b.mesh.material.uniforms.tint!.value as Color).setHex(tint);
    b.age = 0;
    b.size = size;
    b.life = life;
  }

  burst(at: P3, count: number, speed: number, size: number, tints: readonly number[]): void {
    const c = new Color();
    for (let i = 0; i < count; i++) {
      const n = this.nextChip++ % this.chip.length, q = this.chip[n]!;
      q.p.set(at.x, at.y, at.z);
      q.v.set(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).normalize().multiplyScalar(speed * (0.35 + this.random()));
      q.age = 0;
      q.life = 0.6 + this.random() * 0.9;
      q.size = size * (0.35 + this.random());
      this.chips.setColorAt(n, c.setHex(tints[i % tints.length]!));
    }
    if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
  }

  strike(): void {
    this.dome.material.uniforms.flash!.value = 1;
  }

  draw(rain: Rain, dt: number, time: number, yaw: number, pitch: number, after: number): void {
    // The ship drifts to where the sight goes and leans into it.
    const s = this.ship, wantX = Math.sin(yaw) * 6.5 - 5.2, wantY = -4.3 + Math.max(-0.1, pitch) * 3.6, k = 1 - Math.exp(-dt * 3.2);
    this.bank.x += ((wantX - s.position.x) * 0.11 - this.bank.x) * k;
    s.position.x += (wantX - s.position.x) * k;
    s.position.y += (wantY + Math.sin(time * 1.3) * 0.12 - s.position.y) * k;
    s.rotation.set(pitch * 0.55 + 0.04, -yaw * 0.6, -this.bank.x * 1.4 + Math.sin(time * 0.9) * 0.02);
    for (const f of this.flames) f.scale.set(1, 0.8 + 0.25 * Math.sin(time * 37 + f.position.y * 9) + Math.abs(this.bank.x) * 0.9, 1);
    this.earth.update(time);
    const u = this.dome.material.uniforms, power = rain.shields / rainConfig.shields;
    u.time!.value = time;
    u.power!.value += (power - (u.power!.value as number)) * Math.min(1, dt * 4);
    u.flash!.value = Math.max(0, (u.flash!.value as number) - dt * 1.7);
    this.rocks(rain, dt, time);
    this.lance.update(dt);
    for (const b of this.blasts) {
      b.age += dt / b.life;
      b.mesh.visible = b.age < 1;
      if (!b.mesh.visible) continue;
      b.mesh.scale.setScalar(Math.max(0.01, b.size * (1 - (1 - b.age) ** 3)));
      b.mesh.material.uniforms.age!.value = b.age;
    }
    this.chip.forEach((q, i) => {
      q.age += dt;
      const live = q.age < q.life;
      q.p.addScaledVector(q.v, live ? dt : 0);
      this.dummy.position.copy(q.p);
      this.dummy.rotation.set(q.age * 5, q.age * 4 + i, 0);
      this.dummy.scale.setScalar(live ? q.size * (1 - q.age / q.life) : 0);
      this.dummy.updateMatrix();
      this.chips.setMatrixAt(i, this.dummy.matrix);
    });
    this.chips.instanceMatrix.needsUpdate = true;
    if (after > 0.5) this.shower(dt, after);
  }

  private rocks(rain: Rain, dt: number, time: number): void {
    const c = rainConfig.collins;
    for (const b of this.bodies) if (b.id >= 0 && !rain.rocks.some((r) => r.id === b.id)) {
      b.id = -1;
      b.root.visible = false;
    }
    const big = rain.giant;
    this.giant.root.visible = !!big;
    this.giant.id = big?.id ?? -1;
    for (const r of rain.rocks) {
      let b = r === big ? this.giant : this.bodies.find((q) => q.id === r.id);
      if (!b) {
        b = this.bodies.find((q) => q.id < 0);
        if (!b) continue;
        b.id = r.id;
        b.flash = 0;
      }
      this.show(b, r, dt, time, c);
    }
    const open = big && rain.vein;
    this.veins.forEach((v, i) => {
      const now = !!open && i === rain.veins, done = !!big && i < rain.veins;
      v.visible = now || done;
      v.material.color.setHex(now ? 0x8ffbff : 0xff8a3a);
      v.material.opacity = now ? 0.8 + 0.2 * Math.sin(time * 11) : 0.75;
      v.scale.setScalar(now ? (i === veinAt.length - 1 ? 2 : 1.25) * (1 + 0.07 * Math.sin(time * 11)) : 1.5);
    });
    this.veinGlow.visible = !!open;
    if (open) {
      const core = rain.veins >= rainConfig.veins;
      this.veinGlow.position.set(open.x * 0.97, open.y * 0.97, open.z * 0.97);
      this.veinGlow.scale.setScalar((core ? 26 : 13) * (1 + 0.12 * Math.sin(time * 11)));
      this.veinGlow.material.opacity = 0.75;
    }
  }

  private show(b: Body, r: Rock, dt: number, time: number, c: P3): void {
    const u = b.stone.material.uniforms, giant = r.kind === 'giant', size = giant ? r.radius * 1.08 : r.radius * 1.12;
    const way = new Vector3(c.x - r.x, c.y - r.y, c.z - r.z).normalize(), entry = Math.min(1, (r.t * r.seconds) / (giant ? 2.4 : 0.6));
    b.root.visible = true;
    b.root.position.set(r.x, r.y, r.z);
    b.root.scale.setScalar(size * (0.15 + 0.85 * entry));
    // The giant hangs almost still, so its cracks stay where they are.
    if (giant) b.stone.rotation.set(0.1 * Math.sin(time * 0.31), 0.6 + 0.09 * Math.sin(time * 0.23), 0.4);
    else b.stone.rotation.set(time * b.spin.x, time * b.spin.y, time * b.spin.z);
    b.flash = Math.max(0, b.flash - dt * 6);
    u.flash!.value = b.flash;
    u.heat!.value = hot[r.kind];
    u.near!.value = r.t * r.t;
    u.time!.value = time;
    (u.way!.value as Vector3).copy(way);
    const long = giant ? 3.4 : 8 + 7 * r.t;
    b.tail.quaternion.setFromUnitVectors(up, way.clone().negate());
    b.tail.scale.set(giant ? 1.05 : 0.86, long, giant ? 1.05 : 0.86);
    b.tail.position.copy(way).multiplyScalar(-long / 2);
    (b.tail.material.uniforms.tint!.value as Color).setHex(tailTint[r.kind]);
    b.tail.material.uniforms.time!.value = time + b.id;
    b.tail.material.uniforms.power!.value = (giant ? 0.22 : 1.5) * entry;
  }

  /** What is left of it falls as shooting stars. */
  private shower(dt: number, after: number): void {
    if (!this.stars.length) for (let i = 0; i < 34; i++) {
      const mesh = new Mesh(new ConeGeometry(0.11, 5.5, 5, 3, true), tailMaterial());
      (mesh.material.uniforms.tint!.value as Color).setHex(i % 3 ? 0xffd890 : 0xb8f4ff);
      mesh.material.uniforms.power!.value = 1.5;
      this.scene.add(mesh);
      this.stars.push({ mesh, age: -this.random() * 3.4, speed: 20 + this.random() * 18, from: new Vector3((this.random() - 0.5) * 110, 26 + this.random() * 28, -48 - this.random() * 60) });
    }
    const way = new Vector3(-0.42, -0.86, 0.1).normalize();
    for (const q of this.stars) {
      q.age += dt;
      const on = q.age > 0 && q.age < 1.9;
      q.mesh.visible = on;
      if (!on) {
        if (q.age >= 1.9 && after < 9) q.age = -this.random() * 1.6;
        continue;
      }
      q.mesh.position.copy(q.from).addScaledVector(way, q.age * q.speed);
      q.mesh.quaternion.setFromUnitVectors(up, way.clone().negate());
      q.mesh.material.uniforms.power!.value = 1.5 * Math.sin((q.age / 1.9) * Math.PI);
    }
  }

  dispose(): void {
    this.plate.dispose();
    this.earth.root.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof ShaderMaterial) for (const u of Object.values(o.material.uniforms)) if (u.value instanceof Texture) u.value.dispose();
    });
    if (this.sky.material instanceof MeshBasicMaterial) this.sky.material.map?.dispose();
    disposeObject3D(this.scene);
  }
}

/** Fire behind a rock: bright at the rock, gone at the end. */
function tailMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { tint: { value: new Color(0xff8a45) }, time: { value: 0 }, power: { value: 0.8 } },
    vertexShader: 'varying float u, e; void main(){ u = uv.y; vec4 q = modelViewMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*normal), v = normalize(-q.xyz); e = abs(dot(n,v)); gl_Position = projectionMatrix*q; }',
    fragmentShader: `uniform vec3 tint; uniform float time, power; varying float u, e;
      void main(){ float k = (1.-u)*(1.-u)*(.35+.65*e)*(.82+.18*sin(u*26.+time*24.));
        gl_FragColor = vec4(mix(tint,vec3(1.,.93,.75),(1.-u)*e*.55)*k*power,1.); }`,
  });
}
