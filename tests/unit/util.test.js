import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const {
  range, clamp, roundTo, round1, round2, cleanName, sameName, newId, count, indexOr, escapeHtml,
  formatNumber, formatKcal, formatGrams, formatMacro, formatHalf, formatAmount, formatKg, formatChange, parseNumber,
} = load('util');

const NBSP = '\u00a0'; // the no-break space between thousands
const MINUS = '\u2212'; // a real minus sign, not a hyphen

/* ---- Numbers ---- */

test('range: from and to both included, one apart unless a step is given', () => {
  assert.deepEqual(range(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(range(1000, 1150, 50), [1000, 1050, 1100, 1150]);
  assert.deepEqual(range(0, 10, 3), [0, 3, 6, 9]); // a step that does not land on `to` stops before it
  assert.deepEqual(range(5, 5), [5]);
  assert.deepEqual(range(3, 2), []);
});

test('clamp: a number held between a lowest and a highest value', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(0, 0, 10), 0);
  assert.equal(clamp(10, 0, 10), 10);
});

test('roundTo: half up, to the given number of decimals', () => {
  assert.equal(roundTo(2.345, 2), 2.35);
  assert.equal(roundTo(2.344, 2), 2.34);
  assert.equal(roundTo(2.5, 0), 3);
  assert.equal(roundTo(-2.5, 0), -2); // half up is towards the higher number
  assert.equal(roundTo(1234.5678, 0), 1235);
  assert.equal(roundTo(7, 1), 7);
});

test('roundTo: a slip of floating point does not count', () => {
  // 1.005 * 100 is 100.49999999999999 and 0.285 * 100 is 28.499999999999996 in floating point.
  assert.equal(roundTo(1.005, 2), 1.01);
  assert.equal(roundTo(0.285, 2), 0.29);
  assert.equal(roundTo(0.1 + 0.2, 1), 0.3);
});

test('round1 and round2: one and two decimals, half up', () => {
  assert.equal(round1(13.35), 13.4);
  assert.equal(round1(82.44), 82.4);
  assert.equal(round1(-0.25), -0.2);
  assert.equal(round2(37.50000001), 37.5);
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(6.516853), 6.52);
});

/* ---- Names, ids and lists ---- */

test('cleanName: no spaces at the ends, one space between words', () => {
  assert.equal(cleanName('  Bread,   wholemeal '), 'Bread, wholemeal');
  assert.equal(cleanName('\tChili\ncon  carne'), 'Chili con carne');
  assert.equal(cleanName('Oats'), 'Oats');
  assert.equal(cleanName('   '), '');
  assert.equal(cleanName(42), '42');
});

test('sameName: case and extra spaces do not count', () => {
  assert.equal(sameName('chicken  BREAST', ' Chicken breast'), true);
  assert.equal(sameName('Oats', 'oats'), true);
  assert.equal(sameName('Chicken breast', 'Chicken breasts'), false);
  assert.equal(sameName('Oats', 'Oat s'), false);
});

test('newId: the prefix, then only letters and digits', () => {
  for (const prefix of ['f', 'r', 'm', 'i']) assert.match(newId(prefix), new RegExp(`^${prefix}[0-9a-z]+$`));
  assert.match(newId(''), /^[0-9a-z]+$/);
});

test('newId: two ids made in the same millisecond still differ', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 4, 12, 0).getTime() });
  const randoms = [0.123456789, 0.987654321];
  t.mock.method(Math, 'random', () => randoms.shift());
  assert.notEqual(newId('f'), newId('f'));
});

test('count: a number and a word, the word plural unless the number is 1', () => {
  assert.equal(count(1, 'food'), '1 food');
  assert.equal(count(3, 'food'), '3 foods');
  assert.equal(count(0, 'line'), '0 lines');
  assert.equal(count(12, 'day'), '12 days');
});

test('indexOr: the position of a value, or the fallback when it is not there', () => {
  assert.equal(indexOr([5, 6, 7], 5), 0);
  assert.equal(indexOr([5, 6, 7], 6, 2), 1);
  assert.equal(indexOr([5, 6, 7], 7), 2);
  assert.equal(indexOr([5, 6, 7], 9), 0); // the fallback is 0 unless given
  assert.equal(indexOr([5, 6, 7], 9, 2), 2);
  assert.equal(indexOr([], 'g', -1), -1);
});

test('escapeHtml: the five characters that mean something in HTML', () => {
  assert.equal(escapeHtml(`<b class="x">Tom & 'Jerry'</b>`), '&lt;b class=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/b&gt;');
  assert.equal(escapeHtml('Chicken & rice'), 'Chicken &amp; rice');
  assert.equal(escapeHtml('Oats'), 'Oats');
  assert.equal(escapeHtml(12), '12');
  assert.equal(escapeHtml(''), '');
});

/* ---- Numbers as they are written ---- */

test('formatNumber: at most the given decimals (one unless said), and no zeros at the end', () => {
  assert.equal(formatNumber(13.5), '13.5');
  assert.equal(formatNumber(13.50), '13.5');
  assert.equal(formatNumber(7), '7');
  assert.equal(formatNumber(7.04), '7');
  assert.equal(formatNumber(1.25), '1.3');
  assert.equal(formatNumber(2.345, 2), '2.35');
  assert.equal(formatNumber(0.125, 3), '0.125');
  assert.equal(formatNumber(1579.4, 0), '1579');
});

test('formatNumber: no minus before nothing, and 0 for what is not a number', () => {
  assert.equal(formatNumber(-0.04), '0');
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(NaN), '0');
  assert.equal(formatNumber(undefined), '0');
});

test('formatKcal: a whole number, its thousands split by a no-break space', () => {
  assert.equal(formatKcal(1579), `1${NBSP}579`);
  assert.equal(formatKcal(2200), `2${NBSP}200`);
  assert.equal(formatKcal(1000), `1${NBSP}000`);
  assert.equal(formatKcal(999), '999');
  assert.equal(formatKcal(12345), `12${NBSP}345`);
  assert.equal(formatKcal(100000), `100${NBSP}000`);
  assert.equal(formatKcal(1234567), `1${NBSP}234${NBSP}567`);
  assert.equal(formatKcal(222.5), '223');
  assert.equal(formatKcal(0), '0');
  assert.equal(formatKcal(-1579), `-1${NBSP}579`);
});

test('formatGrams: whole grams and "g"', () => {
  assert.equal(formatGrams(60), '60 g');
  assert.equal(formatGrams(59.5), '60 g');
  assert.equal(formatGrams(1250), `1${NBSP}250 g`);
});

test('formatMacro: one decimal at most, and "g"', () => {
  assert.equal(formatMacro(13.5), '13.5 g');
  assert.equal(formatMacro(7), '7 g');
  assert.equal(formatMacro(13.35), '13.4 g');
  assert.equal(formatMacro(0), '0 g');
});

test('formatHalf: a half is one sign; other parts stay decimals', () => {
  assert.equal(formatHalf(2.5), '2½');
  assert.equal(formatHalf(0.5), '½');
  assert.equal(formatHalf(19.5), '19½');
  assert.equal(formatHalf(1), '1');
  assert.equal(formatHalf(20), '20');
  assert.equal(formatHalf(1.25), '1.25');
  assert.equal(formatHalf(1 / 3), '0.333');
});

test('formatAmount: grams for a gram line, the times sign and the amount for units', () => {
  assert.equal(formatAmount(60, 'g'), '60 g');
  assert.equal(formatAmount(1250, 'g'), `1${NBSP}250 g`);
  assert.equal(formatAmount(2, 'x'), '× 2');
  assert.equal(formatAmount(1.5, 'x'), '× 1½');
  assert.equal(formatAmount(0.5, 'x'), '× ½');
});

test('formatKg: always one decimal, and "kg"', () => {
  assert.equal(formatKg(82.4), '82.4 kg');
  assert.equal(formatKg(80), '80.0 kg');
  assert.equal(formatKg(82.45), '82.5 kg');
  assert.equal(formatKg(82.44), '82.4 kg');
});

test('formatChange: a plus or a real minus, one decimal; no change is 0.0', () => {
  assert.equal(formatChange(-0.2), `${MINUS}0.2`);
  assert.equal(formatChange(0.1), '+0.1');
  assert.equal(formatChange(-3.44), `${MINUS}3.4`);
  assert.equal(formatChange(2), '+2.0');
  assert.equal(formatChange(0), '0.0');
  assert.equal(formatChange(0.05), '+0.1');
});

test('formatChange: a change that rounds to nothing has no sign', () => {
  assert.equal(formatChange(0.04), '0.0');
  assert.equal(formatChange(-0.04), '0.0');
});

test('parseNumber: a decimal point or a decimal comma', () => {
  assert.equal(parseNumber('3,5'), 3.5);
  assert.equal(parseNumber('3.5'), 3.5);
  assert.equal(parseNumber(' 82,4 '), 82.4);
  assert.equal(parseNumber('12'), 12);
  assert.equal(parseNumber('0'), 0);
  assert.equal(parseNumber('-2'), -2);
  assert.equal(parseNumber('3.25'), 3.25);
  assert.equal(parseNumber('3.'), 3);
  assert.equal(parseNumber(',5'), 0.5);
  assert.equal(parseNumber('.55'), 0.55);
  assert.equal(parseNumber('-.5'), -0.5);
  assert.equal(parseNumber(7), 7);
});

test('parseNumber: null for anything that is not a plain number', () => {
  for (const text of ['', ' ', 'abc', '3a', 'a3', '3x5', '1.2.3', '1,2,3', '3,5,', '--3', '-', '.', '+3', '1e3', 'Infinity', 'NaN', '0x10']) {
    assert.equal(parseNumber(text), null, `"${text}"`);
  }
  assert.equal(parseNumber(null), null);
});
