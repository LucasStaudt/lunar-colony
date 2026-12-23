/**
 * Player options (pause menu → Opções). Pure rules, tested in
 * tests/settings.test.ts; storage is a thin wrapper at the bottom.
 */

export type GraphicsQuality = 'high' | 'medium' | 'low';

export interface GameSettings {
  /** 0..1 */
  master: number;
  /** 0..1, effects under the master */
  sfx: number;
  footsteps: number;
  /** 0..1, character voices */
  voice: number;
  /** 0..1, music under the master */
  music: number;
  /** Mouse look multiplier, 0.25..2 (1 = the tuned default). */
  sensitivity: number;
  /** Mouse up looks down (flight-sim style). */
  invertY: boolean;
  /** Controller rumble. */
  rumble: boolean;
  graphics: GraphicsQuality;
  /** US-01: the FPS panel (also F3). */
  showFps: boolean;
  /** US-03: draw fewer pixels by itself when the frames get slow. */
  autoResolution: boolean;
}

export const defaultSettings: Readonly<GameSettings> = {
  master: 0.7,
  sfx: 1,
  footsteps: .3,
  voice: 1,
  music: 0.8,
  sensitivity: 1,
  invertY: false,
  rumble: true,
  graphics: 'high',
  showFps: false,
  autoResolution: true,
};

export const sensitivityRange = { min: 0.25, max: 2 } as const;

export interface GraphicsPreset {
  /** Cap on devicePixelRatio (lower = fewer pixels to shade). */
  maxPixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
}

/** What each quality level turns down. "Alta" is how the game always looked. */
export function graphicsPreset(q: GraphicsQuality): GraphicsPreset {
  switch (q) {
    case 'low':
      return { maxPixelRatio: 0.75, shadows: false, shadowMapSize: 1024 };
    case 'medium':
      return { maxPixelRatio: 1, shadows: true, shadowMapSize: 1024 };
    default:
      return { maxPixelRatio: 2, shadows: true, shadowMapSize: 2048 };
  }
}

const clamp01 = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback);

/**
 * Loading: anything missing or malformed falls back to the default. The old
 * audio-only setting (`{ volume }`, before the options menu) becomes the
 * master volume.
 */
export function restoreSettings(raw: unknown, legacyAudio?: unknown): GameSettings {
  const s: GameSettings = { ...defaultSettings };
  const legacy = typeof legacyAudio === 'object' && legacyAudio !== null ? (legacyAudio as { volume?: unknown }) : null;
  if (legacy) s.master = clamp01(legacy.volume, s.master);
  if (typeof raw !== 'object' || raw === null) return s;
  const r = raw as Partial<Record<keyof GameSettings, unknown>>;
  s.master = clamp01(r.master, s.master);
  s.sfx = clamp01(r.sfx, s.sfx);
  s.footsteps = clamp01(r.footsteps, s.footsteps);
  s.voice = clamp01(r.voice, s.voice);
  s.music = clamp01(r.music, s.music);
  if (typeof r.sensitivity === 'number' && Number.isFinite(r.sensitivity)) {
    s.sensitivity = Math.max(sensitivityRange.min, Math.min(sensitivityRange.max, r.sensitivity));
  }
  if (typeof r.invertY === 'boolean') s.invertY = r.invertY;
  if (typeof r.rumble === 'boolean') s.rumble = r.rumble;
  if (r.graphics === 'high' || r.graphics === 'medium' || r.graphics === 'low') s.graphics = r.graphics;
  if (typeof r.showFps === 'boolean') s.showFps = r.showFps;
  if (typeof r.autoResolution === 'boolean') s.autoResolution = r.autoResolution;
  return s;
}

/** Slider position (0..100) ↔ sensitivity, so the default sits in the middle. */
export function sensitivityToSlider(v: number): number {
  // Piecewise linear: 0.25 → 0, 1 → 50, 2 → 100.
  if (v <= 1) return Math.round(((v - sensitivityRange.min) / (1 - sensitivityRange.min)) * 50);
  return Math.round(50 + ((v - 1) / (sensitivityRange.max - 1)) * 50);
}

export function sliderToSensitivity(p: number): number {
  const k = Math.max(0, Math.min(100, p));
  const v = k <= 50 ? sensitivityRange.min + (k / 50) * (1 - sensitivityRange.min) : 1 + ((k - 50) / 50) * (sensitivityRange.max - 1);
  return Math.round(v * 100) / 100;
}

// ---- storage (browser only)

export const SETTINGS_KEY = 'moonhold.settings';
const LEGACY_AUDIO_KEY = 'lunar-colony.audio';

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    const legacy = window.localStorage.getItem(LEGACY_AUDIO_KEY);
    return restoreSettings(raw ? JSON.parse(raw) : null, legacy && !raw ? JSON.parse(legacy) : undefined);
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Private mode or full storage: options still apply for this session.
  }
}
