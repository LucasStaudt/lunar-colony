import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { effort } from '../src/audio/Breath.ts';
import { coffee, houston, scenes } from '../src/audio/cinema.ts';
import { murmur, MURMUR_SECONDS, speakerOf, timbres } from '../src/audio/speech.ts';
import { source, type StringKey } from '../src/ui/strings.ts';

test('the speaker comes from the line first, then from the header', () => {
  assert.equal(speakerOf('Cado · Engenheiro · ARCA-7', 'Valeu!'), 'cado');
  assert.equal(speakerOf('Frequência lunar', 'Guga — Os tubos estão vibrando.'), 'guga');
  assert.equal(speakerOf('LUNA-1 · Pausa', 'Luci · Deixa os filtros comigo.'), 'luci');
  assert.equal(speakerOf('Lucia · médica · ARCA-7', 'Obrigada.'), 'lucia', 'Luci is not Lucia');
  assert.equal(speakerOf('Guardiã de Shepard', 'Devagar.'), 'guardian');
  assert.equal(speakerOf('Compartimento de carga', 'Riscado no metal'), undefined, 'objects do not talk');
});

test('a murmur follows the words, stays short and is always the same', () => {
  const text = 'Viu a luz? A bandeira laranja é do Guga.';
  const a = murmur(text, 'cado');
  assert.deepEqual(a, murmur(text, 'cado'));
  assert.ok(a.length > 8);
  const long = murmur('palavra '.repeat(80), 'henrique');
  assert.ok(long.at(-1)!.at <= MURMUR_SECONDS);
  for (let i = 1; i < a.length; i++) assert.ok(a[i]!.at > a[i - 1]!.at);
  assert.equal(murmur('...', 'cado').length, 0);
});

test('no two people share a voice', () => {
  const pitches = Object.values(timbres).map((v) => `${v.pitch}/${v.formant}`);
  assert.equal(new Set(pitches).size, pitches.length);
});

test('cutscene scores fit their scenes', () => {
  for (const [name, s] of Object.entries(scenes)) {
    for (const [at, , midi, length, level] of s.notes) {
      assert.ok(at >= 0 && at + length <= s.seconds + 1, `${name} ends in time (${at}+${length})`);
      assert.ok(midi > 20 && midi < 100 && level > 0 && level < 0.4, name);
    }
  }
});

test('"Deu tempo." is heard in silence, and the tree answers with Houston and Anne', () => {
  const notes = scenes.tree.notes;
  assert.ok(!notes.some(([at, , , length]) => at < 11.4 && at + length > 9.6), 'nothing plays under the line');
  assert.deepEqual(notes.filter((n) => n[1] === 'felt').slice(0, 3).map((n) => n[2]), [...houston]);
  const knock = notes.filter((n) => n[0] >= 11.5 && n[0] < 12.2).map((n) => +(n[0] - 11.5).toFixed(2));
  assert.deepEqual(knock, [...coffee]);
});

test('breathing rises with effort, faster when the air is critical, and settles again', () => {
  const calm = { running: false, air: 'ok', quiet: false } as const;
  let e = 0;
  for (let i = 0; i < 40; i++) e = effort(e, { ...calm, running: true }, 0.1);
  assert.ok(e > 0.4 && e < 0.5);
  for (let i = 0; i < 80; i++) e = effort(e, { ...calm, air: 'critical' }, 0.1);
  assert.equal(e, 1);
  for (let i = 0; i < 100; i++) e = effort(e, calm, 0.1);
  assert.equal(e, 0);
});

test('every recorded voice has its file and its line', (ctx) => {
  const dir = new URL('../src/audio/voices/', import.meta.url);
  const clips = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8')) as Record<string, { text: string; seconds: number }>;
  for (const [key, clip] of Object.entries(clips)) {
    assert.ok(existsSync(new URL(`${key}.mp3`, dir)), `${key}.mp3`);
    assert.ok(source(key as StringKey), `${key} exists in strings.ts`);
    // Not an error: the game murmurs instead until the line is recorded again.
    if (source(key as StringKey) !== clip.text) ctx.diagnostic(`"${key}" mudou de texto: rode tools/voices/make_voices.py`);
  }
});
