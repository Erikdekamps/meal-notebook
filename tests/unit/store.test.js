import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Store } = load('store');
const { STORAGE_KEY } = load('config');

/** A stand-in for localStorage. */
function memoryStorage(initial = {}) {
  const items = { ...initial };
  return { getItem: (k) => (k in items ? items[k] : null), setItem: (k, v) => { items[k] = String(v); }, items };
}

/** A storage the browser blocks: every call throws. */
const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

/**
 * Changes what the page finds as localStorage, for the rest of test `t`: `{ value }` for a storage, `{ get }` for a browser
 * that throws as soon as the page reads it (which is how a browser that blocks storage says no). The old one is back after the test.
 */
function replaceLocalStorage(t, descriptor) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { ...descriptor, configurable: true });
  t.after(() => (old ? Object.defineProperty(globalThis, 'localStorage', old) : Reflect.deleteProperty(globalThis, 'localStorage')));
}

const notebook = {
  version: 1,
  foods: [{ id: 'f1', name: 'Oats', per: 100, kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }],
  recipes: [],
  meals: [],
  lines: [{ id: 'l1', type: 'date', date: '2026-12-04' }, { id: 'l2', type: 'text', text: 'breakfast' }],
  weights: [{ date: '2026-12-04', kg: 82.4 }],
};

test('Store: nothing saved yet is null', () => {
  assert.equal(Store.load(memoryStorage()), null);
});

test('Store: saves the notebook under its own key and loads it back', () => {
  const storage = memoryStorage();
  assert.equal(Store.save(notebook, storage), true);
  assert.deepEqual(Object.keys(storage.items), [STORAGE_KEY]);
  assert.deepEqual(JSON.parse(storage.items[STORAGE_KEY]), notebook);
  assert.deepEqual(Store.load(storage), notebook);
});

test('Store: a save replaces what was saved before', () => {
  const storage = memoryStorage();
  Store.save(notebook, storage);
  Store.save({ ...notebook, lines: [] }, storage);
  assert.deepEqual(Store.load(storage).lines, []);
});

test('isNotebookData: anything with a list of lines and a list of foods', () => {
  assert.equal(Store.isNotebookData(notebook), true);
  assert.equal(Store.isNotebookData({ lines: [], foods: [] }), true);
});

test('isNotebookData: no lines, no foods, or no data at all is not notebook data', () => {
  assert.equal(Store.isNotebookData({ foods: [] }), false);
  assert.equal(Store.isNotebookData({ lines: [] }), false);
  assert.equal(Store.isNotebookData({ lines: 'x', foods: [] }), false);
  assert.equal(Store.isNotebookData({ lines: [], foods: {} }), false);
  for (const value of [null, undefined, 0, '', 'notebook', [], {}]) assert.equal(Store.isNotebookData(value), false, String(value));
});

test('Store: unreadable or wrong data counts as nothing saved', () => {
  assert.equal(Store.load(memoryStorage({ [STORAGE_KEY]: 'not json' })), null);
  assert.equal(Store.load(memoryStorage({ [STORAGE_KEY]: '{"lines":[]}' })), null);
  assert.equal(Store.load(memoryStorage({ [STORAGE_KEY]: '{"foods":[]}' })), null);
  assert.equal(Store.load(memoryStorage({ [STORAGE_KEY]: 'null' })), null);
  assert.equal(Store.load(memoryStorage({ [STORAGE_KEY]: '[]' })), null);
});

test('Store: data saved under another key is not the notebook', () => {
  assert.equal(Store.load(memoryStorage({ 'fitness-notebook.v1': JSON.stringify(notebook) })), null);
});

test('Store: a blocked storage does not throw', () => {
  assert.equal(Store.load(blocked), null);
  assert.equal(Store.save(notebook, blocked), false);
});

test('Store: data that cannot be written as JSON is not saved', () => {
  const storage = memoryStorage();
  const loop = { lines: [], foods: [] };
  loop.self = loop;
  assert.equal(Store.save(loop, storage), false);
  assert.deepEqual(storage.items, {});
});

test('Store: uses the browser localStorage when no storage is given', (t) => {
  const storage = memoryStorage();
  replaceLocalStorage(t, { value: storage });
  assert.equal(Store.load(), null);
  assert.equal(Store.save(notebook), true);
  assert.deepEqual(JSON.parse(storage.items[STORAGE_KEY]), notebook);
  assert.deepEqual(Store.load(), notebook);
});

test('Store: a browser without localStorage keeps working in memory', (t) => {
  replaceLocalStorage(t, { value: undefined });
  assert.equal(Store.load(), null);
  assert.equal(Store.save(notebook), false);
});

test('Store: a browser that refuses even to show its localStorage keeps working in memory', (t) => {
  replaceLocalStorage(t, { get() { throw new Error('SecurityError: access is denied for this document'); } });
  assert.equal(Store.load(), null);
  assert.equal(Store.save(notebook), false);
});
