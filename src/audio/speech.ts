/**
 * Who is talking, and how they sound when there is no recording (rules only,
 * no Web Audio: tested in tests/speech.test.ts).
 *
 * Main lines have a recorded voice (audio/voices). Everything else, and the
 * whole game in English, gets a short murmur in that person's own pitch, so
 * nobody is ever silent and you can tell who called without reading.
 */
export type Speaker =
  | 'cado' | 'guga' | 'lucia' | 'anne' | 'daiana' | 'ricardo' | 'luci' | 'henrique' | 'gabriel'
  | 'houston' | 'lab' | 'guardian' | 'iri' | 'you' | 'luna2' | 'station';

/** How the voice reaches you. */
export type Medium = 'room' | 'helmet' | 'radio' | 'tape' | 'nari';

export interface Timbre {
  /** Speaking pitch (Hz). */
  readonly pitch: number;
  /** Size of the mouth: below 1 is a bigger body, above 1 a smaller one. */
  readonly formant: number;
  /** Syllables per second. */
  readonly pace: number;
}

export const timbres: Record<Speaker, Timbre> = {
  cado: { pitch: 128, formant: 1, pace: 8.2 },
  guga: { pitch: 108, formant: 0.94, pace: 6.6 },
  lucia: { pitch: 186, formant: 1.08, pace: 6.2 },
  anne: { pitch: 212, formant: 1.15, pace: 8 },
  daiana: { pitch: 196, formant: 1.1, pace: 7.2 },
  ricardo: { pitch: 122, formant: 1.03, pace: 6.8 },
  luci: { pitch: 236, formant: 1.2, pace: 8.6 },
  henrique: { pitch: 98, formant: 0.9, pace: 5.8 },
  gabriel: { pitch: 140, formant: 1.04, pace: 7.8 },
  houston: { pitch: 112, formant: 0.95, pace: 6 },
  lab: { pitch: 134, formant: 1, pace: 7.4 },
  guardian: { pitch: 164, formant: 0.88, pace: 4.2 },
  iri: { pitch: 288, formant: 1.3, pace: 7 },
  you: { pitch: 150, formant: 1.05, pace: 7.4 },
  luna2: { pitch: 118, formant: 1, pace: 8.4 },
  station: { pitch: 178, formant: 1.05, pace: 6.4 },
};

const names: readonly (readonly [RegExp, Speaker])[] = [
  [/\bcado\b/, 'cado'], [/\bguga\b/, 'guga'], [/\blucia\b/, 'lucia'], [/\banne\b/, 'anne'],
  [/\bdaiana\b/, 'daiana'], [/\bricardo\b/, 'ricardo'], [/\bluci\b/, 'luci'],
  [/\bhenrique\b/, 'henrique'], [/\bgabriel\b/, 'gabriel'], [/\bhouston\b/, 'houston'],
  [/\b(guardia|keeper|guardian)\b/, 'guardian'], [/\biri\b/, 'iri'], [/^(meu traje|my suit)/, 'you'],
];

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function match(text: string): Speaker | undefined {
  return names.find(([re]) => re.test(text))?.[1];
}

/** The speaker of a radio card: a name at the start of the line wins over the header. Undefined = not a person. */
export function speakerOf(header: string, body: string): Speaker | undefined {
  const lead = /^([^\s"“][^·—›:]{1,18}?)\s+[·—›]\s/.exec(body)?.[1];
  return (lead && match(plain(lead))) || match(plain(header));
}

export interface Syllable {
  /** Seconds from the start. */
  readonly at: number;
  readonly length: number;
  /** Times the speaker's pitch. */
  readonly bend: number;
  /** First two resonances of the mouth (Hz, before the speaker's size). */
  readonly f1: number;
  readonly f2: number;
  readonly loud: number;
}

const vowels: Record<string, readonly [number, number]> = {
  a: [760, 1250], e: [520, 1850], i: [330, 2250], o: [480, 900], u: [340, 760],
};

/** Longest murmur (s): it hints at the voice, it does not read the whole card. */
export const MURMUR_SECONDS = 2.4;

/**
 * Turns the real words into a murmur: one syllable per vowel of the text, a
 * breath at commas and full stops, rising at a question mark. The same line
 * always sounds the same.
 */
export function murmur(text: string, who: Speaker, limit = MURMUR_SECONDS): Syllable[] {
  const { pace } = timbres[who];
  const out: Syllable[] = [];
  let at = 0;
  let word = 0;
  const letters = plain(text.replace(/^[^·—›]{2,18}\s+[·—›]\s/, ''));
  for (let i = 0; i < letters.length && at < limit; i++) {
    const c = letters[i]!;
    const v = vowels[c];
    if (v && !vowels[letters[i - 1] ?? '']) {
      const wobble = ((letters.charCodeAt(i - 1) || 7) * 31 + i * 17) % 13 / 13;
      const length = (0.72 + 0.34 * wobble) / pace;
      out.push({ at, length, bend: 0.93 + 0.16 * wobble + (word === 0 ? 0.05 : 0), f1: v[0], f2: v[1], loud: word === 0 ? 1 : 0.72 + 0.2 * wobble });
      at += length * 1.04;
      word++;
    } else if (c === ' ') {
      word = 0;
      at += 0.018;
    } else if (c === ',' || c === ';') at += 0.12;
    else if ((c === '.' || c === '!' || c === '?') && letters[i + 1] !== c) {
      const last = out.length - 1;
      if (last >= 0) out[last] = { ...out[last]!, bend: out[last]!.bend * (c === '?' ? 1.28 : c === '!' ? 1.1 : 0.84) };
      at += 0.2;
    }
  }
  return out;
}
