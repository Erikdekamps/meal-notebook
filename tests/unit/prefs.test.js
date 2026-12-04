import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Prefs } = load('prefs');
const { PREFS_KEY, STORAGE_KEY, TEXT_SIZES, GOALS, GRAM_STEPS, DEFAULT_PREFS } = load('config');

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

const mine = { textSize: 'large', goalKcal: 1850, showMacros: false, gramStep: 5 };

test('Prefs: normal text, a goal of 2 200 kcal, macros shown and grams one at a time, when nothing is saved', () => {
  assert.deepEqual(Prefs.load(memoryStorage()), { textSize: 'normal', goalKcal: 2200, showMacros: true, gramStep: 1 });
  assert.deepEqual(Prefs.load(memoryStorage()), DEFAULT_PREFS);
});

test('Prefs: saves and loads, under a key of their own apart from the notebook', () => {
  const storage = memoryStorage();
  assert.equal(Prefs.save(mine, storage), true);
  assert.notEqual(PREFS_KEY, STORAGE_KEY);
  assert.deepEqual(Object.keys(storage.items), [PREFS_KEY]);
  assert.deepEqual(JSON.parse(storage.items[PREFS_KEY]), mine);
  assert.deepEqual(Prefs.load(storage), mine);
});

test('Prefs.clean: every allowed value is kept', () => {
  for (const textSize of TEXT_SIZES) assert.equal(Prefs.clean({ textSize }).textSize, textSize);
  for (const goalKcal of GOALS) assert.equal(Prefs.clean({ goalKcal }).goalKcal, goalKcal);
  for (const gramStep of GRAM_STEPS) assert.equal(Prefs.clean({ gramStep }).gramStep, gramStep);
  for (const showMacros of [true, false]) assert.equal(Prefs.clean({ showMacros }).showMacros, showMacros);
  assert.deepEqual(Prefs.clean(mine), mine);
});

test('Prefs.clean: a value that is not allowed falls back to its default, the others stay', () => {
  assert.deepEqual(Prefs.clean({ ...mine, textSize: 'huge' }), { ...mine, textSize: 'normal' });
  assert.deepEqual(Prefs.clean({ ...mine, goalKcal: 2210 }), { ...mine, goalKcal: 2200 }); // not a step of 50
  assert.deepEqual(Prefs.clean({ ...mine, goalKcal: 950 }), { ...mine, goalKcal: 2200 });
  assert.deepEqual(Prefs.clean({ ...mine, goalKcal: 5050 }), { ...mine, goalKcal: 2200 });
  assert.deepEqual(Prefs.clean({ ...mine, goalKcal: '1850' }), { ...mine, goalKcal: 2200 }); // a number written as text
  assert.deepEqual(Prefs.clean({ ...mine, showMacros: 'false' }), { ...mine, showMacros: true });
  assert.deepEqual(Prefs.clean({ ...mine, showMacros: 0 }), { ...mine, showMacros: true });
  assert.deepEqual(Prefs.clean({ ...mine, gramStep: 2 }), { ...mine, gramStep: 1 });
  assert.deepEqual(Prefs.clean({ ...mine, gramStep: '5' }), { ...mine, gramStep: 1 });
});

test('Prefs.clean: only the known fields are kept', () => {
  assert.deepEqual(Prefs.clean({ ...mine, timerOn: true, kgStep: 2.5 }), mine);
  assert.deepEqual(Prefs.clean({ timerOn: false }), DEFAULT_PREFS);
});

test('Prefs.clean: anything that is not an object of settings gives the defaults', () => {
  for (const value of [null, undefined, 0, '', 'large', 42, true, [], ['large']]) {
    assert.deepEqual(Prefs.clean(value), DEFAULT_PREFS, JSON.stringify(value));
  }
  // A function can carry the same fields, but it is not settings.
  assert.deepEqual(Prefs.clean(Object.assign(() => {}, mine)), DEFAULT_PREFS);
});

test('Prefs.clean: a new object each time, so changing it never changes the defaults', () => {
  const prefs = Prefs.clean(null);
  assert.notEqual(prefs, DEFAULT_PREFS);
  prefs.goalKcal = 3000;
  assert.equal(DEFAULT_PREFS.goalKcal, 2200);
});

test('Prefs.load: unreadable or wrong settings give the defaults; allowed values in them stay', () => {
  assert.deepEqual(Prefs.load(memoryStorage({ [PREFS_KEY]: '{not json' })), DEFAULT_PREFS);
  assert.deepEqual(Prefs.load(memoryStorage({ [PREFS_KEY]: '"large"' })), DEFAULT_PREFS);
  assert.deepEqual(Prefs.load(memoryStorage({ [PREFS_KEY]: 'null' })), DEFAULT_PREFS);
  assert.deepEqual(Prefs.load(memoryStorage({ [PREFS_KEY]: '{"goalKcal":1500,"gramStep":3}' })), { ...DEFAULT_PREFS, goalKcal: 1500 });
});

test('Prefs.save: only clean settings are written', () => {
  const storage = memoryStorage();
  assert.equal(Prefs.save({ textSize: 'huge', goalKcal: 1500, beep: true }, storage), true);
  assert.deepEqual(JSON.parse(storage.items[PREFS_KEY]), { ...DEFAULT_PREFS, goalKcal: 1500 });
});

test('Prefs: blocked storage does not break the app', () => {
  assert.deepEqual(Prefs.load(blocked), DEFAULT_PREFS);
  assert.equal(Prefs.save(mine, blocked), false);
});

test('Prefs: uses the browser localStorage when no storage is given', (t) => {
  const storage = memoryStorage();
  replaceLocalStorage(t, { value: storage });
  assert.deepEqual(Prefs.load(), DEFAULT_PREFS);
  assert.equal(Prefs.save(mine), true);
  assert.deepEqual(JSON.parse(storage.items[PREFS_KEY]), mine);
  assert.deepEqual(Prefs.load(), mine);
});

test('Prefs: a browser without localStorage keeps the defaults', (t) => {
  replaceLocalStorage(t, { value: undefined });
  assert.deepEqual(Prefs.load(), DEFAULT_PREFS);
  assert.equal(Prefs.save(mine), false);
});

test('Prefs: a browser that refuses even to show its localStorage keeps the defaults', (t) => {
  replaceLocalStorage(t, { get() { throw new Error('SecurityError: access is denied for this document'); } });
  assert.deepEqual(Prefs.load(), DEFAULT_PREFS);
  assert.equal(Prefs.save(mine), false);
});
