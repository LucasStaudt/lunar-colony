/**
 * The ambient score's "sheet music", as pure data and pure functions (no Web
 * Audio here, so it is testable). Original material: a few slow chords and
 * pentatonic notes picked at random, so it never repeats the same way.
 *
 * Day: bright and open (D Lydian colours). Night: lower and darker (D minor).
 */

/** Note name → frequency (Hz), equal temperament, A4 = 440. */
export function noteHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export type Mood = 'day' | 'night';

/** Pad chords as MIDI notes (4 voices each). Each lasts `chordSeconds`. */
export const progressions: Record<Mood, readonly (readonly [number, number, number, number])[]> = {
  // Dmaj9 · Bm(add9) · Gmaj7(#11) · Asus2
  day: [
    [50, 57, 61, 64],
    [47, 54, 61, 62],
    [43, 50, 59, 61],
    [45, 52, 59, 64],
  ],
  // Dm(add9) · Bbmaj7 · Gm7 · Asus4
  night: [
    [38, 45, 52, 53],
    [34, 41, 50, 57],
    [43, 50, 53, 58],
    [33, 40, 50, 52],
  ],
};

/** Scales for the sparse "glass" notes on top (MIDI, two octaves). */
export const melodyScales: Record<Mood, readonly number[]> = {
  // D major pentatonic: D E F# A B
  day: [74, 76, 78, 81, 83, 86, 88, 90],
  // D minor pentatonic: D F G A C
  night: [62, 65, 67, 69, 72, 74, 77, 79],
};

export const musicConfig = {
  chordSeconds: 14,
  /** Seconds between melody phrases: [min, max]. */
  phraseGap: { day: [3, 8], night: [5, 11] } as Record<Mood, readonly [number, number]>,
  /** Notes in a phrase: 1..maxPhrase. */
  maxPhrase: 3,
  /** Seconds between the notes of one phrase. */
  noteStep: 0.55,
  /** daylight below this counts as night for the next chord / phrase. */
  nightBelow: 0.4,
} as const;

export function moodFor(daylight: number): Mood {
  return daylight < musicConfig.nightBelow ? 'night' : 'day';
}

/** The chord to play at step `index` (wraps around). */
export function chordAt(mood: Mood, index: number): readonly [number, number, number, number] {
  const list = progressions[mood];
  return list[((index % list.length) + list.length) % list.length]!;
}

/**
 * A short phrase: 1–3 notes that move by small steps in the scale (no big
 * leaps, so it stays calm). `random` returns 0..1.
 */
export function phrase(mood: Mood, random: () => number): number[] {
  const scale = melodyScales[mood];
  const count = 1 + Math.floor(random() * musicConfig.maxPhrase);
  let i = Math.floor(random() * scale.length);
  const notes: number[] = [];
  for (let n = 0; n < count; n++) {
    notes.push(scale[i]!);
    const step = random() < 0.5 ? -1 : 1;
    i = Math.min(scale.length - 1, Math.max(0, i + step * (1 + Math.floor(random() * 2))));
  }
  return notes;
}

/** Wait before the next phrase. */
export function phraseDelay(mood: Mood, random: () => number): number {
  const [min, max] = musicConfig.phraseGap[mood];
  return min + random() * (max - min);
}
