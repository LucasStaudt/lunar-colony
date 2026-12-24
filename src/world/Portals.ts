import { Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { mapGeometry, mapModel } from './models/mapModel.ts';
import type { MapModelId } from './models/mapModels.ts';
import { type Beyond, portalGlow, portalMotes, portalVeil } from './PortalVeil.ts';

/**
 * The arches the seed ships left behind (tools/blender/build.py, "portais"):
 * worn Nári stone, held up again by the roots of the tree in Collins. The two
 * great ones lead to other worlds and carry something of the world they lead
 * to. The small ones each have a shape that says what waits inside.
 */
export interface Portal {
  readonly root: Group;
  /** Stone and what grows on it, to be raised out of the ground. */
  readonly frame: Group;
  /** Everything that glows, one colour. */
  readonly light: MeshBasicMaterial;
  readonly glow: number;
  /** `open` 0–1: how far the way through has opened. `air`: shut, but still breathing out. */
  draw(time: number, open: number, air?: boolean): void;
}

const lightModel = (id: MapModelId, light: MeshBasicMaterial): Mesh => new Mesh(mapGeometry(id), light);

/** Middle of the way through, above the ground, and its half width. */
export const greatGate = { y: 2.15, radius: 2.32 } as const;

export function buildGreatGate(to: 'vesper' | 'nivea' | 'moon', dress: 'vesper' | 'nivea' = to === 'nivea' ? 'nivea' : 'vesper'): Portal {
  const root = new Group(), frame = new Group(), glow = portalGlow(to), light = new MeshBasicMaterial({ color: glow, vertexColors: true });
  frame.add(mapModel('gate-ring'), lightModel('gate-ring-light', light), mapModel(`gate-${dress}`), lightModel(`gate-${dress}-light`, new MeshBasicMaterial({ color: portalGlow(dress), vertexColors: true })));
  const veil = portalVeil(to, greatGate.radius, -greatGate.y), motes = portalMotes(to, greatGate.radius);
  veil.position.y = motes.position.y = greatGate.y;
  root.add(frame, veil, motes);
  return { root, frame, light, glow, draw: drawer(veil, motes, light, glow) };
}

export type SmallGate = 'inertia' | 'tides' | 'axis' | 'wing' | 'spine';

export function buildSmallGate(kind: SmallGate): Portal {
  const root = new Group(), frame = new Group(), glow = portalGlow(kind as Beyond), light = new MeshBasicMaterial({ color: glow, vertexColors: true });
  const rim = kind === 'wing' || kind === 'spine', id = rim ? `rim-${kind}` as const : `vault-${kind}` as const;
  frame.add(mapModel(id), lightModel(`${id}-light`, light));
  const y = kind === 'wing' || kind === 'spine' ? 1.95 : kind === 'tides' ? 2.05 : 2.2, radius = kind === 'inertia' ? 1.13 : kind === 'axis' ? 1.02 : kind === 'tides' ? 1.62 : 1.56;
  const veil = portalVeil(kind, radius, -y), motes = portalMotes(kind, radius, 26);
  veil.position.y = motes.position.y = y;
  const paint = drawer(veil, motes, light, glow), moving: Object3D[] = [];
  const add = (model: MapModelId): Mesh => {
    const m = mapModel(model);
    m.position.y = y;
    frame.add(m);
    moving.push(m);
    return m;
  };
  let turn: (time: number) => void = () => undefined;
  if (kind === 'inertia') {
    const outer = add('vault-inertia-outer'), inner = add('vault-inertia-inner');
    // A gyroscope: each ring turns on its own bearing and never stops.
    outer.rotation.order = inner.rotation.order = 'ZXY';
    turn = (time) => {
      outer.rotation.x = 0.55 * Math.sin(time * 0.7);
      outer.rotation.z = Math.PI / 2;
      inner.rotation.y = 0.9 * Math.sin(time * 1.1);
    };
  } else if (kind === 'axis') {
    const inner = add('vault-axis-inner');
    // A quarter turn, a pause, another quarter turn.
    turn = (time) => {
      const beat = time / 2.6, u = Math.min(1, (beat % 1) * 3.2);
      inner.rotation.z = (Math.floor(beat) + u * u * (3 - 2 * u)) * Math.PI / 2 + Math.PI / 4;
    };
  } else if (kind === 'tides') {
    const big = add('vault-moon'), small = add('vault-moon');
    small.scale.setScalar(0.5);
    // Two moons, always opposite: the ones that make the tide.
    turn = (time) => {
      const a = time * 0.45;
      big.position.set(Math.sin(a) * 1.45, y + Math.cos(a) * 1.25, 0.95 * Math.cos(a * 1.0 + 0.8));
      small.position.set(-Math.sin(a) * 1.6, y - Math.cos(a) * 1.35, -0.95 * Math.cos(a + 0.8));
      big.rotation.y = small.rotation.y = time * 0.3;
    };
  }
  turn(0);
  root.add(frame, veil, motes);
  return {
    root, frame, light, glow,
    draw(time, open, air) {
      paint(time, open, air);
      // Solved: the way shuts and the works come to rest.
      if (open > 0.5) turn(time);
    },
  };
}

function drawer(veil: ReturnType<typeof portalVeil>, motes: ReturnType<typeof portalMotes>, light: MeshBasicMaterial, glow: number): Portal['draw'] {
  return (time, open, air = false) => {
    veil.visible = open > 0.01;
    motes.visible = veil.visible || air;
    veil.material.uniforms.clock!.value = motes.material.uniforms.clock!.value = time;
    veil.material.uniforms.open!.value = open;
    motes.material.uniforms.open!.value = air ? 1 : open;
    light.color.setHex(glow).multiplyScalar(motes.visible ? 0.86 + 0.14 * Math.sin(time * 1.7) : 0.3);
  };
}
