import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points,
  ShaderMaterial,
} from 'three';
import { mapGeometry, mapMaterial, mapModel } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';

/** Shared by the two worlds: scattered models, ground that shows its layers, water and smoke. */

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly yaw?: number; readonly s: number; readonly sy?: number; readonly tilt?: number }

/** Many copies of a model in one draw. */
export function scatter(parent: Object3D, id: MapModelId, spots: readonly Spot[], material: Material = mapMaterial()): InstancedMesh | undefined {
  if (!spots.length) return undefined;
  const mesh = new InstancedMesh(mapGeometry(id), material, spots.length), o = new Object3D();
  o.rotation.order = 'YXZ';
  spots.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0);
    o.scale.set(p.s, p.sy ?? p.s, p.s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.name = `map-${id}`;
  mesh.userData.noMerge = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

/** The same, in groups the camera can cull: one draw per region and variant. */
export function scatterByRegion(parent: Object3D, ids: readonly MapModelId[], spots: readonly Spot[], size: number): void {
  const near = new Map<string, Spot[]>();
  spots.forEach((p, i) => {
    const key = `${i % ids.length}:${Math.round(p.x / size)}:${Math.round(p.z / size)}`;
    near.set(key, [...(near.get(key) ?? []), p]);
  });
  for (const [key, list] of near) scatter(parent, ids[Number(key.split(':')[0])]!, list);
}

export const glowMaterial = (color: number): MeshBasicMaterial => new MeshBasicMaterial({ color, vertexColors: true });

/** The stone every discovery stands on, with a ring of light of its own colour. */
export function relicFoot(material: MeshBasicMaterial): Group {
  const g = new Group(), ring = new Mesh(mapGeometry('relic-foot-light'), material);
  ring.userData.noMerge = true;
  g.add(mapModel('relic-foot'), ring);
  return g;
}

/**
 * Ground of a world. The colour painted per vertex (every 1.7 m) stays as the
 * base; layers, cracks and grain are worked out per pixel from the position,
 * so a cliff shows clean strata instead of the triangles it is made of.
 */
export function planetSkin(kind: 'ice' | 'dust'): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vUp = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt; varying vec3 vUp;
      float dice(vec2 p){ vec3 q = fract(p.xyx*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y); }
      // Distance to the nearest fracture: straight breaks that meet at corners.
      float split(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+vec2(dice(i+g),dice(i+g+31.7))*.9-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vUp); float flatness = n.y, steep = 1.-smoothstep(.62,.84,flatness);
        float far = smoothstep(150.,30.,length(vViewPosition));
        // Walls are seen from the side: their own coordinates run along them.
        vec2 along = vec2(abs(n.x) > abs(n.z) ? vAt.z : vAt.x, vAt.y);
        float wob = soft(vAt.xz*.05)*3.2+soft(vAt.xz*.21)*.8;
      ` + (kind === 'dust' ? `
        float level = vAt.y*.95+wob, bed = floor(level), in_ = fract(level), tone = dice(vec2(bed,3.7));
        vec3 rock = mix(vec3(.32,.085,.052), vec3(.55,.175,.07), smoothstep(.1,.8,tone)); rock = mix(rock, vec3(.68,.29,.12), smoothstep(.7,.95,tone));
        rock *= .74+.26*smoothstep(0.,.2,in_)*smoothstep(1.,.86,in_)+.16*(soft(along*vec2(1.3,.35))-.5);
        rock *= .84+.16*smoothstep(.3,.7,soft(vec2(along.x*.55,along.y*.04)));
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);
        // Wind ripples on the sand, and grit.
        float lane = vAt.x*.92+vAt.z*.4, ripple = sin(lane*3.1+soft(vAt.xz*.16)*9.);
        float dunes = smoothstep(.2,.8,soft(vAt.xz*.035+4.));
        diffuseColor.rgb *= 1.+(1.-steep)*far*(.075*ripple*dunes+.13*(soft(vAt.xz*2.3)-.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44,.17,.085), (1.-steep)*.3*smoothstep(.66,.86,soft(vAt.xz*.085+9.)));` : `
        float level = vAt.y*.8+wob, bed = floor(level), in_ = fract(level), tone = dice(vec2(bed,8.1));
        vec3 rock = mix(vec3(.035,.17,.36), vec3(.12,.40,.62), tone); rock = mix(rock, vec3(.46,.78,.88), smoothstep(.82,.98,tone));
        float rift = split(along*vec2(.2,.055)); rock = mix(vec3(.3,.66,.82), rock, smoothstep(.0,.03,rift)*.5+.5);
        rock *= .8+.2*smoothstep(0.,.18,in_)*smoothstep(1.,.88,in_);
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);
        // Bare ice shows through the snow in swept patches, with cracks frozen inside.
        float swept = (1.-steep)*smoothstep(.52,.72,soft(vAt.xz*.05+2.)*.7+soft(vAt.xz*.21)*.3);
        vec2 bent = vAt.xz+vec2(soft(vAt.xz*.7),soft(vAt.xz*.7+5.))*.8; float wide_ = split(bent*.11), fine_ = split(bent*.42+9.);
        float crack = smoothstep(.022,.0,wide_)+.4*smoothstep(.12,.0,wide_)*soft(vAt.xz*1.7)+.5*smoothstep(.03,.0,fine_)*smoothstep(.35,.7,soft(vAt.xz*.3));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.17,.47,.66), vec3(.74,.94,1.), clamp(crack,0.,1.)*far), swept*.72);
        float drift = sin(vAt.x*1.1-vAt.z*2.2+soft(vAt.xz*.13)*8.);
        diffuseColor.rgb *= 1.+(1.-steep)*(1.-swept)*far*(.045*drift+.07*(soft(vAt.xz*1.9)-.5));
        diffuseColor.rgb += smoothstep(26.,6.,length(vViewPosition))*(1.-steep)*step(.9978,dice(floor(vAt.xz*34.)))*.5;`) + '}');
  };
  material.customProgramCacheKey = () => `planet-skin-${kind}-v1`;
  return material;
}

/** Molten rock running along +v (metres): dark plates that part over the light. */
export function lavaMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    side: 2,
    vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float clock; varying vec2 at;
      float dice(vec2 p){ vec3 q = fract(p.xyx*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y); }
      // Distance to the border between two plates.
      float plates(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+vec2(dice(i+g),dice(i+g+31.7))*.85-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }
      void main(){ float side = abs(at.x-.5)*2.;
        vec2 p = vec2((at.x-.5)*13., at.y-clock*.45*(1.1-side*.6)); p += vec2(soft(p*.35),soft(p*.35+7.))*1.6;
        float gap = plates(p*.42), crust = smoothstep(.03,.16,gap)*(.93+.07*smoothstep(.35,.95,side)), glow = soft(p*.5+clock*.15);
        vec3 hot = mix(vec3(1.,.24,.02), vec3(1.,.72,.2), smoothstep(.45,.9,glow)*(1.-side*.7)), dark = mix(vec3(.018,.005,.009), vec3(.065,.013,.012), soft(p*2.2));
        gl_FragColor = vec4(mix(hot, dark, crust)+vec3(.42,.07,.005)*exp(-gap*7.), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** `phase(i, time)`: seconds since well `i` last blew (negative while it builds up). */
export interface Wells { readonly points: Points<BufferGeometry, ShaderMaterial>; draw(time: number): void }

const dot = 'float d = length(gl_PointCoord-.5); ';

/** Water thrown out of every geyser at once: a white column, drops that fall back, mist that hangs. */
export function geyserWater(at: readonly { x: number; y: number; z: number }[], cycle: number, blowAt: number, stagger: number): Wells {
  const each = 130, base: number[] = [], seed: number[] = [], offset: number[] = [];
  at.forEach((p, w) => {
    for (let i = 0; i < each; i++) {
      base.push(p.x, p.y + 0.15, p.z);
      seed.push((i * 0.618) % 1, (i * 0.3247 + 0.13) % 1, (i * 0.7548 + 0.41) % 1, i % 5 === 0 ? 2 : i % 5 < 3 ? 0 : 1);
      offset.push(w * stagger);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(base, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seed, 4));
  geometry.setAttribute('late', new Float32BufferAttribute(offset, 1));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, cycle: { value: cycle }, blow: { value: blowAt } },
    // seed.w: 0 = column, 1 = drops, 2 = mist
    vertexShader: `attribute vec4 seed; attribute float late; uniform float clock, cycle, blow; varying float a; varying float kind;
      void main(){ float t = mod(clock+late,cycle), out_ = mod(t-blow-seed.x*.7+cycle,cycle), way = seed.y*6.2832; kind = seed.w; vec3 p = position; float size;
        if (kind < .5) { float u = out_/.62, w = .14+.5*u*seed.z; p += vec3(sin(way)*w, 15.*u*(1.-.42*u), cos(way)*w); a = step(u,1.)*(1.-u*.6); size = 240.+420.*u; }
        else if (kind < 1.5) { float v = 8.+7.*seed.z, w = 1.2+1.9*seed.x; p += vec3(sin(way)*w*out_, max(-.1,v*out_-5.6*out_*out_), cos(way)*w*out_); a = step(out_,v/5.6); size = 95.; }
        else { float u = out_/2.9; p += vec3(sin(way)*(.5+2.6*u), 3.+7.*seed.z*sqrt(u)+u*2., cos(way)*(.5+2.6*u)); a = step(u,1.)*smoothstep(0.,.12,u)*(1.-u)*.3; size = 900.+1700.*u; }
        // Building up: it spits low, faster and faster.
        float warn = smoothstep(blow-1.6,blow,t)*step(t,blow);
        if (kind > .5 && kind < 1.5 && warn > 0.) { float u = fract(clock*2.6+seed.x*7.); p = position+vec3(sin(way)*(.3+.5*u), 2.4*warn*seed.z*u*(1.-u)*4., cos(way)*(.3+.5*u)); a = warn*.9; size = 75.; }
        vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = min(size/-q.z, 260.); }`,
    fragmentShader: `varying float a; varying float kind; void main(){ ${dot} float k = kind > 1.5 ? smoothstep(.5,.0,d)*.8 : smoothstep(.5,.3,d); if (a*k < .01) discard;
      gl_FragColor = vec4(mix(vec3(.55,.83,.95), vec3(1.), kind > 1.5 ? .75 : smoothstep(.45,.1,d+gl_PointCoord.y*.25)), a*k);
      #include <colorspace_fragment>
    }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, draw: (time) => { material.uniforms.clock!.value = time; } };
}

/** Smoke and sparks out of the ember vents, all in one draw. */
export function emberSmoke(at: readonly { x: number; y: number; z: number }[]): Wells {
  const each = 34, base: number[] = [], seed: number[] = [];
  at.forEach((p, w) => {
    for (let i = 0; i < each; i++) {
      base.push(p.x, p.y, p.z);
      seed.push((i * 0.618 + w * 0.37) % 1, (i * 0.3247 + w * 0.71) % 1, (i * 0.7548 + 0.41) % 1, i % 3 === 0 ? 1 : 0);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(base, 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(seed, 4));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `attribute vec4 seed; uniform float clock; varying float a; varying float hot; varying float age;
      void main(){ hot = seed.w; float u = fract(clock*(hot > .5 ? .42 : .11)+seed.x), way = seed.y*6.2832; age = u; vec3 p = position; float size;
        if (hot > .5) { float w = .15+1.3*u*seed.z; p += vec3(sin(way+u*3.)*w, 5.5*u*(.5+seed.z), cos(way+u*3.)*w); a = 1.-u; size = 60.; }
        else { float w = .1+1.5*u; p += vec3(sin(way+u*1.4)*w*.8+3.4*u*u, 11.*u*(.7+.3*seed.z), cos(way+u*1.4)*w*.8+1.6*u*u); a = smoothstep(0.,.1,u)*(1.-u)*.5; size = 420.+2300.*u; }
        vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = min(size/-q.z, 240.); }`,
    fragmentShader: `varying float a; varying float hot; varying float age; void main(){ ${dot} float k = hot > .5 ? smoothstep(.5,.2,d) : smoothstep(.5,.0,d); if (a*k < .01) discard;
      vec3 smoke = mix(vec3(.8,.26,.1), vec3(.27,.105,.09), smoothstep(0.,.25,age));
      gl_FragColor = vec4(hot > .5 ? vec3(1.,.55,.16) : smoke, a*k);
      #include <colorspace_fragment>
    }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, draw: (time) => { material.uniforms.clock!.value = time; } };
}

/** Mountains past the edge of the walkable ground, a little faded into the sky. */
export function horizon(parent: Object3D, ids: readonly MapModelId[], fade: number, wide: readonly [number, number], high: readonly [number, number]): void {
  const faded = mapMaterial().clone();
  faded.color = new Color(fade);
  const count = 39, lists: Spot[][] = ids.map(() => []);
  for (let i = 0; i < count; i++) {
    const k = Math.abs(Math.sin(i * 12.9)), q = Math.abs(Math.sin(i * 7.7 + 2)), a = (i / count) * Math.PI * 2 + 0.07 * Math.sin(i * 5), r = 318 + 46 * q;
    lists[i % ids.length]!.push({ x: Math.sin(a) * r, y: 3, z: Math.cos(a) * r, yaw: a + Math.PI + 0.6 * Math.sin(i * 3.1), s: wide[0] + (wide[1] - wide[0]) * k, sy: high[0] + (high[1] - high[0]) * q * (0.45 + 0.55 * k) });
  }
  ids.forEach((id, i) => {
    const m = scatter(parent, id, lists[i]!, faded);
    if (m) m.frustumCulled = false;
  });
}
