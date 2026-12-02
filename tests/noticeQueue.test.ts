import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CardQueue, cardConfig, ToastQueue, toastConfig } from '../src/ui/noticeQueue.ts';

test('toasts: at most three on screen, the rest wait their turn', () => {
  const q = new ToastQueue();
  for (let i = 0; i < 5; i++) q.push(`t${i}`, 'info', 0);
  assert.equal(q.visible.length, toastConfig.maxVisible);
  assert.equal(q.pending.length, 2);
  q.update(toastConfig.durationMs);
  assert.deepEqual(q.visible.map((t) => t.text), ['t3', 't4']);
  assert.equal(q.pending.length, 0);
});

test('toasts: the same text counts up instead of stacking', () => {
  const q = new ToastQueue();
  q.push('+1 Sucata', 'info', 0);
  q.push('+1 Sucata', 'info', 1000);
  assert.equal(q.visible.length, 1);
  assert.equal(q.visible[0]!.count, 2);
  assert.equal(q.visible[0]!.until, 1000 + toastConfig.durationMs, 'stays up longer');
});

test('toasts: danger pushes out the oldest ordinary one and jumps the line', () => {
  const q = new ToastQueue();
  for (let i = 0; i < 4; i++) q.push(`t${i}`, 'info', 0);
  assert.ok(q.push('Ar acabando!', 'danger', 10));
  assert.deepEqual(q.visible.map((t) => t.text), ['t1', 't2', 'Ar acabando!']);
  // Full of danger: the next danger waits, but goes before ordinary ones.
  const d = new ToastQueue();
  for (let i = 0; i < 3; i++) d.push(`d${i}`, 'danger', 0);
  d.push('info', 'info', 0);
  d.push('d3', 'danger', 0);
  d.update(toastConfig.durationMs);
  assert.deepEqual(d.visible.map((t) => t.text), ['d3', 'info']);
});

test('toasts: a long backlog drops stale ordinary toasts, never danger', () => {
  const q = new ToastQueue();
  for (let i = 0; i < 3; i++) q.push(`v${i}`, 'danger', 0);
  q.push('old', 'info', 0);
  for (let i = 0; i < toastConfig.maxPending; i++) q.push(`p${i}`, 'danger', 0);
  assert.equal(q.pending.length, toastConfig.maxPending);
  assert.equal(q.pending.some((t) => t.text === 'old'), false);
});

test('cards: one at a time, never cut before the minimum time', () => {
  const q = new CardQueue<string>();
  assert.deepEqual(q.push('radio', 11000, 0), { show: 'radio', durationMs: 11000 });
  assert.equal(q.push('discovery', 7500, 500), null);
  assert.equal(q.update(cardConfig.minShowMs - 1), null, 'radio still readable');
  assert.deepEqual(q.update(cardConfig.minShowMs), { show: 'discovery', durationMs: 7500 });
  assert.deepEqual(q.update(cardConfig.minShowMs + 7500), { hide: true });
  assert.equal(q.busy, false);
});

test('cards: alone, a card runs its full time', () => {
  const q = new CardQueue<string>();
  q.push('tip', 7500, 0);
  assert.equal(q.update(7499), null);
  assert.deepEqual(q.update(7500), { hide: true });
  q.push('a', 1000, 8000);
  q.dismiss();
  assert.equal(q.busy, false);
});
