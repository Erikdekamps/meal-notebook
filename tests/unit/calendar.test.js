import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Calendar } = load('calendar');

/**
 * Takes over the clock of test `t` and returns a function that sets it to a local time (month 1 to 12).
 * node:test puts the real clock back when the test ends.
 */
function clock(t) {
  t.mock.timers.enable({ apis: ['Date'] });
  return (y, m, d, hours = 12, minutes = 0) => t.mock.timers.setTime(new Date(y, m - 1, d, hours, minutes).getTime());
}

/* ---- Days ---- */

test('toIso: a date as YYYY-MM-DD, with two digits for the month and the day', () => {
  assert.equal(Calendar.toIso(2026, 3, 5), '2026-03-05');
  assert.equal(Calendar.toIso(2026, 12, 24), '2026-12-24');
});

test('parts: the year, month and day of a date, as numbers', () => {
  assert.deepEqual(Calendar.parts('2026-03-05'), { y: 2026, m: 3, d: 5 });
  assert.deepEqual(Calendar.parts('2026-12-31'), { y: 2026, m: 12, d: 31 });
});

test('today: the local date on the clock, also just before and after midnight', (t) => {
  const setClock = clock(t);
  setClock(2026, 12, 4);
  assert.equal(Calendar.today(), '2026-12-04');
  setClock(2026, 12, 4, 23, 59);
  assert.equal(Calendar.today(), '2026-12-04');
  setClock(2027, 1, 1, 0, 0);
  assert.equal(Calendar.today(), '2027-01-01');
  setClock(2026, 3, 9, 0, 30);
  assert.equal(Calendar.today(), '2026-03-09');
});

test('daysInMonth: 28 to 31 days, leap years too', () => {
  assert.equal(Calendar.daysInMonth(2026, 1), 31);
  assert.equal(Calendar.daysInMonth(2026, 2), 28);
  assert.equal(Calendar.daysInMonth(2028, 2), 29);
  assert.equal(Calendar.daysInMonth(2100, 2), 28);
  assert.equal(Calendar.daysInMonth(2000, 2), 29);
  assert.equal(Calendar.daysInMonth(2026, 11), 30);
  assert.equal(Calendar.daysInMonth(2026, 12), 31);
});

test('addDays: days later or, when negative, earlier, across months and years', () => {
  assert.equal(Calendar.addDays('2026-12-04', 1), '2026-12-05');
  assert.equal(Calendar.addDays('2026-12-04', -1), '2026-12-03');
  assert.equal(Calendar.addDays('2026-12-04', 0), '2026-12-04');
  assert.equal(Calendar.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(Calendar.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(Calendar.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(Calendar.addDays('2026-12-04', -60), '2026-10-05');
  assert.equal(Calendar.addDays('2026-03-28', 2), '2026-03-30'); // summer time starts in Europe on 29 March 2026
});

test('dayNumber: dates one day apart differ by one, also across months, years and summer time', () => {
  assert.equal(Calendar.dayNumber('1970-01-01'), 0);
  assert.equal(Calendar.dayNumber('1970-01-02'), 1);
  assert.equal(Calendar.dayNumber('2027-01-01') - Calendar.dayNumber('2026-12-31'), 1);
  assert.equal(Calendar.dayNumber('2026-03-30') - Calendar.dayNumber('2026-03-29'), 1);
  assert.equal(Calendar.dayNumber('2026-12-04') - Calendar.dayNumber('2026-09-01'), 94);
});

test('dayName: the Dutch name of the day', () => {
  // Monday 30 November to Sunday 6 December 2026.
  const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
  assert.deepEqual(week.map((date) => Calendar.dayName(date)), ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']);
  assert.equal(Calendar.dayName('2027-01-01'), 'vr');
});

test('otherYear: nothing in this year, else the year after a space', (t) => {
  clock(t)(2026, 12, 4);
  assert.equal(Calendar.otherYear(2026), '');
  assert.equal(Calendar.otherYear(2025), ' 2025');
  assert.equal(Calendar.otherYear(2027), ' 2027');
});

test('written: day/month and the day name; the year only when it is not this year', (t) => {
  clock(t)(2026, 12, 4);
  assert.deepEqual(Calendar.written('2026-12-04'), { date: '4/12', day: 'vr' });
  assert.deepEqual(Calendar.written('2026-01-07'), { date: '7/1', day: 'wo' });
  assert.deepEqual(Calendar.written('2025-11-18'), { date: '18/11/25', day: 'di' });
  assert.deepEqual(Calendar.written('2027-01-01'), { date: '1/1/27', day: 'vr' });
});

test('written: the year is written as its last two digits', (t) => {
  clock(t)(2026, 12, 4);
  assert.equal(Calendar.written('2000-05-04').date, '4/5/00');
  assert.equal(Calendar.written('2009-05-04').date, '4/5/09');
  assert.equal(Calendar.written('0999-05-04').date, '4/5/99');
});

test('written: what this year is follows the clock', (t) => {
  const setClock = clock(t);
  setClock(2026, 12, 31, 23, 59);
  assert.equal(Calendar.written('2026-12-31').date, '31/12');
  setClock(2027, 1, 1, 0, 0);
  assert.equal(Calendar.written('2026-12-31').date, '31/12/26');
});

test('short: the day and the short month name', () => {
  assert.equal(Calendar.short('2026-09-01'), '1 sep');
  assert.equal(Calendar.short('2026-12-04'), '4 dec');
  assert.equal(Calendar.short('2026-01-31'), '31 jan');
  assert.equal(Calendar.short('2026-03-15'), '15 mrt');
});

test('long: the day name, the day and the month, and the year when it is not this year', (t) => {
  clock(t)(2026, 12, 4);
  assert.equal(Calendar.long('2026-12-03'), 'do 3 december');
  assert.equal(Calendar.long('2026-01-01'), 'do 1 januari');
  assert.equal(Calendar.long('2025-12-03'), 'wo 3 december 2025');
});

/* ---- Months ---- */

test('monthOf: the month a date is in', () => {
  assert.equal(Calendar.monthOf('2026-12-04'), '2026-12');
  assert.equal(Calendar.monthOf('2027-01-31'), '2027-01');
});

test('monthParts: the year and the month, as numbers', () => {
  assert.deepEqual(Calendar.monthParts('2026-03'), { y: 2026, m: 3 });
  assert.deepEqual(Calendar.monthParts('2026-12'), { y: 2026, m: 12 });
});

test('shiftMonth: months later or, when negative, earlier, across years', () => {
  assert.equal(Calendar.shiftMonth('2026-11', 1), '2026-12');
  assert.equal(Calendar.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(Calendar.shiftMonth('2026-12', 0), '2026-12');
  assert.equal(Calendar.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(Calendar.shiftMonth('2026-12', -12), '2025-12');
  assert.equal(Calendar.shiftMonth('2026-03', -14), '2025-01');
});

test('monthsBack: the first day of the month some months before the month of a date', () => {
  assert.equal(Calendar.monthsBack('2026-12-04', 3), '2026-09-01');
  assert.equal(Calendar.monthsBack('2026-12-31', 12), '2025-12-01');
  assert.equal(Calendar.monthsBack('2026-02-15', 3), '2025-11-01');
  assert.equal(Calendar.monthsBack('2026-12-04', 0), '2026-12-01');
});

test('monthTitle: the month name and the year', () => {
  assert.equal(Calendar.monthTitle('2026-11'), 'november 2026');
  assert.equal(Calendar.monthTitle('2027-01'), 'januari 2027');
});

test('monthRange: from the oldest month among the dates up to the month of today', () => {
  const today = '2026-12-04';
  assert.deepEqual(Calendar.monthRange(new Set(['2026-09-05', '2025-12-06', '2026-11-16']), today), { first: '2025-12', last: '2026-12' });
  assert.deepEqual(Calendar.monthRange(['2026-12-01', '2026-10-31'], today), { first: '2026-10', last: '2026-12' });
  assert.deepEqual(Calendar.monthRange(['2026-12-04'], today), { first: '2026-12', last: '2026-12' });
});

test('monthRange: without dates only the month of today; a date after today does not stretch it', () => {
  assert.deepEqual(Calendar.monthRange(new Set(), '2026-12-04'), { first: '2026-12', last: '2026-12' });
  assert.deepEqual(Calendar.monthRange(['2027-01-01'], '2026-12-04'), { first: '2026-12', last: '2026-12' });
});

test('clampMonth: the month itself inside the range, else the nearest end', () => {
  const range = { first: '2026-09', last: '2026-12' };
  assert.equal(Calendar.clampMonth('2026-10', range), '2026-10');
  assert.equal(Calendar.clampMonth('2026-09', range), '2026-09');
  assert.equal(Calendar.clampMonth('2026-12', range), '2026-12');
  assert.equal(Calendar.clampMonth('2026-08', range), '2026-09');
  assert.equal(Calendar.clampMonth('2025-12', range), '2026-09');
  assert.equal(Calendar.clampMonth('2027-01', range), '2026-12');
});
