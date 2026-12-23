import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GamepadInput, type PadHost, type PadMode, type PadSnapshot, stick } from '../src/input/GamepadInput.ts';
import { padStyleOf, padText } from '../src/ui/padLabels.ts';
import { setPadStyle, t } from '../src/ui/strings.ts';

function rig(start: PadMode = 'play') {
  const log: string[] = [];
  let mode = start, moved = [0, 0], looked = [0, 0];
  const host: PadHost = {
    mode: () => mode,
    key: (code, down) => log.push(`${down ? '+' : '-'}${code}`),
    fire: () => log.push('fire'),
    move: (f, s) => (moved = [f, s]),
    look: (x, y) => (looked = [looked[0]! + x, looked[1]! + y]),
    menu: (c) => log.push(`menu:${c}`),
    page: (s) => log.push(`page:${s}`),
    pause: () => log.push('pause'),
    woke: () => undefined,
  };
  const pad = new GamepadInput(host);
  return {
    log, pad,
    moved: () => moved, looked: () => looked,
    set: (m: PadMode) => (mode = m),
    step(buttons: number[] = [], axes: number[] = [0, 0, 0, 0], dt = 1 / 60): void {
      const snap: PadSnapshot = { id: 'Xbox', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })) };
      pad.update(snap, dt);
    },
  };
}

test('a held button is one press and one release', () => {
  const r = rig();
  r.step([0]); r.step([0]); r.step([0]); r.step([]);
  assert.deepEqual(r.log, ['+Space', '-Space']);
});

test('the button that resumes the game does not also jump', () => {
  const r = rig('menu');
  r.step([0]);
  r.set('play');
  r.step([0]); r.step([]);
  assert.deepEqual(r.log, ['menu:confirm']);
});

test('a key held when the game pauses is let go', () => {
  const r = rig();
  r.step([6]);
  r.set('menu');
  r.step([]);
  assert.deepEqual(r.log, ['+KeyF', '-KeyF']);
});

test('unplugging lets go of everything', () => {
  const r = rig();
  r.step([4], [0, -1, 0, 0]);
  r.pad.update(undefined, 1 / 60);
  assert.ok(r.log.includes('-ShiftLeft'));
  assert.deepEqual(r.moved(), [0, 0]);
});

test('sticks: a dead zone in the middle, analog walking, full speed at the edge', () => {
  assert.equal(stick(0.1, 0.1).length, 0);
  assert.equal(stick(1, 0).length, 1);
  const r = rig();
  r.step([], [0, -0.55, 0, 0]);
  assert.ok(r.moved()[0]! > 0.3 && r.moved()[0]! < 0.7);
  r.step([], [0, 0, 1, 0]);
  assert.ok(r.looked()[0]! > 10 && r.looked()[1] === 0);
});

test('a stick click runs until the stick is let go', () => {
  const r = rig();
  r.step([10], [0, -1, 0, 0]); r.step([], [0, -1, 0, 0]);
  assert.deepEqual(r.log, ['+ShiftLeft']);
  r.step([], [0, 0, 0, 0]);
  assert.deepEqual(r.log, ['+ShiftLeft', '-ShiftLeft']);
});

test('the journal turns pages and walks the routes; the player stands still', () => {
  const r = rig('journal');
  r.step([5]); r.step([]); r.step([13]); r.step([]); r.step([1], [0, -0.3, 0, 0]);
  assert.deepEqual(r.log, ['page:1', '+KeyS', '-KeyS', '+KeyJ', '-KeyJ']);
  assert.deepEqual(r.moved(), [0, 0]);
});

test('button names replace keys, never words', () => {
  assert.equal(padText('E · Sair', 'xbox'), 'Ⓧ · Sair');
  assert.equal(padText('E · Sair', 'playstation'), '□ · Sair');
  assert.equal(padText('Suba com E. E agora?', 'xbox'), 'Suba com Ⓧ. E agora?');
  assert.equal(padText('E no portal para ajudar a equipe.', 'xbox'), 'Ⓧ no portal para ajudar a equipe.');
  assert.equal(padText('I — I can’t', 'xbox', true), 'I — I can’t');
  assert.equal(padText('Desça até o poço C-07.', 'xbox'), 'Desça até o poço C-07.');
  assert.equal(padText('Enter the Axis Chamber', 'xbox', true), 'Enter the Axis Chamber');
  assert.equal(padStyleOf('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'playstation');
  assert.equal(padStyleOf('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox');
});

test('strings follow the controller and come back', () => {
  const before = t('pulsadorHintPush');
  setPadStyle('xbox');
  assert.equal(t('pulsadorHintPush'), 'RT — empurrar');
  assert.equal(t('clickToPlay'), 'Ⓐ para começar');
  setPadStyle(undefined);
  assert.equal(t('pulsadorHintPush'), before);
});
