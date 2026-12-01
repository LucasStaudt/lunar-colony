import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chordAt, melodyScales, moodFor, musicConfig, noteHz, phrase, phraseDelay, progressions } from '../src/audio/composition.ts';

test('note frequencies follow A4 = 440', () => {
  assert.equal(noteHz(69), 440);
  assert.ok(Math.abs(noteHz(57) - 220) < 1e-9);
});

test('the mood follows the daylight', () => {
  assert.equal(moodFor(1), 'day');
  assert.equal(moodFor(0), 'night');
});

test('chords wrap around and always have four voices', () => {
  assert.deepEqual(chordAt('day', progressions.day.length), chordAt('day', 0));
  assert.deepEqual(chordAt('night', -1), chordAt('night', progressions.night.length - 1));
  for (const mood of ['day', 'night'] as const) for (const c of progressions[mood]) assert.equal(c.length, 4);
});

test('phrases are short, stay in the scale and move by small steps', () => {
  let seed = 7;
  const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const mood of ['day', 'night'] as const) {
    const scale = melodyScales[mood];
    for (let i = 0; i < 200; i++) {
      const notes = phrase(mood, random);
      assert.ok(notes.length >= 1 && notes.length <= musicConfig.maxPhrase);
      for (const n of notes) assert.ok(scale.includes(n), `${n} in ${mood} scale`);
      for (let k = 1; k < notes.length; k++) assert.ok(Math.abs(scale.indexOf(notes[k]!) - scale.indexOf(notes[k - 1]!)) <= 2);
      const d = phraseDelay(mood, random);
      const [min, max] = musicConfig.phraseGap[mood];
      assert.ok(d >= min && d <= max);
    }
  }
});
