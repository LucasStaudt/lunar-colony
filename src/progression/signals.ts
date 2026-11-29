/**
 * Signal scanner (GAME_DESIGN §2 "Antecipação"): a pulse that returns an echo
 * with direction and distance for things not yet found — never *what* they are.
 * Pure functions; Game supplies the sources and the "found" test.
 */

export interface SignalSource {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Flag that marks the source as found (no more echoes after that). */
  readonly foundFlag: string;
}

export interface Echo {
  readonly id: string;
  /** Rounded to 5 m: precise enough to go, vague enough to wonder. */
  readonly distance: number;
  /** World bearing from the scan point (atan2(dx, dz)). */
  readonly bearing: number;
  /** Seconds until the echo "returns" (farther = later). */
  readonly delay: number;
}

export const scannerConfig = {
  range: 120,
  cooldown: 2.5,
  echoBaseDelay: 0.35,
  /** Metres the pulse travels per second (only for the echo delay). */
  echoSpeed: 80,
  /** How long an echo stays on the compass. */
  echoLifetime: 10,
} as const;

export function scan(sources: readonly SignalSource[], isFound: (flag: string) => boolean, x: number, z: number, range: number = scannerConfig.range): Echo[] {
  const echoes: Echo[] = [];
  for (const s of sources) {
    if (isFound(s.foundFlag)) continue;
    const dx = s.x - x;
    const dz = s.z - z;
    const d = Math.hypot(dx, dz);
    if (d > range) continue;
    echoes.push({
      id: s.id,
      distance: Math.max(5, Math.round(d / 5) * 5),
      bearing: Math.atan2(dx, dz),
      delay: scannerConfig.echoBaseDelay + d / scannerConfig.echoSpeed,
    });
  }
  return echoes.sort((a, b) => a.delay - b.delay);
}

/**
 * Where a heard echo is pencilled on the field map: near the source but not
 * on it (deterministic per id, so re-scans don't make it jump around).
 */
export function mapHint(source: SignalSource, scanX: number, scanZ: number): { x: number; z: number; radius: number } {
  let h = 2166136261;
  for (let i = 0; i < source.id.length; i++) h = Math.imul(h ^ source.id.charCodeAt(i), 16777619);
  const angle = ((h >>> 0) % 6283) / 1000;
  const d = Math.hypot(source.x - scanX, source.z - scanZ);
  const offset = Math.min(8, 2 + d * 0.06);
  return { x: source.x + Math.cos(angle) * offset, z: source.z + Math.sin(angle) * offset, radius: offset + 3 };
}

/** Bearing relative to where the camera looks: 0 = ahead, + = to the right. */
export function relativeBearing(bearing: number, forwardX: number, forwardZ: number): number {
  const dx = Math.sin(bearing);
  const dz = Math.cos(bearing);
  const rightX = -forwardZ;
  const rightZ = forwardX;
  return Math.atan2(dx * rightX + dz * rightZ, dx * forwardX + dz * forwardZ);
}
