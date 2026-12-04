import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { ChartMath } = load('chartMath');

/* ---- kcal per day ---- */

test('barChart: five lines of 500 kcal above zero, labelled top line first', () => {
  const chart = ChartMath.barChart([1579, 445], 2200);
  assert.equal(chart.rows, 5);
  assert.deepEqual(chart.labels, [
    { row: 0, value: 2500 }, { row: 1, value: 2000 }, { row: 2, value: 1500 }, { row: 3, value: 1000 }, { row: 4, value: 500 },
  ]);
});

test('barChart: the goal and each bar in lines above zero', () => {
  const chart = ChartMath.barChart([1579, 445, 2500, 0], 2200);
  assert.equal(chart.goal, 4.4);
  assert.deepEqual(chart.bars, [3.158, 0.89, 5, 0]);
});

test('barChart: more lines when a day is above 2 500 kcal', () => {
  const chart = ChartMath.barChart([1800, 3100], 2200);
  assert.equal(chart.rows, 7);
  assert.deepEqual(chart.labels.map((label) => label.value), [3500, 3000, 2500, 2000, 1500, 1000, 500]);
  assert.deepEqual(chart.labels.map((label) => label.row), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(chart.bars, [3.6, 6.2]);
});

test('barChart: more lines when the goal is above 2 500 kcal', () => {
  const chart = ChartMath.barChart([1800], 3200);
  assert.equal(chart.rows, 7);
  assert.equal(chart.labels[0].value, 3500);
  assert.equal(chart.goal, 6.4);
});

test('barChart: a day exactly on the top line still fits; one kcal more takes a line more', () => {
  assert.equal(ChartMath.barChart([2500], 2200).rows, 5);
  assert.equal(ChartMath.barChart([2501], 2200).rows, 6);
  assert.equal(ChartMath.barChart([1200], 2500).rows, 5);
  assert.equal(ChartMath.barChart([1200], 2550).rows, 6);
});

test('barChart: low days and a low goal still get five lines', () => {
  const chart = ChartMath.barChart([200, 350], 1000);
  assert.equal(chart.rows, 5);
  assert.equal(chart.labels.length, 5);
  assert.equal(chart.labels[0].value, 2500);
});

test('barChart: a month without days still draws the goal on five lines', () => {
  assert.deepEqual(ChartMath.barChart([], 2200), {
    rows: 5,
    labels: [{ row: 0, value: 2500 }, { row: 1, value: 2000 }, { row: 2, value: 1500 }, { row: 3, value: 1000 }, { row: 4, value: 500 }],
    goal: 4.4,
    bars: [],
  });
});

test('barPositions: the bars share the width evenly, with half a bar between two', () => {
  assert.deepEqual(ChartMath.barPositions(3, 60, 360), [{ x: 60, width: 75 }, { x: 172.5, width: 75 }, { x: 285, width: 75 }]);
  assert.deepEqual(ChartMath.barPositions(2, 0, 100), [{ x: 0, width: 40 }, { x: 60, width: 40 }]);
});

test('barPositions: a bar for every day of the month, the last one ending at the right edge, in pixels with two decimals', () => {
  const slots = ChartMath.barPositions(30, 60, 350);
  assert.equal(slots.length, 30);
  assert.deepEqual(slots.slice(0, 3), [{ x: 60, width: 6.52 }, { x: 69.78, width: 6.52 }, { x: 79.55, width: 6.52 }]);
  assert.deepEqual(slots.at(-1), { x: 343.48, width: 6.52 });
});

test('barPositions: one bar takes the whole width; no bars, no positions', () => {
  assert.deepEqual(ChartMath.barPositions(1, 60, 350), [{ x: 60, width: 290 }]);
  assert.deepEqual(ChartMath.barPositions(0, 60, 350), []);
});

/* ---- Weight ---- */

test('KG_PER_LINE: 1 kg a line first, then wider steps up to 50 kg', () => {
  assert.deepEqual(ChartMath.KG_PER_LINE, [1, 2, 5, 10, 20, 50]);
});

test('scale: one kg a line, from the whole kg at or above the highest weight down to the whole kg at or under the lowest', () => {
  assert.deepEqual(ChartMath.scale([85.8, 84.1, 82.4], 12), { top: 86, perLine: 1, rows: 5 });
  assert.deepEqual(ChartMath.scale([82, 86], 12), { top: 86, perLine: 1, rows: 5 });
});

test('scale: at least four lines', () => {
  assert.deepEqual(ChartMath.scale([82.4, 82.6, 82.5], 12), { top: 83, perLine: 1, rows: 4 });
  assert.deepEqual(ChartMath.scale([82.4], 12), { top: 83, perLine: 1, rows: 4 });
  assert.deepEqual(ChartMath.scale([82], 12), { top: 82, perLine: 1, rows: 4 });
});

test('scale: a range wider than the lines allow takes more kg a line', () => {
  // 70.5 to 82.4 kg is 70 to 83 at 1 kg a line: 14 lines. At 2 kg a line it is 70 to 84: 8 lines.
  assert.deepEqual(ChartMath.scale([70.5, 82.4], 12), { top: 84, perLine: 2, rows: 8 });
  assert.deepEqual(ChartMath.scale([60, 82.4], 12), { top: 85, perLine: 5, rows: 6 });
  assert.deepEqual(ChartMath.scale([82.4, 130], 12), { top: 130, perLine: 5, rows: 11 });
  assert.deepEqual(ChartMath.scale([62.4, 130], 12), { top: 130, perLine: 10, rows: 8 });
  assert.deepEqual(ChartMath.scale([30, 200], 12), { top: 200, perLine: 20, rows: 10 });
  assert.deepEqual(ChartMath.scale([30, 250.9], 12), { top: 300, perLine: 50, rows: 7 }); // every weight the wheels allow
});

test('scale: exactly as many lines as allowed still fits', () => {
  assert.deepEqual(ChartMath.scale([71, 82], 12), { top: 82, perLine: 1, rows: 12 });
  assert.deepEqual(ChartMath.scale([70.9, 82], 12), { top: 82, perLine: 2, rows: 7 });
});

test('scale: when not even 50 kg a line fits, it takes 50 kg a line', () => {
  assert.deepEqual(ChartMath.scale([30, 250], 3), { top: 250, perLine: 50, rows: 6 });
});

test('scaleBy: the top line and the lines down to the lowest weight, at a given kg a line', () => {
  assert.deepEqual(ChartMath.scaleBy([85.8, 82.4], 1), { top: 86, perLine: 1, rows: 5 });
  assert.deepEqual(ChartMath.scaleBy([85.8, 82.4], 2), { top: 86, perLine: 2, rows: 3 });
  assert.deepEqual(ChartMath.scaleBy([82.4, 85.8], 5), { top: 90, perLine: 5, rows: 3 });
  assert.deepEqual(ChartMath.scaleBy([82], 5), { top: 85, perLine: 5, rows: 2 });
  assert.deepEqual(ChartMath.scaleBy([80], 5), { top: 80, perLine: 5, rows: 1 });
});

test('axisValues: the kg of each ruled line, top line first', () => {
  assert.deepEqual(ChartMath.axisValues({ top: 86, perLine: 1, rows: 5 }), [
    { row: 0, value: 86 }, { row: 1, value: 85 }, { row: 2, value: 84 }, { row: 3, value: 83 }, { row: 4, value: 82 },
  ]);
  assert.deepEqual(ChartMath.axisValues({ top: 90, perLine: 5, rows: 4 }), [
    { row: 0, value: 90 }, { row: 1, value: 85 }, { row: 2, value: 80 }, { row: 3, value: 75 },
  ]);
});

const box = { left: 50, right: 250, firstLineY: 36.5, lineHeight: 44, from: '2026-12-01', to: '2026-12-05' };

test('pointPositions: left to right by date, from the first date at the left to the last at the right', () => {
  const scale = { top: 86, perLine: 1, rows: 5 };
  const points = [{ date: '2026-12-01', kg: 86 }, { date: '2026-12-02', kg: 85 }, { date: '2026-12-04', kg: 82.4 }, { date: '2026-12-05', kg: 82 }];
  assert.deepEqual(ChartMath.pointPositions(points, scale, box), [{ x: 50, y: 36.5 }, { x: 100, y: 80.5 }, { x: 200, y: 194.9 }, { x: 250, y: 212.5 }]);
});

test('pointPositions: a weight on a ruled line sits exactly on it, also at more kg a line', () => {
  const scale = { top: 90, perLine: 5, rows: 4 };
  const points = [{ date: '2026-12-01', kg: 90 }, { date: '2026-12-03', kg: 85 }, { date: '2026-12-05', kg: 82.5 }];
  assert.deepEqual(ChartMath.pointPositions(points, scale, box), [{ x: 50, y: 36.5 }, { x: 150, y: 80.5 }, { x: 250, y: 102.5 }]);
});

test('pointPositions: days are counted whole, across a month and in pixels with two decimals', () => {
  const scale = { top: 83, perLine: 1, rows: 4 };
  const across = { left: 0, right: 100, firstLineY: 10, lineHeight: 40, from: '2026-11-30', to: '2026-12-03' };
  assert.deepEqual(ChartMath.pointPositions([{ date: '2026-12-01', kg: 82.4 }], scale, across), [{ x: 33.33, y: 34 }]);
});

test('pointPositions: when the first date is today, every point is at the right', () => {
  const oneDay = { ...box, from: '2026-12-04', to: '2026-12-04' };
  assert.deepEqual(ChartMath.pointPositions([{ date: '2026-12-04', kg: 82.4 }], { top: 83, perLine: 1, rows: 4 }, oneDay), [{ x: 250, y: 62.9 }]);
});

test('pointPositions: no points, no positions', () => {
  assert.deepEqual(ChartMath.pointPositions([], { top: 83, perLine: 1, rows: 4 }, box), []);
});
