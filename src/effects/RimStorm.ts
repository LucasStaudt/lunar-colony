import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { palette } from '../rendering/palette.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { worldData } from '../world/worldData.ts';

/** A veil of charged regolith over the rim, with a lower bank at Komarov.
 * The advancing bands share one mesh. Neither dust nor sparks need a light. */
export class RimStorm {
  private readonly uniforms = {
    time: { value: 0 }, strength: { value: 1 }, focus: { value: 0 },
    dust: { value: new Color(palette.creamShade) }, shade: { value: new Color(palette.basalt) },
    charge: { value: new Color(palette.moonGlass) }, ochre: { value: new Color(palette.amber) },
  };
  readonly root: Mesh;
  constructor() {
    const pos: number[] = [], uv: number[] = [], indices: number[] = [];
    const radius = worldData.boundsRadius + 2.4;
    const pass = worldData.pass;
    const n = 192;
    for (let i = 0; i <= n; i++) {
      const a = i * Math.PI * 2 / n + Math.atan2(pass.dirX, pass.dirZ);
      const x = radius * Math.sin(a), z = radius * Math.cos(a);
      const y = terrainHeight(x, z);
      pos.push(x, y - 2.8, z, x, y + 14, z);
      uv.push(i / n, 0, i / n, 1);
      const j = 2 * i;
      if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    this.root = new Mesh(g, new ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
      vertexShader: `
        varying vec2 st;
        void main(){
          st = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 st;
        uniform float time, strength, focus;
        uniform vec3 dust, shade, charge, ochre;
        float hash(vec2 p){
          vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float field(vec2 p, float period){
          vec2 j = floor(p), f = fract(p);
          f = f*f*(3.-2.*f);
          vec2 k = vec2(mod(j.x,period),j.y);
          vec2 l = vec2(mod(j.x+1.,period),j.y);
          return mix(mix(hash(k),hash(l),f.x),mix(hash(k+vec2(0,1)),hash(l+vec2(0,1)),f.x),f.y);
        }
        void main(){
          float gap = 1.-smoothstep(.012,.049,min(st.x,1.-st.x));
          float power = strength * (1.-.58*gap*focus);
          float h = (st.y-.15) / max(.03,power);
          if (h > .84) discard;
          float x = st.x - .014*time;
          float billow = field(vec2(26.*x,4.*h-.35*time),26.);
          float curl = field(vec2(67.*x-.72*time,h*12.+billow*2.),67.);
          float streak = field(vec2(x*95.-1.4*time, h*55.+6.*curl),95.);
          float density = .5*billow+.32*curl+.18*streak;
          float alpha = (1.-smoothstep(.03,.8,h+.57*(.54-density))) * (.48+.52*density);
          vec3 rock = mix(shade,dust,smoothstep(.21,.91,density)*.84);
          float band = smoothstep(.64,.85,streak)*smoothstep(.45,.78,curl);
          rock += ochre * band*.75;
          float lane = st.x*12.;
          float arc = abs(fract(lane)-.5+.18*(field(vec2(floor(lane),h*18.+floor(time*6.)),12.)-.5));
          float pulse = pow(max(0.,sin(time*3.3+floor(lane)*7.7)),18.);
          float spark = (1.-smoothstep(.001,.005,arc))*pulse;
          rock += charge * (spark*1.8+.33*pulse*(1.-smoothstep(.0,.16,arc)));
          gl_FragColor = vec4(rock, alpha * smoothstep(.0,.45,power));
        }`,
    }));
    this.root.name = 'gagarin-dust';
  }

  update(time: number, dt: number, power: number, tuned: boolean, snap = false): void {
    const u = this.uniforms;
    u.time.value = time;
    const k = snap ? 1 : 1 - Math.exp(-dt * 1.45);
    u.strength.value += (power - u.strength.value) * k;
    u.focus.value += (Number(tuned) - u.focus.value) * k;
    this.root.visible = u.strength.value > 0.012;
  }
}
