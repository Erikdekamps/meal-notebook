import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { DayStats } = load('dayStats');

let lineCount = 0;
const dateLine = (date) => ({ id: `d${++lineCount}`, type: 'date', date });
const textLine = (text) => ({ id: `t${++lineCount}`, type: 'text', text });
const ate = (kcal, protein = 0, carbs = 0, fat = 0) => ({ id: `l${++lineCount}`, type: 'food', source: 'food', sourceId: 'f1', name: 'Oats', amount: 60, unit: 'g', kcal, protein, carbs, fat });
const totals = (date, kcal, protein = 0, carbs = 0, fat = 0) => ({ date, kcal, protein, carbs, fat });
const kg = (date, weight) => ({ date, kg: weight });
const dates = (list) => list.map((thing) => thing.date);

const TODAY = '2026-12-04';
const GOAL = 2200;

/* ---- Days on the paper ---- */

test('blocks: one part per date line, with the place of its lines, its kcal and its number of food lines', () => {
  const lines = [
    dateLine('2026-12-03'), ate(223), ate(115), textLine('Biking'), ate(476),
    dateLine('2026-12-04'), ate(223), ate(115), ate(107),
  ];
  assert.deepEqual(DayStats.blocks(lines), [
    { start: 0, end: 5, date: '2026-12-03', kcal: 814, foods: 3 },
    { start: 5, end: 9, date: '2026-12-04', kcal: 445, foods: 3 },
  ]);
});

test('blocks: lines above the first date make a part with no date', () => {
  const lines = [textLine('Loose'), ate(100), dateLine('2026-12-04'), ate(50)];
  assert.deepEqual(DayStats.blocks(lines), [
    { start: 0, end: 2, date: null, kcal: 100, foods: 1 },
    { start: 2, end: 4, date: '2026-12-04', kcal: 50, foods: 1 },
  ]);
  assert.deepEqual(DayStats.blocks([textLine('Only words')]), [{ start: 0, end: 1, date: null, kcal: 0, foods: 0 }]);
});

test('blocks: a date written twice is two parts, each with its own total; a day with no food line has none', () => {
  const lines = [dateLine('2026-12-04'), ate(100), dateLine('2026-12-04'), ate(30), ate(20), dateLine('2026-12-05'), textLine('Pizza')];
  assert.deepEqual(DayStats.blocks(lines), [
    { start: 0, end: 2, date: '2026-12-04', kcal: 100, foods: 1 },
    { start: 2, end: 5, date: '2026-12-04', kcal: 50, foods: 2 },
    { start: 5, end: 7, date: '2026-12-05', kcal: 0, foods: 0 },
  ]);
});

test('blocks: no lines, no parts', () => {
  assert.deepEqual(DayStats.blocks([]), []);
});

test('count: a line grows its part; only a food line adds kcal', () => {
  const block = { start: 2, end: 3, date: '2026-12-04', kcal: 100, foods: 1 };
  DayStats.count(block, ate(50), 3);
  assert.deepEqual(block, { start: 2, end: 4, date: '2026-12-04', kcal: 150, foods: 2 });
  DayStats.count(block, textLine('Biking'), 4);
  assert.deepEqual(block, { start: 2, end: 5, date: '2026-12-04', kcal: 150, foods: 2 });
});

/* ---- Days added up ---- */

test('days: one entry per date with a food line, oldest first, whatever the order on the paper', () => {
  const lines = [
    dateLine('2026-12-04'), ate(223, 8.1, 35.2, 4.2), ate(222, 9, 36, 4),
    dateLine('2026-12-02'), ate(100, 1, 2, 3),
    dateLine('2026-12-03'), textLine('Biking'),
  ];
  assert.deepEqual(DayStats.days(lines), [totals('2026-12-02', 100, 1, 2, 3), totals('2026-12-04', 445, 17.1, 71.2, 8.2)]);
});

test('days: a date written twice is one day: both parts add up', () => {
  const lines = [dateLine('2026-12-04'), ate(100, 1, 1, 1), dateLine('2026-12-03'), ate(70), dateLine('2026-12-04'), ate(50, 0.5, 0.5, 0.5)];
  assert.deepEqual(DayStats.days(lines), [totals('2026-12-03', 70), totals('2026-12-04', 150, 1.5, 1.5, 1.5)]);
});

test('days: the sums are rounded as a line keeps them, so 0.1 g and 0.2 g are 0.3 g', () => {
  const lines = [dateLine('2026-12-04'), ate(1, 0.1, 0.2, 0.7), ate(2, 0.2, 0.1, 0.6)];
  assert.deepEqual(DayStats.days(lines), [totals('2026-12-04', 3, 0.3, 0.3, 1.3)]);
});

test('days: lines above the first date, text lines and empty days count for nothing', () => {
  assert.deepEqual(DayStats.days([ate(500), dateLine('2026-12-04'), textLine('Pizza')]), []);
  assert.deepEqual(DayStats.days([]), []);
});

const WEEK = [
  dateLine('2026-12-01'), ate(1800, 100, 200, 60),
  dateLine('2026-12-02'), ate(2000), ate(200),
  dateLine('2026-12-03'), ate(2615),
  dateLine('2026-12-04'), ate(223, 8.1, 35.2, 4.2), ate(115, 8.5, 11.8, 3.8), ate(107, 1.3, 24.4, 0.4),
  dateLine('2026-12-05'), textLine('Nothing yet'),
];

test('day: the totals of one date: the one-day page', () => {
  assert.deepEqual(DayStats.day(WEEK, '2026-12-04'), totals('2026-12-04', 445, 17.9, 71.4, 8.4));
  assert.deepEqual(DayStats.day(WEEK, '2026-12-02'), totals('2026-12-02', 2200));
});

test('day: nothing eaten on a date with no food line', () => {
  assert.deepEqual(DayStats.day(WEEK, '2026-12-05'), totals('2026-12-05', 0));
  assert.deepEqual(DayStats.day([], '2026-12-04'), totals('2026-12-04', 0));
});

test('monthsWithFood: the months that have a food line, oldest first, each once', () => {
  const lines = [
    dateLine('2026-12-01'), ate(100), dateLine('2026-10-31'), ate(100), dateLine('2026-11-02'), ate(100),
    dateLine('2026-12-04'), ate(100), dateLine('2026-09-15'), textLine('Biking'),
  ];
  assert.deepEqual(DayStats.monthsWithFood(lines), ['2026-10', '2026-11', '2026-12']);
  assert.deepEqual(DayStats.monthsWithFood([]), []);
});

/* ---- One month of the statistics ---- */

// November 2026 as on screen 15: 28 days logged of 30, 17 of them at or under the goal, an average of 2 210 kcal.
const NOVEMBER = Array.from({ length: 30 }, (_, i) => i + 1)
  .filter((day) => day !== 10 && day !== 20)
  .flatMap((day, i) => [dateLine(`2026-11-${String(day).padStart(2, '0')}`), ate(i < 17 ? 2100 : 2380)]);

test('monthStats: an older month counts all its days: average 2 210, logged 28 of 30, goal met 17 of 28', () => {
  const stats = DayStats.monthStats([...NOVEMBER, ...WEEK], 2026, 11, GOAL, TODAY);
  assert.equal(stats.average, 2210);
  assert.equal(stats.logged, 28);
  assert.equal(stats.ofDays, 30);
  assert.equal(stats.goalMet, 17);
  assert.equal(stats.bars.length, 28);
  assert.deepEqual(stats.bars[0], totals('2026-11-01', 2100));
  assert.deepEqual(stats.bars.at(-1), totals('2026-11-30', 2380));
});

test('monthStats: this month counts the days before today; today has a bar, but does not count', () => {
  const stats = DayStats.monthStats([...NOVEMBER, ...WEEK], 2026, 12, GOAL, TODAY);
  assert.deepEqual(dates(stats.bars), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  assert.equal(stats.logged, 3);
  assert.equal(stats.ofDays, 3);
  assert.equal(stats.average, 2210); // (1 800 + 2 200 + 2 615) / 3 = 2 205, to the nearest 10
  assert.equal(stats.goalMet, 2); // 2 200 is at the goal, so it counts
});

test('monthStats: goal met is at or under the goal', () => {
  assert.equal(DayStats.monthStats(WEEK, 2026, 12, 2199, TODAY).goalMet, 1);
  assert.equal(DayStats.monthStats(WEEK, 2026, 12, 2200, TODAY).goalMet, 2);
  assert.equal(DayStats.monthStats(WEEK, 2026, 12, 2615, TODAY).goalMet, 3);
  assert.equal(DayStats.monthStats(WEEK, 2026, 12, 1799, TODAY).goalMet, 0);
});

test('monthStats: with no day that counts, there is no average and no bar, not even for today', () => {
  const onlyToday = [dateLine('2026-12-01'), textLine('Biking'), dateLine(TODAY), ate(445)];
  assert.deepEqual(DayStats.monthStats(onlyToday, 2026, 12, GOAL, TODAY), { bars: [], average: null, logged: 0, ofDays: 3, goalMet: 0 });
  assert.deepEqual(DayStats.monthStats([], 2026, 12, GOAL, TODAY), { bars: [], average: null, logged: 0, ofDays: 3, goalMet: 0 });
});

test('monthStats: on the first of the month nothing can count yet', () => {
  const lines = [dateLine('2026-12-01'), ate(445)];
  assert.deepEqual(DayStats.monthStats(lines, 2026, 12, GOAL, '2026-12-01'), { bars: [], average: null, logged: 0, ofDays: 0, goalMet: 0 });
});

test('monthStats: only the days of that month of that year', () => {
  const lines = [dateLine('2025-12-02'), ate(900), dateLine('2026-11-30'), ate(800), dateLine('2027-01-01'), ate(700), dateLine('2026-12-02'), ate(1000)];
  const stats = DayStats.monthStats(lines, 2026, 12, GOAL, TODAY);
  assert.deepEqual(stats.bars, [totals('2026-12-02', 1000)]);
  assert.equal(stats.average, 1000);
  assert.equal(stats.logged, 1);
});

test('monthStats: a date written twice is one day, and both parts count', () => {
  const lines = [dateLine('2026-12-02'), ate(1000), dateLine('2026-12-03'), ate(500), dateLine('2026-12-02'), ate(1500)];
  const stats = DayStats.monthStats(lines, 2026, 12, GOAL, TODAY);
  assert.deepEqual(stats.bars, [totals('2026-12-02', 2500), totals('2026-12-03', 500)]);
  assert.equal(stats.logged, 2);
  assert.equal(stats.average, 1500);
  assert.equal(stats.goalMet, 1);
});

test('monthStats: a month after this one has no days before today', () => {
  assert.deepEqual(DayStats.monthStats(WEEK, 2027, 1, GOAL, TODAY), { bars: [], average: null, logged: 0, ofDays: 0, goalMet: 0 });
});

test('average: the mean kcal, to the nearest 10; none without days', () => {
  const days = (...kcals) => kcals.map((kcal) => ({ kcal }));
  assert.equal(DayStats.average(days(2204, 2216)), 2210);
  assert.equal(DayStats.average(days(1579, 445)), 1010);
  assert.equal(DayStats.average(days(2214)), 2210);
  assert.equal(DayStats.average(days(2215)), 2220);
  assert.equal(DayStats.average(days(4)), 0);
  assert.equal(DayStats.average(days(1800, 2200, 2615)), 2210);
  assert.equal(DayStats.average([]), null);
});

test('daysBefore: how many days of a month are before today', () => {
  assert.equal(DayStats.daysBefore(2026, 12, '2026-12-04'), 3);
  assert.equal(DayStats.daysBefore(2026, 12, '2026-12-31'), 30);
  assert.equal(DayStats.daysBefore(2026, 12, '2026-12-01'), 0);
});

test('daysBefore: all days of an older month, none of a later one', () => {
  assert.equal(DayStats.daysBefore(2026, 11, '2026-12-04'), 30);
  assert.equal(DayStats.daysBefore(2026, 12, '2027-01-01'), 31);
  assert.equal(DayStats.daysBefore(2026, 2, '2026-12-04'), 28);
  assert.equal(DayStats.daysBefore(2024, 2, '2026-12-04'), 29);
  assert.equal(DayStats.daysBefore(2027, 1, '2026-12-04'), 0);
  assert.equal(DayStats.daysBefore(2026, 12, '2026-11-30'), 0);
});

/* ---- Weights ---- */

const WEIGHTS = [
  kg('2026-12-04', 82.4), kg('2024-01-01', 90), kg('2026-09-01', 85.8), kg('2026-12-05', 80), kg('2026-08-31', 86),
  kg('2025-11-30', 88), kg('2026-12-03', 82.6), kg('2025-12-01', 87.5),
];

test('sortWeights: oldest first, as a new list', () => {
  const given = [kg('2026-12-04', 82.4), kg('2026-12-01', 82.5), kg('2026-12-03', 82.6)];
  assert.deepEqual(dates(DayStats.sortWeights(given)), ['2026-12-01', '2026-12-03', '2026-12-04']);
  assert.deepEqual(dates(given), ['2026-12-04', '2026-12-01', '2026-12-03']);
  assert.deepEqual(DayStats.sortWeights([]), []);
});

test('weightRange: 3 months is from the first of the month three months back, up to today', () => {
  assert.deepEqual(dates(DayStats.weightRange(WEIGHTS, '3m', TODAY)), ['2026-09-01', '2026-12-03', '2026-12-04']);
});

test('weightRange: a year is from the first of this month a year ago, up to today', () => {
  assert.deepEqual(dates(DayStats.weightRange(WEIGHTS, 'year', TODAY)), ['2025-12-01', '2026-08-31', '2026-09-01', '2026-12-03', '2026-12-04']);
});

test('weightRange: all is every weight up to today, oldest first', () => {
  assert.deepEqual(dates(DayStats.weightRange(WEIGHTS, 'all', TODAY)), ['2024-01-01', '2025-11-30', '2025-12-01', '2026-08-31', '2026-09-01', '2026-12-03', '2026-12-04']);
  assert.deepEqual(DayStats.weightRange([], 'all', TODAY), []);
});

test('weightStats: the weights of the range, the first one, and the newest minus that one', () => {
  const stats = DayStats.weightStats(WEIGHTS, '3m', TODAY);
  assert.deepEqual(dates(stats.shown), ['2026-09-01', '2026-12-03', '2026-12-04']);
  assert.deepEqual(stats.start, kg('2026-09-01', 85.8));
  assert.equal(stats.change, -3.4); // not -3.3999999999999915
  assert.equal(DayStats.weightStats(WEIGHTS, 'all', TODAY).change, -7.6);
});

test('weightStats: the change is rounded to one decimal', () => {
  assert.equal(DayStats.weightStats([kg('2026-12-03', 82.4), kg('2026-12-04', 82.6)], '3m', TODAY).change, 0.2);
  assert.equal(DayStats.weightStats([kg('2026-12-03', 82.4), kg('2026-12-04', 82.4)], '3m', TODAY).change, 0);
});

test('weightStats: no change with fewer than two weights in the range', () => {
  assert.deepEqual(DayStats.weightStats([kg(TODAY, 82.4)], '3m', TODAY), { shown: [kg(TODAY, 82.4)], start: kg(TODAY, 82.4), change: null });
  assert.deepEqual(DayStats.weightStats([kg('2026-08-31', 86), kg(TODAY, 82.4)], '3m', TODAY).change, null);
  assert.deepEqual(DayStats.weightStats([], '3m', TODAY), { shown: [], start: null, change: null });
  assert.deepEqual(DayStats.weightStats([kg('2026-12-05', 80)], 'all', TODAY), { shown: [], start: null, change: null });
});

test('weightList: every weight, newest first, with the change from the one before it; the oldest has none', () => {
  const weights = [kg('2026-12-03', 82.6), kg('2026-12-04', 82.4), kg('2026-11-30', 82.9), kg('2026-12-01', 82.5)];
  assert.deepEqual(DayStats.weightList(weights), [
    { date: '2026-12-04', kg: 82.4, change: -0.2 },
    { date: '2026-12-03', kg: 82.6, change: 0.1 },
    { date: '2026-12-01', kg: 82.5, change: -0.4 },
    { date: '2026-11-30', kg: 82.9, change: null },
  ]);
  assert.deepEqual(weights[0], kg('2026-12-03', 82.6)); // the weights given are left alone
});

test('weightList: one weight has no change; no weights is an empty list', () => {
  assert.deepEqual(DayStats.weightList([kg(TODAY, 82.4)]), [{ date: TODAY, kg: 82.4, change: null }]);
  assert.deepEqual(DayStats.weightList([]), []);
});

test('newestWeight: the weight of the newest date, or null', () => {
  assert.deepEqual(DayStats.newestWeight([kg('2026-12-03', 82.6), kg('2026-12-04', 82.4), kg('2026-12-01', 82.5)]), kg('2026-12-04', 82.4));
  assert.equal(DayStats.newestWeight([]), null);
});

test('weightBefore: the weight logged last before a date, or null', () => {
  const weights = [kg('2026-12-03', 82.6), kg('2026-12-04', 82.4), kg('2026-11-30', 82.9), kg('2026-12-01', 82.5)];
  assert.deepEqual(DayStats.weightBefore(weights, '2026-12-04'), kg('2026-12-03', 82.6));
  assert.deepEqual(DayStats.weightBefore(weights, '2026-12-03'), kg('2026-12-01', 82.5));
  assert.deepEqual(DayStats.weightBefore(weights, '2026-12-10'), kg('2026-12-04', 82.4));
  assert.equal(DayStats.weightBefore(weights, '2026-11-30'), null);
  assert.equal(DayStats.weightBefore([], TODAY), null);
});
