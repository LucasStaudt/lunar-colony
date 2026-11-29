import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { BROKEN_SAVE_KEY, type KeyValueStorage, SAVE_KEY, SaveManager } from '../src/persistence/SaveManager.ts';
import { applySave, createSave, parseSave, SAVE_VERSION, type WorldSnapshot } from '../src/persistence/SaveSchema.ts';

class MemoryStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

const world: WorldSnapshot = {
  player: { x: 1, y: 2, z: 3, facing: 0.5 },
  pulsador: { charges: 1, maxCharges: 3 },
  survivor: { mode: 'idle', x: 4, z: 5 },
  props: [{ id: 'prop-crate-01', x: 1, y: 0.5, z: 1 }],
};

function playedState(): GameState {
  const s = new GameState();
  s.inventory.add('item-scrap', 7);
  s.inventory.add('item-regolith', 2);
  s.setFlag('flag-reached-arca7');
  s.setFlag('unlock-pulsador');
  s.setRemaining('node-scrap-01', 0);
  s.colony.add({ id: 'building-pad-relay-01', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 2 });
  s.scanHints.set('sig-pod', { x: 40, z: -5, radius: 6 });
  s.journalSeen.add('find-arca7');
  s.visitedCells.add(32032);
  return s;
}

test('round trip: what is saved comes back the same', () => {
  const data = createSave(playedState(), world);
  const parsed = parseSave(JSON.stringify(data));
  assert.ok(parsed.ok);
  const s = new GameState();
  applySave(s, parsed.data);
  assert.equal(s.inventory.count('item-scrap'), 7);
  assert.equal(s.inventory.count('item-regolith'), 2);
  assert.ok(s.hasFlag('unlock-pulsador'));
  assert.deepEqual(s.nodeEntries(), [['node-scrap-01', 0]]);
  assert.equal(s.colony.onPad('pad-relay-01')?.rotation, 2);
  assert.deepEqual(s.scanHints.get('sig-pod'), { x: 40, z: -5, radius: 6 });
  assert.ok(s.journalSeen.has('find-arca7') && s.visitedCells.has(32032));
  assert.deepEqual(parsed.data.world, world);
});

test('loading twice into fresh states never duplicates buildings or items', () => {
  const text = JSON.stringify(createSave(playedState(), world));
  for (let i = 0; i < 2; i++) {
    const s = new GameState();
    const parsed = parseSave(text);
    assert.ok(parsed.ok);
    applySave(s, parsed.data);
    assert.equal(s.colony.all().length, 1);
    assert.equal(s.inventory.count('item-scrap'), 7);
  }
});

test('a tampered save cannot stack buildings on one pad, invent items or overflow stacks', () => {
  const data = createSave(playedState(), world);
  data.buildings.push({ id: 'dup', definitionId: 'building-workshop', padId: 'pad-relay-01', rotation: 0 });
  data.buildings.push({ id: 'ghost', definitionId: 'building-relay-tower', padId: 'pad-nowhere', rotation: 0 });
  data.inventory[3] = { itemId: 'item-gold', quantity: 99 };
  data.inventory[4] = { itemId: 'item-scrap', quantity: 999 };
  const s = new GameState();
  applySave(s, data);
  assert.equal(s.colony.all().length, 1);
  assert.equal(s.inventory.count('item-scrap'), 7 + 20, 'clamped to one stack');
});

test('invalid JSON, wrong shape and newer versions are refused without throwing', () => {
  assert.deepEqual(parseSave('{oops'), { ok: false, reason: 'invalid-json' });
  assert.deepEqual(parseSave('[]'), { ok: false, reason: 'wrong-shape' });
  assert.deepEqual(parseSave(JSON.stringify({ version: SAVE_VERSION, flags: 'x' })), { ok: false, reason: 'wrong-shape' });
  assert.deepEqual(parseSave(JSON.stringify({ ...createSave(new GameState(), world), version: SAVE_VERSION + 1 })), { ok: false, reason: 'newer-version' });
});

test('save manager: save, load, keep a broken save aside, clear', () => {
  const storage = new MemoryStorage();
  const manager = new SaveManager(storage);
  assert.deepEqual(manager.load(), { status: 'none' });
  assert.ok(manager.save(createSave(playedState(), world)));
  const loaded = manager.load();
  assert.equal(loaded.status, 'loaded');
  storage.setItem(SAVE_KEY, '{broken');
  assert.deepEqual(manager.load(), { status: 'rejected', reason: 'invalid-json' });
  assert.equal(storage.getItem(BROKEN_SAVE_KEY), '{broken');
  assert.equal(storage.getItem(SAVE_KEY), null);
  manager.save(createSave(playedState(), world));
  manager.clear();
  assert.deepEqual(manager.load(), { status: 'none' });
});

test('a storage that throws (private mode) does not break the game', () => {
  const angry: KeyValueStorage = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };
  const manager = new SaveManager(angry);
  assert.deepEqual(manager.load(), { status: 'none' });
  assert.equal(manager.save(createSave(new GameState(), world)), false);
});
