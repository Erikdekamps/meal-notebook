import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './load.js';

const config = load('config');
const { Calendar } = load('calendar');

test('storage keys never change: people already have data saved under them', () => {
  // A new key would make the app start empty and leave the saved notebook and settings behind on the phone.
  // Change one only together with a migration.
  assert.equal(config.STORAGE_KEY, 'meal-notebook.v1');
  assert.equal(config.PREFS_KEY, 'meal-notebook.prefs.v1');
});

test('day names: Dutch, Sunday first, the way Date counts the days', () => {
  assert.deepEqual(config.DAY_NAMES, ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']);
  // The week of Monday 30 November 2026.
  const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
  assert.deepEqual(week.map((date) => Calendar.dayName(date)), ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']);
});

test('month names: Dutch, in full and short', () => {
  assert.deepEqual(config.MONTH_NAMES, [
    'januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december',
  ]);
  assert.deepEqual(config.MONTH_SHORT, ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']);
  config.MONTH_SHORT.forEach((short, i) => assert.equal(short[0], config.MONTH_NAMES[i][0], `${short} is short for ${config.MONTH_NAMES[i]}`));
});

test('tabs: notebook, food list, statistics and settings, in that order', () => {
  assert.deepEqual(config.TABS, ['notebook', 'foodList', 'stats', 'settings']);
});

test('the logging panel has three kinds: food, recipe and meal', () => {
  assert.deepEqual(config.KINDS, ['food', 'recipe', 'meal']);
});

test('nutrients: kcal, protein, carbs and fat, each with its most in 100 g', () => {
  assert.deepEqual(config.NUTRIENTS, ['kcal', 'protein', 'carbs', 'fat']);
  assert.deepEqual(config.NUTRIENT_MAX, { kcal: 900, protein: 100, carbs: 100, fat: 100 });
  assert.deepEqual(Object.keys(config.NUTRIENT_MAX), config.NUTRIENTS);
});

test('one piece weighs at most 2 000 g; the gram wheel ends at 999', () => {
  assert.equal(config.PIECE_MAX, 2000);
  assert.equal(config.GRAMS_MAX, 999);
});

test('halves: ½ to 20 in steps of ½, for 100 g, pieces and portions', () => {
  assert.equal(config.HALVES.length, 40);
  assert.equal(config.HALVES[0], 0.5);
  assert.equal(config.HALVES.at(-1), 20);
  config.HALVES.forEach((half, i) => assert.equal(half, (i + 1) / 2));
  assert.equal(config.PORTIONS_MAX, 20);
  assert.ok(config.HALVES.includes(config.PORTIONS_MAX));
});

test('the weight wheels: whole kg from 30 to 250 and tenths 0 to 9, starting on 75', () => {
  assert.equal(config.KG_WHOLE.length, 221);
  assert.equal(config.KG_WHOLE[0], 30);
  assert.equal(config.KG_WHOLE.at(-1), 250);
  assert.deepEqual(config.TENTHS, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(config.WEIGHT_START, 75);
  assert.ok(config.KG_WHOLE.includes(config.WEIGHT_START));
});

test('daily goals: 1 000 to 5 000 kcal in steps of 50', () => {
  assert.equal(config.GOALS.length, 81);
  assert.equal(config.GOALS[0], 1000);
  assert.equal(config.GOALS[1], 1050);
  assert.equal(config.GOALS.at(-1), 5000);
});

test('the gram wheel goes by 1 or 5 g; text is small, normal or large', () => {
  assert.deepEqual(config.GRAM_STEPS, [1, 5]);
  assert.deepEqual(config.TEXT_SIZES, ['small', 'normal', 'large']);
});

test('settings start on normal text, a goal of 2 200 kcal, macros shown and grams one at a time', () => {
  assert.deepEqual(config.DEFAULT_PREFS, { textSize: 'normal', goalKcal: 2200, showMacros: true, gramStep: 1 });
  assert.ok(config.TEXT_SIZES.includes(config.DEFAULT_PREFS.textSize));
  assert.ok(config.GOALS.includes(config.DEFAULT_PREFS.goalKcal));
  assert.ok(config.GRAM_STEPS.includes(config.DEFAULT_PREFS.gramStep));
});

test('finding shows five names and looks back 60 days', () => {
  assert.equal(config.FIND_SIZE, 5);
  assert.equal(config.FIND_DAYS, 60);
});

test('charts: 500 kcal a line, at least 5 lines of kcal and 4 of weight; ranges of 3 months, a year and all', () => {
  assert.equal(config.KCAL_PER_LINE, 500);
  assert.equal(config.BAR_LINES, 5);
  assert.equal(config.WEIGHT_LINES, 4);
  assert.deepEqual(config.WEIGHT_RANGES, { '3m': 3, year: 12, all: null });
});

test('the year wheel of a date goes back five years', () => {
  assert.equal(config.YEARS_BACK, 5);
});

test('pixel sizes match the stylesheet', () => {
  const css = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const token = (name) => Number(css.match(new RegExp(`--${name}: (\\d+)px;`))[1]);
  assert.equal(config.WHEEL_ITEM_PX, token('wheel-item'));
  assert.equal(config.WHEEL_ITEM_PX, 36);
  assert.equal(config.RULE_INSET_PX, token('rule-inset'));
  assert.equal(config.RULE_INSET_PX, 20);
});

test('an open row slides past the whole Delete button and the edge of the rules', () => {
  assert.equal(config.DELETE_WIDTH_PX, 96);
  assert.equal(config.OPEN_OFFSET_PX, config.DELETE_WIDTH_PX + config.RULE_INSET_PX);
  assert.ok(config.FULL_SWIPE > 0.5 && config.FULL_SWIPE < 1, 'a full swipe is more than half the row');
});

test('undo stays 5 seconds; a line is picked up after holding it a little under half a second', () => {
  assert.equal(config.UNDO_MS, 5000);
  assert.equal(config.HOLD_MS, 450);
});

test('a blank row: an empty ruled line that screen readers skip', () => {
  assert.equal(config.BLANK_ROW, '<div class="blank" aria-hidden="true"></div>');
});

/** The attributes of the single <svg> element in `markup`. */
function svgAttributes(markup) {
  const match = markup.match(/^<svg ([^>]*)>([\s\S]*)<\/svg>$/);
  assert.ok(match, `one svg element: ${markup}`);
  const attrs = Object.fromEntries([...match[1].matchAll(/([a-z-]+)="([^"]*)"/gi)].map((m) => [m[1], m[2]]));
  return { attrs, body: match[2] };
}

test('svg: an icon of the given size that takes the text colour and is hidden from screen readers', () => {
  const { attrs, body } = svgAttributes(config.svg(16, 22, 2, '<path d="M1 1"/>'));
  assert.deepEqual(attrs, {
    width: '16', height: '22', viewBox: '0 0 16 22', fill: 'none', stroke: 'currentColor', 'stroke-width': '2',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  });
  assert.equal(body, '<path d="M1 1"/>');
});

test('Icons: a chevron, drawn, decorative, with a viewBox that matches its size', () => {
  assert.deepEqual(Object.keys(config.Icons), ['chevron']);
  const { attrs, body } = svgAttributes(config.Icons.chevron);
  assert.equal(attrs.width, '12');
  assert.equal(attrs.height, '22');
  assert.equal(attrs.viewBox, '0 0 12 22');
  assert.equal(attrs['stroke-width'], '2.5');
  assert.equal(attrs['aria-hidden'], 'true');
  assert.equal(body, '<path d="M2 3l8 8-8 8"/>');
});
