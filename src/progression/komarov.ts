import type { GameState } from '../core/GameState.ts';

export const supports = ['komarov-west', 'komarov-east'] as const;
export type Support = typeof supports[number];
export type Strike = Support | 'core';

export function exposed(state: GameState): readonly Strike[] {
  const locked = supports.filter(flag => !state.hasFlag(flag));
  return locked.length ? locked : ['core'];
}

export function passDetail(state: GameState) {
  const targets = exposed(state);
  if (targets[0] === 'core') return 'passCore' as const;
  return targets.length === 1 ? 'passRemaining' as const : 'objOpenPassDetail' as const;
}

type Point = { x: number; z: number };
type Rock = { mesh: { position: Point }; radius: number };

// Aim follows the horizontal camera axis. Allow a generous edge on small screens.
// One pulse can dislodge only one rock, even if the pressure cone overlaps both.
export function aimedRock(targets: readonly Strike[], rock: (id: Strike) => Rock,
                          origin: Point, ax: number, az: number, reach: number) {
  let best: Strike | undefined;
  let error = Infinity;
  for (const id of targets) {
    const { mesh, radius } = rock(id);
    const dx = mesh.position.x - origin.x;
    const dz = mesh.position.z - origin.z;
    const ahead = dx * ax + dz * az;
    const miss = Math.abs(dx * az - dz * ax);
    if (ahead <= 0 || Math.hypot(dx, dz) > reach + radius) continue;
    if (miss <= radius + .6 + ahead * .12 && miss < error) {
      best = id;
      error = miss;
    }
  }
  return best;
}
