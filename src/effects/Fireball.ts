import { AdditiveBlending, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3 } from 'three';
import { EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
import { palette } from '../rendering/palette.ts';
import { createGlow } from '../utils/glowTexture.ts';

const up = new Vector3(0, 1, 0);
const trail = new CylinderGeometry(0.02, 0.64, 1, 12, 14, true).translate(0, 0.5, 0);
const stone = new IcosahedronGeometry(1, 0);
const magma = new MeshBasicMaterial({ color: palette.amber });
const crust = new MeshBasicMaterial({ color: palette.inkSoft });
const incandescent = new MeshBasicMaterial({ color: palette.starWarm });

/** A hot rocky core losing slivers of incandescent material. Local +Y points
 * back up the flight path, so the wake always trails the actual approach. */
export class Fireball extends Group {
  readonly approach = EARTH_DIRECTION.clone();
  private readonly head = new Group();
  private readonly light = createGlow(palette.orange, 3.6);
  private readonly sparks = new InstancedMesh(stone, magma, 18);
  private readonly chipMatrix = new Matrix4();
  private readonly clock = { value: 0 };
  private readonly wake: Mesh;
  constructor() {
    super();
    this.wake = new Mesh(trail, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { time: this.clock, hot: { value: new Color(palette.starWarm) }, cold: { value: new Color(palette.orange) } },
      vertexShader: `
        varying vec2 st;
        uniform float time;
        void main() {
          st = uv;
          vec3 p = position;
          float v = p.y;
          p.xz *= 1.+.1*sin(37.*v-27.*time);
          p.xz += v*vec2(sin(v*15.-time*6.), cos(v*9.-time*2.))*.22;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
      fragmentShader: `
        uniform vec3 hot, cold;
        uniform float time;
        varying vec2 st;
        void main(){
          float flow = .5+.5*sin(st.x*37.699+st.y*8.-time*4.);
          float fade = (1.-st.y)*(.58+.42*flow);
          gl_FragColor = vec4(mix(hot,cold,smoothstep(.0,.50,st.y)),fade*fade);
        }`,
    }));
    const inside = new Mesh(stone, incandescent);
    inside.scale.setScalar(0.57);
    this.head.add(inside);
    const chips = new InstancedMesh(stone, crust, 10);
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, y = (i - 4.5) / 5, r = Math.sqrt(1 - y*y);
      chips.setMatrixAt(i, this.chipMatrix.makeScale(.28,.24,.25).setPosition(.42*r*Math.cos(a), .42*y, .42*r*Math.sin(a)));
    }
    this.head.add(chips);
    this.sparks.frustumCulled = false;
    this.add(this.wake, this.head, this.light, this.sparks);
    this.aim(0);
  }

  aim(seed: number): void {
    this.approach.copy(EARTH_DIRECTION).applyAxisAngle(up, Math.sin(seed*18)*.12);
    this.approach.y += .075*Math.cos(seed*13);
    this.approach.normalize();
    this.quaternion.setFromUnitVectors(up, this.approach);
  }

  fly(t: number, elapsed: number): void {
    this.clock.value = elapsed;
    this.head.rotation.set(elapsed*4,elapsed*2,elapsed*3);
    this.light.material.opacity = .53+.07*Math.sin(elapsed*30);
    this.wake.scale.y = 13+5*t;
    for (let i = 0; i < this.sparks.count; ++i) {
      const k = (elapsed*(.85+(i%4)*.21)+i*.618) % 1;
      const a = i * 2.4, d = .38+k*(1.1+.32*(i%5)), r = .088*(1-k);
      this.sparks.setMatrixAt(i, this.chipMatrix.makeScale(r,r*4,r).setPosition(d*Math.sin(a),.32+k*(5+i%9),d*Math.cos(a)));
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}
