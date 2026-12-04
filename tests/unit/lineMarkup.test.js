import { test, mock, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { LineMarkup } = load('lineMarkup');
const { BLANK_ROW } = load('config');

// A date is written without its year when it is in this year: these tests run on Friday 4 December 2026.
before(() => mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 4, 12, 0).getTime() }));
after(() => mock.timers.reset());

const NBSP = '\u00a0'; // the no-break space between thousands

/** A food line as the notebook stores it. */
function foodLine(id, name, amount, unit, kcal, source = 'food') {
  return { id, type: 'food', source, sourceId: `${source}-${name}`, name, amount, unit, kcal, protein: 0, carbs: 0, fat: 0 };
}

// The two days of screen 01, line for line.
const thursday = [
  { id: 'd1', type: 'date', date: '2026-12-03' },
  foodLine('l1', 'Oats', 60, 'g', 223),
  foodLine('l2', 'Milk', 250, 'g', 115),
  foodLine('l3', 'Chili con carne', 1, 'x', 476, 'recipe'),
  foodLine('l4', 'Chicken & rice', 1, 'x', 585, 'recipe'),
  foodLine('l5', 'Quark', 300, 'g', 180),
];
const friday = [
  { id: 'd2', type: 'date', date: '2026-12-04' },
  foodLine('l6', 'Oats', 60, 'g', 223),
  foodLine('l7', 'Milk', 250, 'g', 115),
  foodLine('l8', 'Banana', 120, 'g', 107),
];
const oats = thursday[1];

const rows = (lines) => lines.map((line) => LineMarkup.row(line)).join('');

/** What some HTML says: the tags left out, one space between the parts. */
const words = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();

/** A page as it reads, one entry per ruled line: each row, each total, and '' for a skipped line. */
const reading = (html) =>
  [...html.matchAll(/<div class="row-content">(.*?)<\/div>|<button class="total-row"[^>]*>(.*?)<\/button>|<div class="blank"/g)]
    .map(([, row, total]) => words(row ?? total ?? ''));

/* ---- Lines ---- */

test('content: a date is the day/month and the Dutch day; the year only when it is not this year', () => {
  assert.equal(LineMarkup.content({ id: 'd', type: 'date', date: '2026-12-04' }), '<span>4/12</span><span>vr</span>');
  assert.equal(LineMarkup.content({ id: 'd', type: 'date', date: '2025-11-18' }), '<span>18/11/25</span><span>di</span>');
});

test('content: a text line is its words, escaped', () => {
  assert.equal(LineMarkup.content({ id: 't', type: 'text', text: 'lunch <out> & about' }), 'lunch &lt;out&gt; &amp; about');
});

test('content: a food line is its name and amount in pen, the kcal on the right', () => {
  assert.equal(LineMarkup.content(oats), '<span class="name">Oats</span><span class="nums">60 g</span><span class="mark">223</span>');
  assert.equal(LineMarkup.content(oats), LineMarkup.foodContent(oats));
});

test('foodContent: grams, or the times sign for pieces and portions', () => {
  assert.equal(LineMarkup.foodContent(foodLine('a', 'Egg', 2, 'x', 157)), '<span class="name">Egg</span><span class="nums">× 2</span><span class="mark">157</span>');
  assert.equal(LineMarkup.foodContent(foodLine('b', 'Chili con carne', 1.5, 'x', 714, 'recipe')),
    '<span class="name">Chili con carne</span><span class="nums">× 1½</span><span class="mark">714</span>');
});

test('foodContent: thousands split, and the name escaped', () => {
  assert.equal(LineMarkup.foodContent(foodLine('c', 'Rice & <beans>', 1250, 'g', 4400)),
    `<span class="name">Rice &amp; &lt;beans&gt;</span><span class="nums">1${NBSP}250 g</span><span class="mark">4${NBSP}400</span>`);
});

/* ---- Rows ---- */

test('row: a line you can tap and drag, with its id and a Delete button', () => {
  assert.equal(LineMarkup.row(oats),
    '<div class="row row--food" role="listitem" tabindex="0" data-key="l1">' +
    `<div class="row-content">${LineMarkup.content(oats)}</div>` +
    '<button class="row-delete" type="button" tabindex="-1" aria-label="Delete line"><span>Delete</span></button>' +
    '</div>');
});

test('row: Delete on a date removes the day; on any other row, the line', () => {
  assert.equal(LineMarkup.row(friday[0]),
    '<div class="row row--date" role="listitem" tabindex="0" data-key="d2"><div class="row-content"><span>4/12</span><span>vr</span></div>' +
    '<button class="row-delete" type="button" tabindex="-1" aria-label="Delete day"><span>Delete</span></button></div>');
  assert.match(LineMarkup.row({ id: 't1', type: 'text', text: 'fasting' }), /^<div class="row row--text" .*aria-label="Delete line"/);
});

test('row: in pencil while it is not logged yet', () => {
  assert.match(LineMarkup.row(oats, true), /<div class="row-content is-pencil">/);
  assert.match(LineMarkup.row(oats, false), /<div class="row-content">/);
  assert.match(LineMarkup.row(oats), /<div class="row-content">/);
});

test('row: the id is escaped', () => {
  assert.match(LineMarkup.row({ ...oats, id: 'a"b' }), /data-key="a&quot;b"/);
});

/* ---- Totals ---- */

test('totalText: the kcal of the day, of the goal', () => {
  assert.equal(LineMarkup.totalText(1579, 2200), `1${NBSP}579 of 2${NBSP}200 kcal`);
  assert.equal(LineMarkup.totalText(445, 1800), `445 of 1${NBSP}800 kcal`);
  assert.equal(LineMarkup.totalText(0, 1000), `0 of 1${NBSP}000 kcal`);
});

test('totalRow: the total under a day, a button that opens that day', () => {
  assert.equal(LineMarkup.totalRow('2026-12-03', 1579, 2200),
    '<div class="total-line" role="listitem">' +
    '<button class="total-row" type="button" data-day="2026-12-03"><span>total</span>' +
    `<span class="mark">1${NBSP}579 of 2${NBSP}200 kcal</span></button></div>`);
});

test('totalRow: lines above the first date have no day to open', () => {
  assert.match(LineMarkup.totalRow(null, 223, 2200), /<button class="total-row" type="button" data-day="">/);
  assert.match(LineMarkup.totalRow(undefined, 223, 2200), /data-day=""/);
});

/* ---- Lines not logged yet ---- */

test('newDay: the date line a new day starts with, in pencil and bold', () => {
  assert.equal(LineMarkup.newDay('2026-12-04', false), '<div class="row-content is-pencil is-bold" role="listitem"><span>4/12</span><span>vr</span></div>');
});

test('newDay: after a skipped line when the paper has lines', () => {
  assert.equal(LineMarkup.newDay('2026-12-04', true), BLANK_ROW + LineMarkup.newDay('2026-12-04', false));
});

test('newDay: no new day, nothing', () => {
  assert.equal(LineMarkup.newDay(null, true), '');
  assert.equal(LineMarkup.newDay('', false), '');
});

test('previewTotal: like the total of a day, but not a button', () => {
  assert.equal(LineMarkup.previewTotal(613, 2200), `<div class="total-row"><span>total</span><span class="mark">613 of 2${NBSP}200 kcal</span></div>`);
});

/* ---- The page ---- */

test('page: the two days of screen 01, each with its total, a skipped line before the second', () => {
  assert.deepEqual(reading(LineMarkup.page([...thursday, ...friday], 2200)), [
    '3/12 do', 'Oats 60 g 223', 'Milk 250 g 115', 'Chili con carne × 1 476', 'Chicken & rice × 1 585', 'Quark 300 g 180', 'total 1 579 of 2 200 kcal',
    '',
    '4/12 vr', 'Oats 60 g 223', 'Milk 250 g 115', 'Banana 120 g 107', 'total 445 of 2 200 kcal',
  ]);
});

test('page: nothing but the rows, the totals and the skipped line', () => {
  assert.equal(LineMarkup.page([...thursday, ...friday], 2200),
    rows(thursday) + LineMarkup.totalRow('2026-12-03', 1579, 2200) + BLANK_ROW + rows(friday) + LineMarkup.totalRow('2026-12-04', 445, 2200));
});

test('page: a day without a food line has no total', () => {
  const fasting = [{ id: 'd1', type: 'date', date: '2026-12-03' }, { id: 't1', type: 'text', text: 'fasting' }];
  assert.equal(LineMarkup.page([...fasting, ...friday], 2200), rows(fasting) + BLANK_ROW + rows(friday) + LineMarkup.totalRow('2026-12-04', 445, 2200));
  assert.equal(LineMarkup.page(fasting.slice(0, 1), 2200), LineMarkup.row(fasting[0]));
});

test('page: lines above the first date are a part of their own, with a total that opens no day', () => {
  const apple = foodLine('l0', 'Apple', 150, 'g', 78);
  assert.equal(LineMarkup.page([apple, ...friday], 2200),
    LineMarkup.row(apple) + LineMarkup.totalRow(null, 78, 2200) + BLANK_ROW + rows(friday) + LineMarkup.totalRow('2026-12-04', 445, 2200));
});

test('page: a date written twice is two parts, each adding up its own lines', () => {
  const again = [{ id: 'd3', type: 'date', date: '2026-12-04' }, foodLine('l9', 'Quark', 300, 'g', 180)];
  assert.deepEqual(reading(LineMarkup.page([...friday, ...again], 1800)), [
    '4/12 vr', 'Oats 60 g 223', 'Milk 250 g 115', 'Banana 120 g 107', 'total 445 of 1 800 kcal', '', '4/12 vr', 'Quark 300 g 180', 'total 180 of 1 800 kcal',
  ]);
});

test('page: no lines, nothing', () => {
  assert.equal(LineMarkup.page([], 2200), '');
});

test('block: one part of the paper, after a skipped line unless it is the first', () => {
  const part = { start: 6, end: 10, date: '2026-12-04', kcal: 445, foods: 3 };
  assert.equal(LineMarkup.block(friday, part, 2200), BLANK_ROW + rows(friday) + LineMarkup.totalRow('2026-12-04', 445, 2200));
  assert.equal(LineMarkup.block(friday, { ...part, start: 0 }, 2200), rows(friday) + LineMarkup.totalRow('2026-12-04', 445, 2200));
  assert.equal(LineMarkup.block(friday.slice(0, 1), { start: 1, end: 2, date: '2026-12-04', kcal: 0, foods: 0 }, 2200), BLANK_ROW + LineMarkup.row(friday[0]));
});

/* ---- The list of the logging panel ---- */

test('option: a name to pick, the typed letters in bold, a note on the right', () => {
  assert.equal(LineMarkup.option({ id: 'f3', name: 'Bread, wholemeal', note: '240 kcal per 100 g' }, 'br', 0),
    '<div class="sheet-option" role="option" id="option-0" tabindex="-1" aria-selected="false" data-pick="f3">' +
    '<span class="option-name"><b>Br</b>ead, wholemeal</span><span class="option-note">240 kcal per 100 g</span></div>');
  assert.match(LineMarkup.option({ id: 'f4', name: 'Broccoli', note: '34 kcal per 100 g' }, 'br', 2), /^<div [^>]*id="option-2"/);
});

test('option: the id and the note are escaped', () => {
  const html = LineMarkup.option({ id: 'f"1', name: 'Oats', note: '<5 & more>' }, '', 0);
  assert.match(html, /data-pick="f&quot;1"/);
  assert.match(html, /<span class="option-name">Oats<\/span><span class="option-note">&lt;5 &amp; more&gt;<\/span>/);
});

test('boldName: the start of each word that a typed word matches is bold', () => {
  assert.equal(LineMarkup.boldName('Bread, wholemeal', 'br'), '<b>Br</b>ead, wholemeal');
  assert.equal(LineMarkup.boldName('Broccoli', 'br'), '<b>Br</b>occoli');
  assert.equal(LineMarkup.boldName('Chicken breast', 'br'), 'Chicken <b>br</b>east');
  assert.equal(LineMarkup.boldName('Chicken breast', 'chi br'), '<b>Chi</b>cken <b>br</b>east');
  assert.equal(LineMarkup.boldName('Bread, wholemeal', 'b w'), '<b>B</b>read, <b>w</b>holemeal');
});

test('boldName: capitals and accents do not count, and the name keeps its own', () => {
  assert.equal(LineMarkup.boldName('Crème fraîche', 'CREME'), '<b>Crème</b> fraîche');
  assert.equal(LineMarkup.boldName('crème fraîche', 'Fr'), 'crème <b>fr</b>aîche');
});

test('boldName: an accent written as a letter and a mark is joined to its letter, so the bold part stays whole', () => {
  assert.equal(LineMarkup.boldName('Cre\u0300me frai\u0302che', 'creme'), '<b>Cr\u00e8me</b> fra\u00eeche');
});

test('boldName: words split at spaces, commas, hyphens, slashes and ampersands', () => {
  assert.equal(LineMarkup.boldName('Rice,dry', 'dr'), 'Rice,<b>dr</b>y');
  assert.equal(LineMarkup.boldName('Crème-fraîche', 'fr'), 'Crème-<b>fr</b>aîche');
  assert.equal(LineMarkup.boldName('Salt/pepper', 'pe'), 'Salt/<b>pe</b>pper');
  assert.equal(LineMarkup.boldName('Mac&cheese', 'ch'), 'Mac&amp;<b>ch</b>eese');
  assert.equal(LineMarkup.boldName('Tomatoes,  tinned', 'ti'), 'Tomatoes,  <b>ti</b>nned');
});

test('boldName: what does not start a word stays plain', () => {
  assert.equal(LineMarkup.boldName('Bread, wholemeal', 'read'), 'Bread, wholemeal');
  assert.equal(LineMarkup.boldName('Bread, wholemeal', ''), 'Bread, wholemeal');
});

test('boldName: the longest typed word that a word starts with', () => {
  assert.equal(LineMarkup.boldName('Bread', 'b bre'), '<b>Bre</b>ad');
  assert.equal(LineMarkup.boldName('Bread', 'bre b'), '<b>Bre</b>ad');
});

test('boldName: the name is escaped, also in the bold part', () => {
  assert.equal(LineMarkup.boldName('Ben & Jerry\'s', 'je'), 'Ben &amp; <b>Je</b>rry&#39;s');
  assert.equal(LineMarkup.boldName('\'t Hoekje', '\'t'), '<b>&#39;t</b> Hoekje');
});

test('boldPart: one word, with the longest typed word it starts with in bold', () => {
  assert.equal(LineMarkup.boldPart('Bread', ['br']), '<b>Br</b>ead');
  assert.equal(LineMarkup.boldPart('Bread', ['b', 'bre']), '<b>Bre</b>ad');
  assert.equal(LineMarkup.boldPart('Bread', ['ch', 'b']), '<b>B</b>read');
  assert.equal(LineMarkup.boldPart('Bread', ['ch']), 'Bread');
  assert.equal(LineMarkup.boldPart('Bread', []), 'Bread');
  assert.equal(LineMarkup.boldPart(', ', ['br']), ', ');
  assert.equal(LineMarkup.boldPart('&', ['b']), '&amp;');
});
