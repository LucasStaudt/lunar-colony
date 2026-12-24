import {
  AdditiveBlending, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, ShaderMaterial, type Sprite, Vector3,
} from 'three';
import type { P3 } from '../progression/duel.ts';
import { createGlow } from '../utils/glowTexture.ts';

/** What the shot met. */
export type Struck = 'air' | 'stone' | 'shell' | 'ward' | 'rock' | 'good' | 'perfect';

/** Colour of the bolt, size of the burst, whether a ring opens on what it hit. */
const looks: Record<Struck, { bolt: number; burst: number; size: number; ring: number }> = {
  air: { bolt: 0x74e8ff, burst: 0x74e8ff, size: 0, ring: 0 },
  stone: { bolt: 0x74e8ff, burst: 0xbfe9ff, size: 1.3, ring: 0.7 },
  shell: { bolt: 0x74e8ff, burst: 0xffa648, size: 2.4, ring: 1.0 },
  ward: { bolt: 0x74e8ff, burst: 0xffc46a, size: 2.1, ring: 1.7 },
  rock: { bolt: 0x74e8ff, burst: 0xffa648, size: 2.2, ring: 1.1 },
  good: { bolt: 0xa8ffe9, burst: 0x8dfff0, size: 5.5, ring: 3.4 },
  perfect: { bolt: 0xffe9a0, burst: 0xffe08a, size: 6.5, ring: 4.4 },
};
const up = new Vector3(0, 1, 0), out = new Vector3(0, 0, 1), boltLife = 0.3, burstLife = 0.42;

interface Bolt { mesh: Mesh<CylinderGeometry, ShaderMaterial>; age: number }
interface Burst { flash: Sprite; core: Sprite; ring: Mesh<RingGeometry, MeshBasicMaterial>; age: number; look: (typeof looks)[Struck] }

/**
 * The Lance of Orla being fired: a bolt with a bright head and two strands of
 * light wound round it, the flash at the muzzle, and what happens where it
 * lands. Pooled: firing without a pause allocates nothing.
 */
export class LanceFx {
  readonly root = new Group();
  private readonly bolts: Bolt[] = [];
  private readonly bursts: Burst[] = [];
  private readonly muzzle = createGlow(0x9ff6ff, 1);
  private readonly muzzleCore = createGlow(0xffffff, 1);
  private muzzleAge = 9;
  private muzzleSize = 1;
  private nextBolt = 0;
  private nextBurst = 0;
  private readonly from = new Vector3();
  private readonly way = new Vector3();

  constructor() {
    const tube = new CylinderGeometry(1, 1, 1, 10, 1, true);
    for (let i = 0; i < 6; i++) {
      const mesh = new Mesh(tube, new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
        uniforms: { age: { value: 0 }, span: { value: 1 }, tint: { value: new Color() }, power: { value: 1 } },
        vertexShader: 'varying vec2 at; varying float edge; void main(){ at = uv; vec3 n = normalize(normalMatrix*normal); vec4 q = modelViewMatrix*vec4(position,1.); vec3 way = normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz), see = normalize(q.xyz); edge = clamp(abs(dot(n,normalize(see-way*dot(see,way)+1e-4))),0.,1.); gl_Position = projectionMatrix*q; }',
        // at.y runs from the muzzle to the target; the head gets there in the first fifth of its life.
        fragmentShader: `uniform float age, span, power; uniform vec3 tint; varying vec2 at; varying float edge;
          void main(){ float u = at.y, head = min(1., age*5.), gone = clamp((age-.25)/.75,0.,1.);
            if (u > head) discard;
            float metres = u*span, tail = smoothstep(gone-.05, gone+.55, u+.25*(1.-gone));
            float e2 = edge*edge, e4 = e2*e2, core = e4*e4*(1.-smoothstep(.3,.85,age));
            float w = clamp(.5+.5*sin(at.x*12.566+metres*3.4-age*16.),0.,1.); w *= w; w *= w; float twist = w*w*(1.-age);
            float tip = exp(-(head-u)*span*1.1)*(1.-smoothstep(.2,.3,age));
            float k = (core*2.6+twist*1.1+e2*.3*(1.-age))*tail+tip*edge*2.4;
            gl_FragColor = vec4(mix(tint, vec3(1.), clamp(core+tip,0.,1.)*.75)*k*power, 1.); }`,
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.bolts.push({ mesh, age: 9 });
      this.root.add(mesh);
    }
    const disc = new RingGeometry(0.78, 1, 40);
    for (let i = 0; i < 8; i++) {
      const flash = createGlow(0xffffff, 1), core = createGlow(0xffffff, 1);
      const ring = new Mesh(disc, new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
      flash.visible = core.visible = ring.visible = false;
      this.bursts.push({ flash, core, ring, age: 9, look: looks.air });
      this.root.add(flash, core, ring);
    }
    this.muzzle.visible = this.muzzleCore.visible = false;
    this.root.add(this.muzzle, this.muzzleCore);
  }

  /** From the muzzle to `to`, whose surface looks along `normal`. */
  fire(muzzle: P3, to: P3, normal: P3, kind: Struck): void {
    const look = looks[kind], big = kind === 'good' || kind === 'perfect';
    this.from.set(muzzle.x, muzzle.y, muzzle.z);
    this.way.set(to.x, to.y, to.z).sub(this.from);
    const span = Math.max(0.1, this.way.length()), bolt = this.bolts[this.nextBolt++ % this.bolts.length]!, u = bolt.mesh.material.uniforms, wide = big ? 0.4 : 0.22;
    bolt.age = 0;
    bolt.mesh.position.copy(this.from).addScaledVector(this.way, 0.5);
    bolt.mesh.scale.set(wide, span, wide);
    bolt.mesh.quaternion.setFromUnitVectors(up, this.way.divideScalar(span));
    u.span!.value = span;
    u.power!.value = big ? 2 : 1.35;
    (u.tint!.value as Color).setHex(look.bolt);
    this.muzzle.position.copy(this.from).addScaledVector(this.way, 0.12);
    this.muzzleCore.position.copy(this.muzzle.position);
    this.muzzle.material.color.setHex(look.bolt);
    this.muzzleAge = 0;
    this.muzzleSize = big ? 2.1 : 1.35;
    if (look.size > 0) this.burst(to, normal, look);
  }

  private burst(to: P3, normal: P3, look: (typeof looks)[Struck]): void {
    const b = this.bursts[this.nextBurst++ % this.bursts.length]!;
    b.age = 0;
    b.look = look;
    b.ring.position.set(to.x + normal.x * 0.12, to.y + normal.y * 0.12, to.z + normal.z * 0.12);
    b.ring.quaternion.setFromUnitVectors(out, this.way.set(normal.x, normal.y, normal.z).normalize());
    b.flash.position.copy(b.ring.position);
    b.core.position.copy(b.ring.position);
    b.flash.material.color.setHex(look.burst);
    b.ring.material.color.setHex(look.burst);
  }

  update(dt: number): void {
    for (const b of this.bolts) {
      b.age += dt / boltLife;
      b.mesh.visible = b.age < 1;
      b.mesh.material.uniforms.age!.value = b.age;
    }
    for (const b of this.bursts) {
      b.age += dt / burstLife;
      const on = b.age < 1, fade = 1 - b.age, grow = 1 - (1 - Math.min(1, b.age)) ** 3;
      b.flash.visible = b.core.visible = b.ring.visible = on;
      if (!on) continue;
      b.flash.scale.setScalar(b.look.size * (0.55 + 0.7 * grow));
      b.flash.material.opacity = fade * fade;
      b.core.scale.setScalar(b.look.size * 0.45 * (1 - 0.6 * b.age));
      b.core.material.opacity = Math.max(0, 1 - b.age * 2.4);
      b.ring.scale.setScalar(Math.max(0.01, b.look.ring * (0.15 + grow)));
      b.ring.material.opacity = 0.9 * fade * fade;
    }
    this.muzzleAge += dt / 0.11;
    this.muzzle.visible = this.muzzleCore.visible = this.muzzleAge < 1;
    this.muzzle.scale.setScalar(this.muzzleSize * (1 - 0.5 * this.muzzleAge));
    this.muzzleCore.scale.setScalar(this.muzzleSize * 0.42 * (1 - this.muzzleAge * 0.6));
  }
}
