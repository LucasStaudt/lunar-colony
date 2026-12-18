import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceClock, canSleep, cycleLength, dayCycleConfig as c, newClock, restoreClock, sampleDay, restUntilChange, sleepToDawn } from '../src/world/dayCycle.ts';

test('a full cycle is 18 minutes: 11 of light, 7 of night', () => {
  assert.equal(cycleLength(), 18 * 60);
  assert.equal(sampleDay(c.day / 2).phase, 'day');
  assert.equal(sampleDay(c.day / 2).daylight, 1);
  assert.equal(sampleDay(c.day + 10).phase, 'night');
  assert.equal(sampleDay(c.day + 10).daylight, 0);
  assert.equal(sampleDay(5).phase, 'dawn');
  assert.equal(sampleDay(c.day - 5).phase, 'dusk');
  const dusk = sampleDay(c.day - c.twilight / 2).daylight;
  assert.ok(dusk > 0 && dusk < 1);
});

test('a new game starts in the morning, exactly 7 minutes before night', () => {
  const s = sampleDay(newClock().time);
  assert.equal(s.phase, 'day');
  assert.ok(s.untilNight === 7 * 60);
});

test('the clock warns once, then nightfall, then dawn, in order', () => {
  const clock = newClock();
  clock.time = c.day - c.warningLead - 1;
  assert.deepEqual(advanceClock(clock, 2), ['warning']);
  assert.deepEqual(advanceClock(clock, 5), []);
  assert.deepEqual(advanceClock(clock, c.warningLead), ['nightfall']);
  assert.equal(clock.nights, 1);
  assert.deepEqual(advanceClock(clock, c.night), ['dawn']);
  assert.ok(clock.time < 10);
});

test('one huge step still reports every crossing once', () => {
  const clock = newClock();
  const events = advanceClock(clock, cycleLength() * 2);
  assert.deepEqual(events, ['warning', 'nightfall', 'dawn', 'warning', 'nightfall', 'dawn']);
  assert.equal(clock.nights, 2);
});

test('sleep is available all day and the dawn helper counts the night once', () => {
  const clock = newClock();
  assert.equal(canSleep(clock), true);
  clock.time = c.day - 30;
  assert.equal(canSleep(clock), true);
  assert.equal(sleepToDawn(clock), 30 + c.night, 'returns the seconds skipped (for the greenhouse)');
  assert.equal(clock.time, 0);
  assert.equal(clock.nights, 1);
  // Sleeping in the middle of a night that already began does not count it twice.
  clock.time = c.day + 60;
  clock.nights = 2;
  assert.equal(sleepToDawn(clock), c.night - 60);
  assert.equal(clock.nights, 2);
});

test('restoring a clock tolerates junk', () => {
  assert.deepEqual(restoreClock(null), newClock());
  assert.equal(restoreClock({ time: 'x', nights: 3 }).nights, 3);
  assert.equal(restoreClock({ time: -10, nights: -2 }).nights, 0);
  const r = restoreClock({ time: cycleLength() + 100, nights: 1.7 });
  assert.equal(r.time, 100);
  assert.equal(r.nights, 1);
});

test('the clock rides along in the save', async () => {
  const { GameState } = await import('../src/core/GameState.ts');
  const { createSave, parseSave } = await import('../src/persistence/SaveSchema.ts');
  const world = { player: { x: 0, y: 0, z: 0, facing: 0 }, pulsador: { charges: 2, maxCharges: 2 }, survivor: null, props: [] };
  const parsed = parseSave(JSON.stringify(createSave(new GameState(), world, new Date(), { clock: { time: c.day + 30, nights: 4 } })));
  assert.ok(parsed.ok);
  const clock = restoreClock(parsed.data.clock);
  assert.equal(clock.nights, 4);
  assert.equal(sampleDay(clock.time).phase, 'night');
});

test('the bed alternates nightfall and dawn without skipping a day or losing farm time',()=>{
  for(const start of [0,30,c.day/2,c.day-.1]){
    const clock=restoreClock({time:start,nights:3});
    assert.ok(canSleep(clock));
    assert.ok(Math.abs(restUntilChange(clock)-(c.day-start))<1e-9);
    assert.equal(sampleDay(clock.time).phase,'night');
    assert.equal(clock.nights,4);
    assert.equal(restUntilChange(clock),c.night);
    assert.equal(clock.time,0);
    assert.equal(clock.nights,4);
  }
});
