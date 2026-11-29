import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildReport } from '../src/progression/expeditionReport.ts';
import { type JournalEntry, unlockedEntries, unseenCount } from '../src/progression/journal.ts';
import { mapHint, relativeBearing, type SignalSource, scan } from '../src/progression/signals.ts';

const sources: SignalSource[] = [
  { id: 'far', x: 0, z: 100, foundFlag: 'f-far' },
  { id: 'near', x: 20, z: 0, foundFlag: 'f-near' },
  { id: 'found', x: 5, z: 5, foundFlag: 'f-found' },
  { id: 'out', x: 0, z: -300, foundFlag: 'f-out' },
];

test('scan returns only unfound sources in range, nearest echo first', () => {
  const echoes = scan(sources, (f) => f === 'f-found', 0, 0);
  assert.deepEqual(echoes.map((e) => e.id), ['near', 'far']);
  assert.equal(echoes[0]!.distance, 20);
  assert.ok(echoes[0]!.delay < echoes[1]!.delay, 'farther echoes come back later');
  assert.ok(Math.abs(echoes[0]!.bearing - Math.PI / 2) < 1e-9, '+X is bearing π/2');
});

test('distances are rounded to 5 m and never 0', () => {
  const [echo] = scan([{ id: 'a', x: 0, z: 1, foundFlag: 'x' }], () => false, 0, 0);
  assert.equal(echo!.distance, 5);
  const [echo2] = scan([{ id: 'a', x: 0, z: 43, foundFlag: 'x' }], () => false, 0, 0);
  assert.equal(echo2!.distance, 45);
});

test('relative bearing: ahead = 0, right is positive', () => {
  // Camera looks towards -Z, so +X is on the right.
  assert.ok(Math.abs(relativeBearing(Math.atan2(0, -1), 0, -1)) < 1e-9);
  assert.ok(relativeBearing(Math.atan2(1, 0), 0, -1) > 1.5);
  assert.ok(relativeBearing(Math.atan2(-1, 0), 0, -1) < -1.5);
});

test('map hints are near the source, stable, and never exactly on it', () => {
  const s = sources[1]!;
  const a = mapHint(s, 0, 0);
  const b = mapHint(s, 0, 0);
  assert.deepEqual(a, b);
  const off = Math.hypot(a.x - s.x, a.z - s.z);
  assert.ok(off > 1 && off <= 8, `offset ${off}`);
  assert.ok(a.radius > off, 'the drawn circle still contains the source');
});

const entries: JournalEntry[] = [
  { id: 'log-a', tab: 'logs', flag: 'fa', titleKey: 'logHeader', bodyKey: 'logBody' },
  { id: 'find-b', tab: 'finds', flag: 'fb', titleKey: 'pulsadorName', bodyKey: 'pulsadorDescription' },
  { id: 'log-c', tab: 'logs', flag: 'fc', titleKey: 'bayHeader', bodyKey: 'bayBody' },
];

test('journal pages unlock by flag, per tab, and count unseen ones', () => {
  const has = (f: string): boolean => f === 'fa' || f === 'fb';
  assert.deepEqual(unlockedEntries(entries, has).map((e) => e.id), ['log-a', 'find-b']);
  assert.deepEqual(unlockedEntries(entries, has, 'logs').map((e) => e.id), ['log-a']);
  assert.equal(unseenCount(entries, has, new Set(['log-a'])), 1);
});

test('expedition report lists gains, discoveries and unlocks — or nothing', () => {
  const before = { items: { scrap: 2, regolith: 0 }, flags: new Set(['a']) };
  const same = buildReport(before, before, [], []);
  assert.equal(same, null, 'no report for an empty trip');

  const after = { items: { scrap: 6, regolith: 3 }, flags: new Set(['a', 'wreck', 'pulsador']) };
  const report = buildReport(
    before,
    after,
    [{ flag: 'wreck', label: 'ARCA-7' }, { flag: 'a', label: 'old' }],
    [{ flag: 'pulsador', label: 'pulso-salto' }],
  );
  assert.deepEqual(report?.broughtBack, [{ itemId: 'scrap', amount: 4 }, { itemId: 'regolith', amount: 3 }]);
  assert.deepEqual(report?.discovered, ['ARCA-7'], 'only things new on this trip');
  assert.deepEqual(report?.unlocked, ['pulso-salto']);
});

test('spending at base is not "brought back"', () => {
  const report = buildReport({ items: { scrap: 6 }, flags: new Set() }, { items: { scrap: 0 }, flags: new Set() }, [], []);
  assert.equal(report, null);
});

test('world data: find rewards are real items and every find has a journal page', async () => {
  const { worldData } = await import('../src/world/worldData.ts');
  const { itemDefinitions } = await import('../src/inventory/itemDefinitions.ts');
  const { journalEntries } = await import('../src/progression/journalEntries.ts');
  for (const f of worldData.finds) {
    if ('reward' in f && f.reward) assert.ok(f.reward.itemId in itemDefinitions, `${f.id} reward ${f.reward.itemId}`);
    assert.ok(journalEntries.some((e) => e.flag === f.flag && e.tab === 'finds'), `${f.id} has a finds page`);
  }
});
