import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Decide } = load('decide');
const { Nutrition } = load('nutrition');
const { FoodList } = load('foodList');
const { DayStats } = load('dayStats');
const { OPEN_OFFSET_PX, FULL_SWIPE, HALVES } = load('config');

/* ---- Test data: the example foods, recipes, meals and days of the plan ---- */

/** A food as the food list keeps it: kcal per 100 g, no piece size, unless `more` says otherwise. */
const food = (id, name, kcal, more = {}) => ({ id, name, per: 100, kcal, protein: 0, carbs: 0, fat: 0, unitGrams: 0, ...more });

const OATS = food('oats', 'Oats', 372);
const MILK = food('milk', 'Milk', 46);
const BANANA = food('banana', 'Banana', 89, { unitGrams: 120 });
const BREAD = food('bread', 'Bread, wholemeal', 240, { unitGrams: 35 });
const EGG = food('egg', 'Egg', 143, { protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55 });
const QUARK = food('quark', 'Quark', 60);
const PEANUT = food('peanut', 'Peanut butter', 620);
const OIL = food('oil', 'Olive oil', 8.8, { per: 1, fat: 1 });
const BEEF = food('beef', 'Minced beef', 220);
const BEANS = food('beans', 'Kidney beans', 105);
const TOMATOES = food('tomatoes', 'Tomatoes, tinned', 24);
const ONION = food('onion', 'Onion', 40, { unitGrams: 75 });
const CHICKEN = food('chicken', 'Chicken breast', 110);
const RICE = food('rice', 'Rice, dry', 352);
const BROCCOLI = food('broccoli', 'Broccoli', 34);
const FOODS = [OATS, MILK, BANANA, BREAD, EGG, QUARK, PEANUT, OIL, BEEF, BEANS, TOMATOES, ONION, CHICKEN, RICE, BROCCOLI];

/** An egg after its piece size was taken away. */
const EGG_NO_PIECE = { ...EGG, unitGrams: 0 };

const item = (foodId, amount, unit = 'g') => ({ foodId, amount, unit });
const CHILI = {
  id: 'chili', name: 'Chili con carne', portions: 4,
  items: [item('beef', 500), item('beans', 400), item('tomatoes', 800), item('onion', 2, 'x'), item('oil', 15)],
}; // 476 kcal a portion
const CHICKEN_RICE = {
  id: 'chickenRice', name: 'Chicken & rice', portions: 4,
  items: [item('chicken', 700), item('rice', 320), item('broccoli', 400), item('oil', 35)],
}; // 585 kcal a portion

const BREAKFAST = {
  id: 'breakfast', name: 'Breakfast oats',
  items: [
    { kind: 'food', id: 'oats', amount: 60, unit: 'g' },
    { kind: 'food', id: 'milk', amount: 250, unit: 'g' },
    { kind: 'food', id: 'banana', amount: 1, unit: 'x' },
    { kind: 'food', id: 'peanut', amount: 15, unit: 'g' },
  ],
};
const CHILI_WITH_BREAD = {
  id: 'chiliBread', name: 'Chili with bread',
  items: [{ kind: 'recipe', id: 'chili', amount: 1, unit: 'x' }, { kind: 'food', id: 'bread', amount: 2, unit: 'x' }],
};

/** Lines as they stand on the paper. */
const date = (id, iso) => ({ id, type: 'date', date: iso });
const text = (id, words) => ({ id, type: 'text', text: words });
/** A food line as logging writes it: `amount` grams ('g') or pieces ('x') of a food. */
const ate = (id, thing, amount, unit = 'g') => ({ id, ...Nutrition.foodLine(thing, amount, unit) });
/** A recipe line: `amount` portions. */
const had = (id, recipe, amount) => ({ id, ...Nutrition.recipeLine(recipe, FOODS, amount) });

/** The two days of screen 01: 1 579 kcal on 3/12, 445 kcal on 4/12. */
const PAPER = [
  date('d3', '2026-12-03'),
  ate('a', OATS, 60), ate('b', MILK, 250), had('c', CHILI, 1), had('e', CHICKEN_RICE, 1), ate('f', QUARK, 300),
  date('d4', '2026-12-04'),
  ate('g', OATS, 60), ate('h', MILK, 250), ate('i', BANANA, 120),
];

/** Who uses a food or recipe, as FoodList.usedIn gives it. */
const user = (kind, name) => ({ kind, item: { id: name, name } });

/** The numbers from `from` up to `to`, `step` apart. */
const steps = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/* ---- Keys ---- */

test('rowKey: Enter and space tap a row, Delete and Backspace remove it, other keys do nothing', () => {
  assert.equal(Decide.rowKey('Enter'), 'tap');
  assert.equal(Decide.rowKey(' '), 'tap');
  assert.equal(Decide.rowKey('Delete'), 'remove');
  assert.equal(Decide.rowKey('Backspace'), 'remove');
  assert.equal(Decide.rowKey('a'), null);
  assert.equal(Decide.rowKey('ArrowUp'), null);
});

test('arrowStep: arrow up is one back, arrow down one on, other keys none', () => {
  assert.equal(Decide.arrowStep('ArrowUp'), -1);
  assert.equal(Decide.arrowStep('ArrowDown'), 1);
  assert.equal(Decide.arrowStep('ArrowLeft'), 0);
  assert.equal(Decide.arrowStep('PageDown'), 0);
});

test('moveStep: only Alt with arrow up or down moves a row', () => {
  assert.equal(Decide.moveStep('ArrowUp', true), -1);
  assert.equal(Decide.moveStep('ArrowDown', true), 1);
  assert.equal(Decide.moveStep('ArrowUp', false), 0);
  assert.equal(Decide.moveStep('ArrowDown', false), 0);
  assert.equal(Decide.moveStep('Enter', true), 0);
});

test('fieldKey: Enter submits, Escape cancels, and nothing while a character is being put together', () => {
  assert.equal(Decide.fieldKey({ key: 'Enter', isComposing: false, keyCode: 13 }), 'submit');
  assert.equal(Decide.fieldKey({ key: 'Escape', isComposing: false, keyCode: 27 }), 'cancel');
  assert.equal(Decide.fieldKey({ key: 'a', isComposing: false, keyCode: 65 }), null);
  assert.equal(Decide.fieldKey({ key: 'Enter', isComposing: true, keyCode: 13 }), null);
  assert.equal(Decide.fieldKey({ key: 'Escape', isComposing: true, keyCode: 27 }), null);
  assert.equal(Decide.fieldKey({ key: 'Enter', isComposing: false, keyCode: 229 }), null);
});

test('sheetKey: Escape cancels the panel; Enter acts only on a wheel', () => {
  assert.equal(Decide.sheetKey('Escape', false), 'cancel');
  assert.equal(Decide.sheetKey('Escape', true), 'cancel');
  assert.equal(Decide.sheetKey('Enter', true), 'act');
  assert.equal(Decide.sheetKey('Enter', false), null);
  assert.equal(Decide.sheetKey('a', true), null);
});

test('wheelTarget: arrows one item, page keys five, Home and End the ends, never past them', () => {
  assert.equal(Decide.wheelTarget('ArrowDown', 3, 10), 4);
  assert.equal(Decide.wheelTarget('ArrowUp', 3, 10), 2);
  assert.equal(Decide.wheelTarget('PageDown', 3, 10), 8);
  assert.equal(Decide.wheelTarget('PageUp', 7, 10), 2);
  assert.equal(Decide.wheelTarget('ArrowUp', 0, 10), 0);
  assert.equal(Decide.wheelTarget('PageUp', 3, 10), 0);
  assert.equal(Decide.wheelTarget('ArrowDown', 9, 10), 9);
  assert.equal(Decide.wheelTarget('PageDown', 7, 10), 9);
  assert.equal(Decide.wheelTarget('Home', 7, 10), 0);
  assert.equal(Decide.wheelTarget('End', 2, 10), 9);
  assert.equal(Decide.wheelTarget('Enter', 2, 10), null);
  assert.equal(Decide.wheelTarget('a', 2, 10), null);
});

test('wheelTarget: the unit wheel of a recipe has one row, portion, and stays on it', () => {
  assert.equal(Decide.wheelTarget('ArrowDown', 0, 1), 0);
  assert.equal(Decide.wheelTarget('PageUp', 0, 1), 0);
  assert.equal(Decide.wheelTarget('End', 0, 1), 0);
});

test('listTarget: arrows move through the names; up from the first name is back in the field', () => {
  assert.equal(Decide.listTarget('ArrowDown', -1, 3), 0);
  assert.equal(Decide.listTarget('ArrowDown', 0, 3), 1);
  assert.equal(Decide.listTarget('ArrowUp', 2, 3), 1);
  assert.equal(Decide.listTarget('ArrowUp', 0, 3), -1);
  assert.equal(Decide.listTarget('ArrowUp', -1, 3), -1); // never above the field
  assert.equal(Decide.listTarget('ArrowDown', 2, 3), 2); // never past the last name
});

test('listTarget: nothing for other keys, or when there is no list', () => {
  assert.equal(Decide.listTarget('ArrowDown', -1, 0), null);
  assert.equal(Decide.listTarget('ArrowUp', 0, 0), null);
  assert.equal(Decide.listTarget('Enter', 1, 3), null);
  assert.equal(Decide.listTarget('ArrowLeft', 1, 3), null);
  assert.equal(Decide.listTarget('PageDown', 1, 3), null);
});

/* ---- Swiping a row sideways ---- */

test('swipeAxis: nothing in the first 8 px, then sideways is a swipe and the rest a scroll', () => {
  assert.equal(Decide.swipeAxis(5, 5), null);
  assert.equal(Decide.swipeAxis(-7.9, 0), null);
  assert.equal(Decide.swipeAxis(-8, 0), 'x');
  assert.equal(Decide.swipeAxis(0, 8), 'y');
  assert.equal(Decide.swipeAxis(20, -10), 'x');
  assert.equal(Decide.swipeAxis(-12, 10), 'y'); // not clearly sideways: 12 is not more than 1.2 × 10
  assert.equal(Decide.swipeAxis(-12.1, 10), 'x');
  assert.equal(Decide.swipeAxis(10, 10), 'y');
});

test('swipeEnd: far is remove, half the Delete button is open, less goes back', () => {
  const width = 400;
  assert.equal(Decide.swipeEnd(-(width * FULL_SWIPE + 1), width), 'remove');
  assert.equal(Decide.swipeEnd(-(width * FULL_SWIPE), width), 'open'); // exactly on the line: not yet
  assert.equal(Decide.swipeEnd(-(OPEN_OFFSET_PX / 2 + 1), width), 'open');
  assert.equal(Decide.swipeEnd(-(OPEN_OFFSET_PX / 2), width), 'back');
  assert.equal(Decide.swipeEnd(0, width), 'back');
});

/* ---- Dragging a row to another place ---- */

// Three rows of 44 px, then one of 88 px.
const GROUP = { tops: [100, 144, 188, 232], heights: [44, 44, 44, 88] };

test('dragReach: up to the top of the group and down to its bottom', () => {
  assert.deepEqual(Decide.dragReach({ ...GROUP, from: 0 }), [0, 176]);
  assert.deepEqual(Decide.dragReach({ ...GROUP, from: 1 }), [-44, 132]);
  assert.deepEqual(Decide.dragReach({ ...GROUP, from: 3 }), [-132, 0]);
});

test('placeAt: a row takes a place once its middle passes the middle of that place', () => {
  const d = { ...GROUP, from: 1 };
  assert.equal(Decide.placeAt(d, 0), 1);
  assert.equal(Decide.placeAt(d, 43), 1);
  assert.equal(Decide.placeAt(d, 44), 2);
  assert.equal(Decide.placeAt(d, 109), 2);
  assert.equal(Decide.placeAt(d, 110), 3); // the middle of the tall last row
  assert.equal(Decide.placeAt(d, -43), 1);
  assert.equal(Decide.placeAt(d, -44), 0);
  assert.equal(Decide.placeAt({ ...GROUP, from: 0 }, 176), 3);
  assert.equal(Decide.placeAt({ ...GROUP, from: 0 }, 0), 0);
  assert.equal(Decide.placeAt({ ...GROUP, from: 2 }, -44), 1); // right on the middle counts, going up too
  assert.equal(Decide.placeAt({ ...GROUP, from: 2 }, -43), 2);
  assert.equal(Decide.placeByMiddle(d, -44), 0); // the first place can be taken by the middle alone
  assert.equal(Decide.placeAt({ ...GROUP, from: 3 }, 0), 3);
});

test('placeAt: a tall row pushed all the way up is at the top, though its middle never passes the first row', () => {
  const tall = { ...GROUP, from: 3 }; // 88 px high, the others 44
  assert.equal(Decide.placeByMiddle(tall, -132), 1); // by its middle alone it would stop one short
  assert.equal(Decide.placeAt(tall, -132), 0);
  assert.equal(Decide.placeAt(tall, -131), 1);
  // And down: a tall first row among short ones.
  const down = { tops: [100, 188, 232], heights: [88, 44, 44], from: 0 };
  assert.equal(Decide.placeByMiddle(down, 88), 1);
  assert.equal(Decide.placeAt(down, 88), 2);
  assert.equal(Decide.placeAt(down, 87), 1);
});

test('shiftFor: the rows between where a row came from and where it hangs step aside, the rest stay', () => {
  // Row 1 dragged down to place 3: rows 2 and 3 move up.
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => Decide.shiftFor(i, 1, 3, 44)), [0, 0, -44, -44, 0]);
  // Row 3 dragged up to place 1: rows 1 and 2 move down.
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => Decide.shiftFor(i, 3, 1, 44)), [0, 44, 44, 0, 0]);
  // Not moved: nothing steps aside.
  assert.deepEqual([0, 1, 2].map((i) => Decide.shiftFor(i, 1, 1, 44)), [0, 0, 0]);
});

/* ---- Panels ---- */

test('sheetTyping: the wheels fold away when there are none, or while the field shows and has the focus', () => {
  const base = { open: true, wheels: 2, fieldShown: true, focused: false };
  assert.equal(Decide.sheetTyping(base), false);
  assert.equal(Decide.sheetTyping({ ...base, focused: true }), true);
  assert.equal(Decide.sheetTyping({ ...base, wheels: 0 }), true);
  assert.equal(Decide.sheetTyping({ ...base, wheels: 0, fieldShown: false }), true);
  assert.equal(Decide.sheetTyping({ ...base, fieldShown: false, focused: true }), false);
  assert.equal(Decide.sheetTyping({ ...base, open: false, wheels: 0, focused: true }), false);
});

test('firstFocus: the first wheel, unless typing; then the field that shows; else the button', () => {
  const none = { wheels: 0, typing: false, text: false, area: false };
  assert.equal(Decide.firstFocus({ ...none, wheels: 2, text: true }), 'wheel');
  assert.equal(Decide.firstFocus({ ...none, wheels: 2, typing: true, text: true }), 'text');
  assert.equal(Decide.firstFocus({ ...none, text: true, area: true }), 'text');
  assert.equal(Decide.firstFocus({ ...none, area: true }), 'area');
  assert.equal(Decide.firstFocus(none), 'action');
  assert.equal(Decide.firstFocus({ ...none, wheels: 2, typing: true }), 'action');
});

/* ---- The logging panel: finding ---- */

test('panelStep: the last logged with nothing typed, then typing; a picked food or recipe has wheels, a meal its lines', () => {
  assert.equal(Decide.panelStep({ picked: null, kind: 'food', typed: '' }), 'last');
  assert.equal(Decide.panelStep({ picked: null, kind: 'meal', typed: '' }), 'last');
  assert.equal(Decide.panelStep({ picked: null, kind: 'food', typed: 'br' }), 'typing');
  assert.equal(Decide.panelStep({ picked: BREAD, kind: 'food', typed: 'Bread, wholemeal' }), 'amount');
  assert.equal(Decide.panelStep({ picked: CHILI, kind: 'recipe', typed: '' }), 'amount');
  assert.equal(Decide.panelStep({ picked: BREAKFAST, kind: 'meal', typed: 'Breakfast oats' }), 'meal');
});

test('placeholder: the field asks for the kind that is chosen', () => {
  assert.equal(Decide.placeholder('food'), 'type a food');
  assert.equal(Decide.placeholder('recipe'), 'type a recipe');
  assert.equal(Decide.placeholder('meal'), 'type a meal');
});

test('listLabel: with nothing typed, the last logged, or that nothing is logged yet', () => {
  assert.equal(Decide.listLabel('food', '', 5), 'last logged');
  assert.equal(Decide.listLabel('meal', '', 1), 'last logged');
  assert.equal(Decide.listLabel('recipe', '', 0), 'nothing logged yet');
});

test('listLabel: while typing, how many match, or that none does', () => {
  assert.equal(Decide.listLabel('food', 'br', 3), '3 foods');
  assert.equal(Decide.listLabel('food', 'bre', 1), '1 food');
  assert.equal(Decide.listLabel('food', 'b', 12), '12 foods');
  assert.equal(Decide.listLabel('recipe', 'chi', 2), '2 recipes');
  assert.equal(Decide.listLabel('food', 'oatz', 0), 'no food called that');
  assert.equal(Decide.listLabel('meal', 'x', 0), 'no meal called that');
});

test('optionNote: with nothing typed, the amount a food or recipe was logged with last', () => {
  assert.equal(Decide.optionNote('food', '', { item: OATS, amount: 60, unit: 'g' }, FOODS), '60 g');
  assert.equal(Decide.optionNote('food', '', { item: EGG, amount: 2, unit: 'x' }, FOODS), '× 2');
  assert.equal(Decide.optionNote('recipe', '', { item: CHILI, amount: 1.5, unit: 'x' }, FOODS), '× 1½');
});

test('optionNote: while typing, what a food or recipe is worth: kcal per 100 g, or per portion', () => {
  assert.equal(Decide.optionNote('food', 'br', { item: BREAD }, FOODS), '240 kcal per 100 g');
  assert.equal(Decide.optionNote('food', 'ol', { item: OIL }, FOODS), '880 kcal per 100 g'); // typed per 1 g
  assert.equal(Decide.optionNote('recipe', 'chi', { item: CHILI }, FOODS), '476 kcal per portion');
  assert.equal(Decide.optionNote('recipe', 'chi', { item: { ...CHILI, portions: 1 } }, FOODS), '1 904 kcal per portion');
});

test('optionNote: a meal, typed or not, says how many lines it writes', () => {
  assert.equal(Decide.optionNote('meal', '', { item: BREAKFAST }, FOODS), '4 lines');
  assert.equal(Decide.optionNote('meal', 'bre', { item: BREAKFAST }, FOODS), '4 lines');
  assert.equal(Decide.optionNote('meal', 'chi', { item: { ...CHILI_WITH_BREAD, items: CHILI_WITH_BREAD.items.slice(1) } }, FOODS), '1 line');
});

test('writeLink: the typed words as a line of your own; nothing while nothing is typed', () => {
  assert.equal(Decide.writeLink('br'), 'write “br” as your own line');
  assert.equal(Decide.writeLink('dinner out'), 'write “dinner out” as your own line');
  assert.equal(Decide.writeLink(''), '');
});

/* ---- The logging panel: the wheels ---- */

test('UNIT_NAMES: how the unit wheel writes each unit', () => {
  assert.deepEqual(Decide.UNIT_NAMES, { g: 'g', '100g': '100 g', piece: 'piece', portion: 'portion' });
});

test('unitsFor: g and 100 g for every food, piece only with a piece size; a recipe only has portion', () => {
  assert.deepEqual(Decide.unitsFor('food', BREAD), ['g', '100g', 'piece']);
  assert.deepEqual(Decide.unitsFor('food', BREAD).map((unit) => Decide.UNIT_NAMES[unit]), ['g', '100 g', 'piece']);
  assert.deepEqual(Decide.unitsFor('food', MILK), ['g', '100g']);
  assert.deepEqual(Decide.unitsFor('food', { ...EGG, unitGrams: undefined }), ['g', '100g']);
  assert.deepEqual(Decide.unitsFor('recipe', CHILI), ['portion']);
});

test('scaledUnits: a line whose food or recipe is gone keeps only its own kind of amount', () => {
  assert.deepEqual(Decide.scaledUnits(ate('b', MILK, 250)), ['g', '100g']);
  assert.deepEqual(Decide.scaledUnits(ate('j', EGG, 2, 'x')), ['piece']);
  assert.deepEqual(Decide.scaledUnits(had('c', CHILI, 1)), ['portion']);
});

test('isScaled: only the amount can change when the food or recipe is gone, or its pieces have no size any more', () => {
  const eggs = ate('j', EGG, 2, 'x');
  assert.equal(Decide.isScaled(eggs, EGG), false);
  assert.equal(Decide.isScaled(eggs, EGG_NO_PIECE), true);
  assert.equal(Decide.isScaled(eggs, null), true);
  assert.equal(Decide.isScaled(ate('b', MILK, 250), null), true);
  assert.equal(Decide.isScaled(had('c', CHILI, 1), null), true);
  // Grams of a food without a piece size are fine, and a recipe is in portions, never in pieces.
  assert.equal(Decide.isScaled(ate('b', MILK, 250), MILK), false);
  assert.equal(Decide.isScaled(ate('k', EGG, 110), EGG_NO_PIECE), false);
  assert.equal(Decide.isScaled(had('c', CHILI, 1), CHILI), false);
});

test('amountsFor: grams go from one notch up to 999, a notch apart', () => {
  assert.deepEqual(Decide.amountsFor('g', 1, 60), steps(1, 999, 1));
  assert.deepEqual(Decide.amountsFor('g', 5, 60), steps(5, 995, 5));
});

test('amountsFor: 100 g, pieces and portions go from ½ to 20 in halves', () => {
  const halves = steps(0.5, 20, 0.5);
  assert.deepEqual(Decide.amountsFor('100g', 1, 2.5), halves);
  assert.deepEqual(Decide.amountsFor('piece', 5, 2), halves); // the gram notch plays no part
  assert.deepEqual(Decide.amountsFor('portion', 1, 0.5), halves);
  assert.deepEqual(Decide.amountsFor('portion', 1, 20), halves);
});

test('amountsFor: an amount that is not on the wheel gets a row of its own, in its place', () => {
  assert.deepEqual(Decide.amountsFor('g', 5, 8), [5, 8, ...steps(10, 995, 5)]); // 8 g while the notches are 5 g
  assert.deepEqual(Decide.amountsFor('g', 5, 1), [1, ...steps(5, 995, 5)]);
  assert.deepEqual(Decide.amountsFor('g', 1, 1234), [...steps(1, 999, 1), 1234]);
  assert.deepEqual(Decide.amountsFor('portion', 1, 1.25), [0.5, 1, 1.25, ...steps(1.5, 20, 0.5)]);
  assert.deepEqual(Decide.amountsFor('100g', 1, 20.5), [...steps(0.5, 20, 0.5), 20.5]);
  assert.deepEqual(HALVES, steps(0.5, 20, 0.5)); // the wheel itself is left as it was
});

test('wheelAmount: grams of 100 or more in steps of 50 show on 100 g, other grams on g', () => {
  assert.deepEqual(Decide.wheelAmount('food', ate('h', MILK, 250)), { unit: '100g', amount: 2.5 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 100, unit: 'g' }), { unit: '100g', amount: 1 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 150, unit: 'g' }), { unit: '100g', amount: 1.5 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 2000, unit: 'g' }), { unit: '100g', amount: 20 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 50, unit: 'g' }), { unit: 'g', amount: 50 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 120, unit: 'g' }), { unit: 'g', amount: 120 });
  assert.deepEqual(Decide.wheelAmount('food', ate('a', OATS, 60)), { unit: 'g', amount: 60 });
});

test('wheelAmount: a food in units shows in pieces, a recipe in portions', () => {
  assert.deepEqual(Decide.wheelAmount('food', ate('j', BREAD, 2, 'x')), { unit: 'piece', amount: 2 });
  assert.deepEqual(Decide.wheelAmount('food', { amount: 0.5, unit: 'x' }), { unit: 'piece', amount: 0.5 });
  assert.deepEqual(Decide.wheelAmount('recipe', had('c', CHILI, 1.5)), { unit: 'portion', amount: 1.5 });
});

test('startAmount: a food starts on the amount and unit of its newest line', () => {
  assert.deepEqual(Decide.startAmount('food', ate('h', MILK, 250), MILK), { unit: '100g', amount: 2.5 });
  assert.deepEqual(Decide.startAmount('food', ate('f', QUARK, 300), QUARK), { unit: '100g', amount: 3 });
  assert.deepEqual(Decide.startAmount('food', ate('a', OATS, 60), OATS), { unit: 'g', amount: 60 });
  assert.deepEqual(Decide.startAmount('food', ate('i', BANANA, 120), BANANA), { unit: 'g', amount: 120 });
  assert.deepEqual(Decide.startAmount('food', ate('j', BREAD, 2, 'x'), BREAD), { unit: 'piece', amount: 2 });
  assert.deepEqual(Decide.startAmount('food', FoodList.newest(PAPER, 'milk').line, MILK), { unit: '100g', amount: 2.5 });
});

test('startAmount: a food never logged starts on 1 × 100 g, and so do pieces of a food without a piece size', () => {
  assert.deepEqual(Decide.startAmount('food', null, BREAD), { unit: '100g', amount: 1 });
  assert.deepEqual(Decide.startAmount('food', ate('j', EGG, 2, 'x'), EGG_NO_PIECE), { unit: '100g', amount: 1 });
  assert.deepEqual(Decide.startAmount('food', ate('k', EGG, 60), EGG_NO_PIECE), { unit: 'g', amount: 60 });
});

test('startAmount: a recipe starts on the portions it was logged with last, or on 1 portion', () => {
  assert.deepEqual(Decide.startAmount('recipe', null, CHILI), { unit: 'portion', amount: 1 });
  assert.deepEqual(Decide.startAmount('recipe', had('c', CHILI, 2), CHILI), { unit: 'portion', amount: 2 });
  assert.deepEqual(Decide.startAmount('recipe', had('c', CHILI, 0.5), CHILI), { unit: 'portion', amount: 0.5 });
});

test('gramsOn: the grams of an amount on the wheels; a piece weighs its size, a portion counts as 0', () => {
  assert.equal(Decide.gramsOn(60, 'g', 35), 60);
  assert.equal(Decide.gramsOn(2.5, '100g', 35), 250);
  assert.equal(Decide.gramsOn(2, 'piece', 35), 70);
  assert.equal(Decide.gramsOn(0.5, 'piece', 55), 27.5);
  assert.equal(Decide.gramsOn(2, 'piece', 0), 0);
  assert.equal(Decide.gramsOn(2, 'piece', undefined), 0);
  assert.equal(Decide.gramsOn(1, 'portion', 0), 0);
});

test('convertAmount: turning the unit wheel keeps about the same amount of food', () => {
  assert.equal(Decide.convertAmount(250, 'g', '100g', 0, 1), 2.5);
  assert.equal(Decide.convertAmount(2.5, '100g', 'g', 0, 1), 250);
  assert.equal(Decide.convertAmount(2, 'piece', 'g', 35, 1), 70);
  assert.equal(Decide.convertAmount(70, 'g', 'piece', 35, 1), 2);
  assert.equal(Decide.convertAmount(40, 'g', '100g', 0, 1), 0.5);
  assert.equal(Decide.convertAmount(3, '100g', 'piece', 55, 1), 5.5); // 300 g is 5.45 eggs
  assert.equal(Decide.convertAmount(1.5, 'piece', '100g', 55, 1), 1); // 82.5 g
});

test('convertAmount: grams go to the nearest notch of the gram wheel', () => {
  assert.equal(Decide.convertAmount(2.5, '100g', 'g', 0, 5), 250);
  assert.equal(Decide.convertAmount(0.5, 'piece', 'g', 35, 1), 18); // 17.5 g, half up
  assert.equal(Decide.convertAmount(0.5, 'piece', 'g', 35, 5), 20);
  assert.equal(Decide.convertAmount(1, 'piece', 'g', 33, 5), 35);
  assert.equal(Decide.convertAmount(1, 'piece', 'g', 32, 5), 30);
});

test('convertAmount: never past the end of a wheel, and never nothing', () => {
  assert.equal(Decide.convertAmount(20, '100g', 'g', 0, 1), 999);
  assert.equal(Decide.convertAmount(20, '100g', 'g', 0, 5), 995);
  assert.equal(Decide.convertAmount(999, 'g', 'piece', 35, 1), 20);
  assert.equal(Decide.convertAmount(999, 'g', '100g', 0, 1), 10);
  assert.equal(Decide.convertAmount(10, 'g', '100g', 0, 1), 0.5);
  assert.equal(Decide.convertAmount(10, 'g', 'piece', 55, 1), 0.5);
  assert.equal(Decide.convertAmount(0.5, 'piece', 'g', 4, 5), 5); // 2 g on a wheel in steps of 5 g
});

test('toLine: 100 g is kept in grams; pieces and portions as units (x)', () => {
  assert.deepEqual(Decide.toLine('100g', 2.5), { amount: 250, unit: 'g' });
  assert.deepEqual(Decide.toLine('100g', 0.5), { amount: 50, unit: 'g' });
  assert.deepEqual(Decide.toLine('g', 60), { amount: 60, unit: 'g' });
  assert.deepEqual(Decide.toLine('piece', 2), { amount: 2, unit: 'x' });
  assert.deepEqual(Decide.toLine('portion', 1.5), { amount: 1.5, unit: 'x' });
});

test('amountWords: grams with g; pieces and portions in halves, with an s for more than one', () => {
  assert.equal(Decide.amountWords('g', 250), '250 g');
  assert.equal(Decide.amountWords('100g', 2.5), '250 g');
  assert.equal(Decide.amountWords('100g', 20), '2 000 g');
  assert.equal(Decide.amountWords('piece', 1), '1 piece');
  assert.equal(Decide.amountWords('piece', 2), '2 pieces');
  assert.equal(Decide.amountWords('piece', 0.5), '½ piece');
  assert.equal(Decide.amountWords('piece', 1.5), '1½ pieces');
  assert.equal(Decide.amountWords('portion', 1), '1 portion');
  assert.equal(Decide.amountWords('portion', 0.5), '½ portion');
  assert.equal(Decide.amountWords('portion', 20), '20 portions');
});

test('lineWords: the amount of a line as the wheels would show it', () => {
  assert.equal(Decide.lineWords(ate('h', MILK, 250)), '250 g');
  assert.equal(Decide.lineWords(ate('a', OATS, 60)), '60 g');
  assert.equal(Decide.lineWords(ate('j', BREAD, 2, 'x')), '2 pieces');
  assert.equal(Decide.lineWords(ate('k', EGG, 0.5, 'x')), '½ piece');
  assert.equal(Decide.lineWords(had('c', CHILI, 1)), '1 portion');
  assert.equal(Decide.lineWords(had('c', CHILI, 1.5)), '1½ portions');
});

test('actionLabel: the big button says what it is about to write', () => {
  assert.equal(Decide.actionLabel('Log', 'piece', 2, false), 'Log 2 pieces');
  assert.equal(Decide.actionLabel('Log', 'piece', 1, false), 'Log 1 piece');
  assert.equal(Decide.actionLabel('Log', 'piece', 0.5, false), 'Log ½ piece');
  assert.equal(Decide.actionLabel('Log', 'piece', 1.5, false), 'Log 1½ pieces');
  assert.equal(Decide.actionLabel('Log', 'g', 250, false), 'Log 250 g');
  assert.equal(Decide.actionLabel('Log', '100g', 2.5, false), 'Log 250 g');
  assert.equal(Decide.actionLabel('Log', 'portion', 1, false), 'Log 1 portion');
  assert.equal(Decide.actionLabel('Log', 'portion', 0.5, false), 'Log ½ portion');
  assert.equal(Decide.actionLabel('Log', 'portion', 1.5, false), 'Log 1½ portions');
  assert.equal(Decide.actionLabel('Add', 'g', 500, false), 'Add 500 g');
  assert.equal(Decide.actionLabel('Add', 'piece', 2, false), 'Add 2 pieces');
  assert.equal(Decide.actionLabel('Add', 'portion', 1, false), 'Add 1 portion');
  assert.equal(Decide.actionLabel('Save', '100g', 3, false), 'Save 300 g');
});

test('actionLabel: only the verb while nothing changed', () => {
  assert.equal(Decide.actionLabel('Save', '100g', 2.5, true), 'Save');
});

test('mealButton: how many lines a meal logs, or nothing to log with every line left out', () => {
  assert.equal(Decide.mealButton(4), 'Log all 4');
  assert.equal(Decide.mealButton(3), 'Log all 3');
  assert.equal(Decide.mealButton(2), 'Log all 2');
  assert.equal(Decide.mealButton(1), 'Log 1 line');
  assert.equal(Decide.mealButton(0), 'Nothing to log');
});

test('MEAL_CAPTION: what to do with the pencil lines of a meal', () => {
  assert.equal(Decide.MEAL_CAPTION, 'tap a pencil line to change its amount, or drag it left to leave it out');
});

test('caption: grams and 100 g say what the amount is worth', () => {
  const none = { oneKcal: 0, unitGrams: 0, was: null };
  assert.equal(Decide.caption({ ...none, unit: 'g', amount: 250, kcal: 115 }), '250 g is 115 kcal');
  assert.equal(Decide.caption({ ...none, unit: '100g', amount: 2.5, kcal: 115 }), '250 g is 115 kcal');
  assert.equal(Decide.caption({ ...none, unit: '100g', amount: 1, kcal: 46 }), '100 g is 46 kcal');
  // A food with a piece size, set in grams: nothing about pieces.
  assert.equal(Decide.caption({ ...none, unit: 'g', amount: 70, kcal: 168, unitGrams: 35 }), '70 g is 168 kcal');
  assert.equal(Decide.caption({ ...none, unit: '100g', amount: 3, kcal: 1056 }), '300 g is 1 056 kcal');
});

test('caption: in pieces, what one piece weighs and what the pieces are worth', () => {
  const bread = { oneKcal: 0, unitGrams: 35, was: null };
  assert.equal(Decide.caption({ ...bread, unit: 'piece', amount: 2, kcal: 168 }), 'one piece is 35 g · 2 pieces are 168 kcal');
  assert.equal(Decide.caption({ ...bread, unit: 'piece', amount: 1, kcal: 84 }), 'one piece is 35 g · 1 piece is 84 kcal');
  assert.equal(Decide.caption({ ...bread, unit: 'piece', amount: 0.5, kcal: 42 }), 'one piece is 35 g · ½ piece is 42 kcal');
  assert.equal(Decide.caption({ ...bread, unit: 'piece', amount: 1.5, kcal: 126 }), 'one piece is 35 g · 1½ pieces are 126 kcal');
});

test('caption: a recipe is logged in portions, and the caption says what one is worth', () => {
  const chili = { oneKcal: 476, unitGrams: 0, was: null };
  assert.equal(Decide.caption({ ...chili, unit: 'portion', amount: 1, kcal: 476 }), 'a recipe is logged in portions · one is 476 kcal');
  assert.equal(Decide.caption({ ...chili, unit: 'portion', amount: 2, kcal: 952 }), 'a recipe is logged in portions · one is 476 kcal');
  assert.equal(Decide.caption({ ...chili, unit: 'portion', amount: 1, kcal: 1904, oneKcal: 1904 }), 'a recipe is logged in portions · one is 1 904 kcal');
});

test('caption: a line being changed also says what it was', () => {
  const milk = ate('h', MILK, 250);
  assert.equal(Decide.caption({ unit: '100g', amount: 3, kcal: 138, oneKcal: 0, unitGrams: 0, was: milk }), '300 g is 138 kcal · was 250 g, 115 kcal');
  const bread = ate('j', BREAD, 2, 'x');
  assert.equal(
    Decide.caption({ unit: 'piece', amount: 3, kcal: 252, oneKcal: 0, unitGrams: 35, was: bread }),
    'one piece is 35 g · 3 pieces are 252 kcal · was 2 pieces, 168 kcal',
  );
  const chili = had('c', CHILI, 1);
  assert.equal(
    Decide.caption({ unit: 'portion', amount: 1.5, kcal: 714, oneKcal: 476, unitGrams: 0, was: chili }),
    'a recipe is logged in portions · one is 476 kcal · was 1 portion, 476 kcal',
  );
  const rice = ate('r', RICE, 300);
  assert.equal(Decide.caption({ unit: 'g', amount: 280, kcal: 986, oneKcal: 0, unitGrams: 0, was: rice }), '280 g is 986 kcal · was 300 g, 1 056 kcal');
});

test('amountCaption: a piece whose size is not known is left out', () => {
  // A line in pieces whose food is gone keeps its own numbers, but has no piece size.
  assert.equal(Decide.amountCaption('piece', 2, 157, 0), '2 pieces are 157 kcal');
  assert.equal(Decide.amountCaption('piece', 1, 79, 0), '1 piece is 79 kcal');
  assert.equal(Decide.amountCaption('piece', 2, 157, 55), 'one piece is 55 g · 2 pieces are 157 kcal');
  assert.equal(Decide.amountCaption('g', 250, 115, 35), '250 g is 115 kcal');
  assert.equal(Decide.amountCaption('100g', 2.5, 115, 35), '250 g is 115 kcal');
  assert.equal(Decide.amountCaption('g', 999, 3716, 0), '999 g is 3 716 kcal');
});

test('isChange: another food, another amount or another unit', () => {
  const milk = ate('h', MILK, 250);
  assert.equal(Decide.isChange(milk, 'milk', { amount: 250, unit: 'g' }), false);
  assert.equal(Decide.isChange(milk, 'oats', { amount: 250, unit: 'g' }), true);
  assert.equal(Decide.isChange(milk, 'milk', { amount: 300, unit: 'g' }), true);
  const bread = ate('j', BREAD, 2, 'x');
  assert.equal(Decide.isChange(bread, 'bread', { amount: 2, unit: 'g' }), true);
  assert.equal(Decide.isChange(bread, 'bread', { amount: 2, unit: 'x' }), false);
});

test('isUnchanged: Save would change nothing only while a line is being changed and the wheels show what it has', () => {
  const milk = ate('h', MILK, 250);
  assert.equal(Decide.isUnchanged(milk, Nutrition.foodLine(MILK, 250, 'g')), true);
  assert.equal(Decide.isUnchanged(milk, Nutrition.foodLine(MILK, 300, 'g')), false);
  assert.equal(Decide.isUnchanged(milk, Nutrition.foodLine(OATS, 250, 'g')), false);
  assert.equal(Decide.isUnchanged(null, Nutrition.foodLine(MILK, 250, 'g')), false); // a new line
  // An ingredient of a recipe, as its page opens it.
  const beef = Nutrition.foodLine(BEEF, 500, 'g');
  assert.equal(Decide.isUnchanged(beef, Nutrition.foodLine(BEEF, 500, 'g')), true);
});

test('changeStart: a line being changed starts on its own amount', () => {
  assert.deepEqual(Decide.changeStart('food', ate('h', MILK, 250), MILK, false), { unit: '100g', amount: 2.5 });
  assert.deepEqual(Decide.changeStart('food', ate('a', OATS, 60), OATS, false), { unit: 'g', amount: 60 });
  assert.deepEqual(Decide.changeStart('recipe', had('c', CHILI, 2), CHILI, false), { unit: 'portion', amount: 2 });
});

test('changeStart: a line that keeps its own numbers stays in its own unit; else pieces without a size start on 100 g', () => {
  const eggs = ate('j', EGG, 2, 'x');
  assert.deepEqual(Decide.changeStart('food', eggs, EGG_NO_PIECE, true), { unit: 'piece', amount: 2 });
  assert.deepEqual(Decide.changeStart('food', eggs, EGG_NO_PIECE, false), { unit: '100g', amount: 1 });
  assert.deepEqual(Decide.changeStart('food', eggs, null, true), { unit: 'piece', amount: 2 });
  assert.deepEqual(Decide.changeStart('food', ate('h', MILK, 250), null, true), { unit: '100g', amount: 2.5 });
  assert.deepEqual(Decide.changeStart('recipe', had('c', CHILI, 1.5), null, true), { unit: 'portion', amount: 1.5 });
});

test('keptAmount: another food keeps the amount when its unit is one of that food’s units, else its own start', () => {
  const start = { unit: '100g', amount: 1 };
  const pieces = { unit: 'piece', amount: 2 };
  assert.equal(Decide.keptAmount(null, ['g', '100g', 'piece'], start), start);
  assert.equal(Decide.keptAmount(pieces, ['g', '100g', 'piece'], start), pieces);
  assert.equal(Decide.keptAmount(pieces, ['g', '100g'], start), start);
  assert.equal(Decide.keptAmount({ unit: 'portion', amount: 1 }, ['g', '100g'], start), start);
  const grams = { unit: 'g', amount: 60 };
  assert.equal(Decide.keptAmount(grams, ['g', '100g'], start), grams);
});

/* ---- Where lines go ---- */

test('needsDateLine: logging writes today’s date first when the last day on the paper is not today', () => {
  assert.equal(Decide.needsDateLine(PAPER, '2026-12-04'), false);
  assert.equal(Decide.needsDateLine(PAPER, '2026-12-05'), true);
  assert.equal(Decide.needsDateLine([], '2026-12-04'), true);
  assert.equal(Decide.needsDateLine([ate('a', OATS, 60)], '2026-12-04'), true); // lines without a date above them
  assert.equal(Decide.needsDateLine([date('d3', '2026-12-03'), text('t', 'Bike')], '2026-12-04'), true);
});

test('needsDateLine: a date is never written twice, and a day just started for the past takes the lines', () => {
  const todayFirst = [date('d4', '2026-12-04'), ate('a', OATS, 60), date('d2', '2026-12-02'), ate('b', MILK, 250)];
  assert.equal(Decide.needsDateLine(todayFirst, '2026-12-04'), false);
  assert.equal(Decide.needsDateLine([...PAPER, date('d1', '2026-12-01')], '2026-12-05'), false);
  assert.equal(Decide.needsDateLine([date('d1', '2026-12-01')], '2026-12-04'), false);
});

test('needsDateLine: only a date line puts a date on the paper', () => {
  const stray = { ...text('t', 'weighed in'), date: '2026-12-04' };
  assert.equal(Decide.needsDateLine([date('d3', '2026-12-03'), stray], '2026-12-04'), true);
});

test('dateToWrite: today’s date when the last day is not today, else nothing', () => {
  assert.equal(Decide.dateToWrite(PAPER, '2026-12-05', null), '2026-12-05');
  assert.equal(Decide.dateToWrite(PAPER, '2026-12-04', null), null);
  assert.equal(Decide.dateToWrite(PAPER, '2026-12-04', 'd4'), null);
  assert.equal(Decide.dateToWrite([], '2026-12-04', null), '2026-12-04');
  assert.equal(Decide.dateToWrite([ate('a', OATS, 60)], '2026-12-04', null), '2026-12-04');
});

test('dateToWrite: lines go on under a day the panel logs under already, also when that day is not today', () => {
  // 1/12 was started for the past and the panel logged a line under it: the next line goes there too.
  const past = [...PAPER, date('d1', '2026-12-01'), ate('x', OATS, 60)];
  assert.equal(Decide.dateToWrite(past, '2026-12-05', 'd1'), null);
  assert.equal(Decide.dateToWrite(past, '2026-12-05', null), '2026-12-05');
  assert.equal(Decide.dateToWrite(past, '2026-12-05', 'd4'), '2026-12-05'); // not the last day any more
});

test('lastDateId: the id of the last date line on the paper', () => {
  assert.equal(Decide.lastDateId(PAPER), 'd4');
  assert.equal(Decide.lastDateId([date('d1', '2026-12-01')]), 'd1');
  assert.equal(Decide.lastDateId([date('d1', '2026-12-01'), ate('a', OATS, 60), date('d2', '2026-12-02'), text('t', 'Bike')]), 'd2');
  assert.equal(Decide.lastDateId([ate('a', OATS, 60)]), null);
  assert.equal(Decide.lastDateId([]), null);
});

test('dayKcalAfter: the total of the day new lines go into: only them under a new date, else the last day too', () => {
  assert.equal(Decide.dayKcalAfter(PAPER, null, 168), 613); // 445 + two slices of bread
  assert.equal(Decide.dayKcalAfter(PAPER, null, 476), 921); // 445 + a portion of chili
  assert.equal(Decide.dayKcalAfter(PAPER, '2026-12-05', 538), 538);
  assert.equal(Decide.dayKcalAfter([], '2026-12-04', 168), 168);
  assert.equal(Decide.dayKcalAfter([], null, 168), 168);
  assert.equal(Decide.dayKcalAfter([ate('a', OATS, 60)], null, 115), 338); // lines without a date above them
});

test('dayKcalWith: the total of a day while one of its lines is being changed', () => {
  assert.equal(Decide.dayKcalWith(PAPER, 'h', 138), 468); // milk from 250 g to 300 g
  assert.equal(Decide.dayKcalWith(PAPER, 'h', 115), 445);
  assert.equal(Decide.dayKcalWith(PAPER, 'a', 300), 1656); // a line of the first day
  assert.equal(Decide.dayKcalWith(PAPER, 'i', 0), 338); // the last line
  const undated = [ate('a', OATS, 60), ate('b', MILK, 250), date('d4', '2026-12-04'), ate('c', BANANA, 120)];
  assert.equal(Decide.dayKcalWith(undated, 'a', 0), 115); // the very first line, with no date above it
  assert.equal(Decide.dayKcalWith(undated, 'c', 214), 214);
});

test('dateButton: Log for a new date, Save for a changed one', () => {
  assert.equal(Decide.dateButton(null), 'Log');
  assert.equal(Decide.dateButton(date('d4', '2026-12-04')), 'Save');
});

test('dateAllowed: a date that another date line has is not written twice', () => {
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-02', null), true);
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-04', null), false);
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-03', null), false);
  assert.equal(Decide.dateAllowed([], '2026-12-04', null), true);
});

test('dateAllowed: a changed date may keep its own date, but not take another day’s', () => {
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-04', 'd4'), true);
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-04', 'd3'), false);
  assert.equal(Decide.dateAllowed(PAPER, '2026-12-01', 'd3'), true);
});

test('dateAllowed: only a date line has a date', () => {
  const stray = { ...text('t', 'weighed in'), date: '2026-12-02' };
  assert.equal(Decide.dateAllowed([...PAPER, stray], '2026-12-02', null), true);
});

test('loggedMessage: the toast after logging', () => {
  assert.equal(Decide.loggedMessage(1), 'Line logged');
  assert.equal(Decide.loggedMessage(2), '2 lines logged');
  assert.equal(Decide.loggedMessage(4), '4 lines logged');
});

test('textChanged: Save writes a line of your own once it says something, and something else', () => {
  assert.equal(Decide.textChanged('Bike', 'Bike ride'), true);
  assert.equal(Decide.textChanged('Bike', 'Bike'), false);
  assert.equal(Decide.textChanged('Bike', ''), false);
});

/* ---- The panel to pick a date ---- */

test('years: five years back until now, and wider for a written or shown year', () => {
  assert.deepEqual(Decide.years(2026, 2026, [], 5), [2021, 2022, 2023, 2024, 2025, 2026]);
  assert.deepEqual(Decide.years(2026, 2026, [2026, 2025], 5), [2021, 2022, 2023, 2024, 2025, 2026]);
  assert.equal(Decide.years(2026, 2026, [2019, 2025], 5)[0], 2019);
  assert.equal(Decide.years(2026, 2018, [2019], 5)[0], 2018);
  assert.equal(Decide.years(2026, 2027, [], 5).at(-1), 2027);
  assert.equal(Decide.years(2026, 2020, [], 5).at(-1), 2026);
});

test('validDate: no 31 November, and nothing after today', () => {
  assert.equal(Decide.validDate(2026, 11, 20, '2026-12-04'), '2026-11-20');
  assert.equal(Decide.validDate(2026, 11, 31, '2026-12-04'), '2026-11-30');
  assert.equal(Decide.validDate(2026, 2, 30, '2026-12-04'), '2026-02-28');
  assert.equal(Decide.validDate(2028, 2, 30, '2028-12-04'), '2028-02-29');
  assert.equal(Decide.validDate(2026, 12, 4, '2026-12-04'), '2026-12-04');
  assert.equal(Decide.validDate(2026, 12, 5, '2026-12-04'), '2026-12-04');
  assert.equal(Decide.validDate(2027, 1, 1, '2026-12-04'), '2026-12-04');
});

test('removal: a date line takes its whole day; the toast says what went', () => {
  assert.deepEqual(Decide.removal(date('d4', '2026-12-04')), { wholeDay: true, message: 'Day removed' });
  assert.deepEqual(Decide.removal(ate('g', OATS, 60)), { wholeDay: false, message: 'Line removed' });
  assert.deepEqual(Decide.removal(text('t', 'Bike')), { wholeDay: false, message: 'Line removed' });
  assert.deepEqual(Decide.removal(null), { wholeDay: false, message: 'Line removed' });
});

/* ---- The food list ---- */

test('removeBlocked: what holds a food or recipe, for the toast; null when nothing does', () => {
  assert.equal(Decide.removeBlocked('Olive oil', []), null);
  const meals = [CHILI_WITH_BREAD, BREAKFAST];
  assert.equal(Decide.removeBlocked('Chili con carne', FoodList.usedIn('chili', [CHILI], meals)), 'Chili con carne is in Chili with bread');
  assert.equal(Decide.removeBlocked('Olive oil', FoodList.usedIn('oil', [CHILI, CHICKEN_RICE], meals)), 'Olive oil is in Chicken & rice and Chili con carne');
});

test('removeBlocked: past two, the first one and how many more', () => {
  const three = [user('recipe', 'Bread pudding'), user('meal', 'Chili with bread'), user('meal', 'Lunch bread')];
  assert.equal(Decide.removeBlocked('Bread, wholemeal', three), 'Bread, wholemeal is in Bread pudding and 2 more');
  assert.equal(Decide.removeBlocked('Bread, wholemeal', [...three, user('meal', 'Toast')]), 'Bread, wholemeal is in Bread pudding and 3 more');
});

test('nameTaken: the toast for a name another one of that kind has', () => {
  assert.equal(Decide.nameTaken('recipe'), 'There is a recipe called that already');
  assert.equal(Decide.nameTaken('food'), 'There is a food called that already');
  assert.equal(Decide.nameTaken('meal'), 'There is a meal called that already');
});

test('nutrientText: kcal as a number, the others in grams, with up to three decimals', () => {
  assert.equal(Decide.nutrientText('kcal', 143), '143');
  assert.equal(Decide.nutrientText('protein', 12.5), '12.5 g');
  assert.equal(Decide.nutrientText('carbs', 0.7), '0.7 g');
  assert.equal(Decide.nutrientText('fat', 10), '10 g');
  assert.equal(Decide.nutrientText('kcal', 8.8), '8.8');
  assert.equal(Decide.nutrientText('protein', 0), '0 g');
  assert.equal(Decide.nutrientText('carbs', 0.047), '0.047 g'); // per 1 g
  assert.equal(Decide.nutrientText('kcal', 0.4655), '0.466');
});

test('per100Check: a number typed per 1 g shows what it is per 100 g; per 100 g shows nothing', () => {
  assert.equal(Decide.per100Check(8.8, 1), '880 / 100 g');
  assert.equal(Decide.per100Check(0, 1), '0 / 100 g');
  assert.equal(Decide.per100Check(1, 1), '100 / 100 g');
  assert.equal(Decide.per100Check(0.465, 1), '46.5 / 100 g');
  assert.equal(Decide.per100Check(143, 100), '');
  assert.equal(Decide.per100Check(0, 100), '');
});

test('pieceWords: one piece in grams and what it is worth, or none and grams only', () => {
  assert.deepEqual(Decide.pieceWords(EGG), { value: '55 g', note: '79 kcal' });
  assert.deepEqual(Decide.pieceWords(BREAD), { value: '35 g', note: '84 kcal' });
  assert.deepEqual(Decide.pieceWords({ ...OIL, unitGrams: 10 }), { value: '10 g', note: '88 kcal' }); // typed per 1 g
  assert.deepEqual(Decide.pieceWords(food('cake', 'Cake', 400, { unitGrams: 1500 })), { value: '1 500 g', note: '6 000 kcal' });
  assert.deepEqual(Decide.pieceWords(OIL), { value: 'none', note: 'grams only' });
  assert.deepEqual(Decide.pieceWords({ ...EGG, unitGrams: undefined }), { value: 'none', note: 'grams only' });
});

test('lostPiece: an item in pieces of a food that has no piece size any more', () => {
  assert.equal(Decide.lostPiece(item('egg', 2, 'x'), EGG_NO_PIECE), true);
  assert.equal(Decide.lostPiece(item('egg', 2, 'x'), { ...EGG, unitGrams: undefined }), true);
  assert.equal(Decide.lostPiece(item('egg', 2, 'x'), EGG), false);
  assert.equal(Decide.lostPiece(item('egg', 110, 'g'), EGG_NO_PIECE), false);
  assert.equal(Decide.lostPiece(BREAKFAST.items[2], BANANA), false);
});

test('recipeItem: an ingredient keeps the food, the amount and its unit', () => {
  assert.deepEqual(Decide.recipeItem(Nutrition.foodLine(BEEF, 500, 'g')), { foodId: 'beef', amount: 500, unit: 'g' });
  assert.deepEqual(Decide.recipeItem(Nutrition.foodLine(ONION, 2, 'x')), { foodId: 'onion', amount: 2, unit: 'x' });
});

test('mealItem: a food or recipe in a meal keeps its kind, its id, the amount and the unit', () => {
  assert.deepEqual(Decide.mealItem(Nutrition.foodLine(OATS, 60, 'g')), { kind: 'food', id: 'oats', amount: 60, unit: 'g' });
  assert.deepEqual(Decide.mealItem(Nutrition.foodLine(BANANA, 1, 'x')), { kind: 'food', id: 'banana', amount: 1, unit: 'x' });
  assert.deepEqual(Decide.mealItem(Nutrition.recipeLine(CHILI, FOODS, 1)), { kind: 'recipe', id: 'chili', amount: 1, unit: 'x' });
});

test('mealCount: how many lines logging a meal writes, or that it is empty', () => {
  assert.equal(Decide.mealCount(4), 'logged as 4 lines');
  assert.equal(Decide.mealCount(1), 'logged as 1 line');
  assert.equal(Decide.mealCount(0), 'nothing in it yet');
});

test('staysNote: why a food that is used can not be removed, by the first one that uses it', () => {
  const lunch = { id: 'lunch', name: 'Lunch bread', items: [{ kind: 'food', id: 'egg', amount: 1, unit: 'x' }] };
  assert.equal(Decide.staysNote([user('recipe', 'Chili con carne')]), 'used in a recipe, so it stays');
  assert.equal(Decide.staysNote(FoodList.usedIn('egg', [], [lunch])), 'used in a meal, so it stays');
  assert.equal(Decide.staysNote([user('meal', 'Breakfast oats'), user('recipe', 'Porridge')]), 'used in a meal, so it stays');
});

test('rename: nothing or the same name changes nothing; a taken name is refused', () => {
  assert.equal(Decide.rename('', 'Oats', false), 'close');
  assert.equal(Decide.rename('Oats', 'Oats', false), 'close');
  assert.equal(Decide.rename('Oats', 'Oats', true), 'close');
  assert.equal(Decide.rename('Milk', 'Oats', true), 'refuse');
  assert.equal(Decide.rename('Rolled oats', 'Oats', false), 'rename');
});

test('nutrientInput: a typed number, rounded to three decimals per 1 g and to one per 100 g', () => {
  assert.deepEqual(Decide.nutrientInput('kcal', '8.8', 1), { value: 8.8 });
  assert.deepEqual(Decide.nutrientInput('kcal', '8,8', 1), { value: 8.8 }); // a decimal comma
  assert.deepEqual(Decide.nutrientInput('carbs', '0.0466', 1), { value: 0.047 });
  assert.deepEqual(Decide.nutrientInput('kcal', '9.0004', 1), { value: 9 });
  assert.deepEqual(Decide.nutrientInput('kcal', '143.25', 100), { value: 143.3 });
  assert.deepEqual(Decide.nutrientInput('protein', ' 12.5 ', 100), { value: 12.5 });
  assert.deepEqual(Decide.nutrientInput('fat', '0', 100), { value: 0 });
  assert.deepEqual(Decide.nutrientInput('kcal', '900', 100), { value: 900 });
});

test('nutrientInput: more than 100 g can hold, a negative number or no number is refused, saying what is allowed', () => {
  assert.deepEqual(Decide.nutrientInput('kcal', '9.01', 1), { error: 'kcal is 0 to 900 per 100 g' });
  assert.deepEqual(Decide.nutrientInput('kcal', '901', 100), { error: 'kcal is 0 to 900 per 100 g' });
  assert.deepEqual(Decide.nutrientInput('protein', '100.1', 100), { error: 'protein is 0 to 100 g per 100 g' });
  assert.deepEqual(Decide.nutrientInput('fat', '-1', 100), { error: 'fat is 0 to 100 g per 100 g' });
  assert.deepEqual(Decide.nutrientInput('carbs', 'abc', 100), { error: 'carbs is 0 to 100 g per 100 g' });
  assert.deepEqual(Decide.nutrientInput('carbs', '', 1), { error: 'carbs is 0 to 100 g per 100 g' });
});

test('pieceInput: what one piece weighs, in whole grams; empty or 0 takes the piece size away', () => {
  assert.deepEqual(Decide.pieceInput('55'), { value: 55 });
  assert.deepEqual(Decide.pieceInput(' 35 '), { value: 35 });
  assert.deepEqual(Decide.pieceInput('55.5'), { value: 56 });
  assert.deepEqual(Decide.pieceInput('55,4'), { value: 55 });
  assert.deepEqual(Decide.pieceInput('2000'), { value: 2000 });
  assert.deepEqual(Decide.pieceInput(120), { value: 120 });
  assert.deepEqual(Decide.pieceInput('0'), { value: 0 });
  assert.deepEqual(Decide.pieceInput(''), { value: 0 });
  assert.deepEqual(Decide.pieceInput('   '), { value: 0 });
});

test('pieceInput: more than 2 000 g, a negative number or no number is refused', () => {
  const refused = { error: 'One piece is 1 to 2 000 g' };
  assert.deepEqual(Decide.pieceInput('2001'), refused);
  assert.deepEqual(Decide.pieceInput('2000.5'), refused); // whole grams: 2 001
  assert.deepEqual(Decide.pieceInput('-5'), refused);
  assert.deepEqual(Decide.pieceInput('one egg'), refused);
});

/* ---- One day ---- */

test('leftOrOver: what is left of the goal, or how far over it', () => {
  assert.deepEqual(Decide.leftOrOver(1579, 2200), { label: 'left', value: 621 });
  assert.deepEqual(Decide.leftOrOver(2200, 2200), { label: 'left', value: 0 });
  assert.deepEqual(Decide.leftOrOver(2450, 2200), { label: 'over', value: 250 });
  assert.deepEqual(Decide.leftOrOver(0, 2200), { label: 'left', value: 2200 });
});

test('barFill: eaten against the goal, never more than full', () => {
  assert.equal(Math.round(Decide.barFill(1579, 2200) * 100), 72);
  assert.equal(Decide.barFill(1100, 2200), 0.5);
  assert.equal(Decide.barFill(0, 2200), 0);
  assert.equal(Decide.barFill(2200, 2200), 1);
  assert.equal(Decide.barFill(3000, 2200), 1);
});

/* ---- Weight ---- */

test('weightWheels: the kg and tenths wheels start on a weight, or on 75.0 before the first one', () => {
  assert.deepEqual(Decide.weightWheels(82.4), { whole: 82, tenth: 4 });
  assert.deepEqual(Decide.weightWheels(82.6), { whole: 82, tenth: 6 });
  assert.deepEqual(Decide.weightWheels(80), { whole: 80, tenth: 0 });
  assert.deepEqual(Decide.weightWheels(null), { whole: 75, tenth: 0 });
  assert.deepEqual(Decide.weightWheels(82.96), { whole: 83, tenth: 0 }); // the nearest tenth
});

test('weightWheels: a weight outside 30 to 250 kg starts at that end of the kg wheel', () => {
  assert.deepEqual(Decide.weightWheels(25.4), { whole: 30, tenth: 4 });
  assert.deepEqual(Decide.weightWheels(30), { whole: 30, tenth: 0 });
  assert.deepEqual(Decide.weightWheels(250.9), { whole: 250, tenth: 9 });
  assert.deepEqual(Decide.weightWheels(260.3), { whole: 250, tenth: 3 });
});

test('weightButton: Log a new weight, Save one for a date that has a weight', () => {
  assert.equal(Decide.weightButton(false, 82.4), 'Log 82.4 kg');
  assert.equal(Decide.weightButton(true, 82.4), 'Save 82.4 kg');
  assert.equal(Decide.weightButton(false, 75), 'Log 75.0 kg');
});

test('weightCaption: the date being logged and, when there is one, the weight before it', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 4, 12) }); // a date of this year is written without its year
  const weights = [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-03', kg: 82.6 }, { date: '2026-12-04', kg: 82.4 }];
  const before = (date) => DayStats.weightBefore(weights, date);
  assert.equal(Decide.weightCaption('2026-12-04', '2026-12-04', before('2026-12-04')), 'for today, 4/12 · last time 82.6 kg, on 3/12');
  assert.equal(Decide.weightCaption('2026-12-03', '2026-12-04', before('2026-12-03')), 'for 3/12 · last time 82.5 kg, on 1/12');
  assert.equal(Decide.weightCaption('2026-12-04', '2026-12-04', null), 'for today, 4/12');
  assert.equal(Decide.weightCaption('2026-12-01', '2026-12-04', before('2026-12-01')), 'for 1/12');
  assert.equal(Decide.weightCaption('2026-01-02', '2026-12-04', { date: '2025-12-30', kg: 83 }), 'for 2/1 · last time 83.0 kg, on 30/12/25');
});

test('weightNote: the change since the first weight of the last three months; nothing with fewer than two', () => {
  const weights = [{ date: '2026-09-01', kg: 85.8 }, { date: '2026-11-01', kg: 83.9 }, { date: '2026-12-04', kg: 82.4 }];
  assert.equal(Decide.weightNote(DayStats.weightStats(weights, '3m', '2026-12-04')), '−3.4 since 1 sep');
  assert.equal(Decide.weightNote(DayStats.weightStats(weights.slice(2), '3m', '2026-12-04')), '');
  assert.equal(Decide.weightNote({ start: { date: '2026-11-01', kg: 82 }, change: 0.5 }), '+0.5 since 1 nov');
  assert.equal(Decide.weightNote({ start: { date: '2026-11-01', kg: 82 }, change: 0 }), '0.0 since 1 nov');
});

/* ---- Settings ---- */

test('goalStep: the daily goal goes 50 kcal down or up, never under 1 000 or over 5 000', () => {
  assert.equal(Decide.goalStep(2200, 1), 2250);
  assert.equal(Decide.goalStep(2200, -1), 2150);
  assert.equal(Decide.goalStep(1050, -1), 1000);
  assert.equal(Decide.goalStep(1000, -1), 1000);
  assert.equal(Decide.goalStep(4950, 1), 5000);
  assert.equal(Decide.goalStep(5000, 1), 5000);
});

/* ---- Screens ---- */

const VIEWS = ['notebook', 'day', 'foodList', 'foods', 'food', 'recipe', 'meal', 'stats', 'weight', 'settings'];
/** As the app answers it: a food, recipe or meal is there when its id is 'here'; the page of a day needs a date. */
const exists = (next) => (['food', 'recipe', 'meal'].includes(next.view) ? next.id === 'here' : next.view !== 'day' || !!next.date);

test('screenFor: a screen that is there shows, as it was asked for', () => {
  const asked = [{ view: 'notebook' }, { view: 'settings' }, { view: 'foods' }, { view: 'weight' }, { view: 'food', id: 'here' }, { view: 'day', date: '2026-12-03' }];
  for (const next of asked) assert.equal(Decide.screenFor(next, VIEWS, exists), next);
});

test('screenFor: nothing, or a screen the app does not have, is the notebook', () => {
  assert.deepEqual(Decide.screenFor(null, VIEWS, exists), { view: 'notebook' });
  assert.deepEqual(Decide.screenFor({ view: 'machines' }, VIEWS, () => true), { view: 'notebook' });
});

test('screenFor: when what a page is for is not there, the page above it', () => {
  assert.deepEqual(Decide.screenFor({ view: 'food', id: 'gone' }, VIEWS, exists), { view: 'foods' });
  assert.deepEqual(Decide.screenFor({ view: 'recipe', id: 'gone' }, VIEWS, exists), { view: 'foodList' });
  assert.deepEqual(Decide.screenFor({ view: 'meal', id: 'gone' }, VIEWS, exists), { view: 'foodList' });
  assert.deepEqual(Decide.screenFor({ view: 'day' }, VIEWS, exists), { view: 'notebook' });
  assert.deepEqual(Decide.screenFor({ view: 'weight' }, VIEWS, () => false), { view: 'stats' });
  assert.deepEqual(Decide.screenFor({ view: 'foods' }, VIEWS, () => false), { view: 'foodList' });
});

test('parentOf: where the back arrow of a page goes; a tab has none', () => {
  assert.equal(Decide.parentOf('food'), 'foods');
  assert.equal(Decide.parentOf('foods'), 'foodList');
  assert.equal(Decide.parentOf('recipe'), 'foodList');
  assert.equal(Decide.parentOf('meal'), 'foodList');
  assert.equal(Decide.parentOf('day'), 'notebook');
  assert.equal(Decide.parentOf('weight'), 'stats');
  for (const tab of ['notebook', 'foodList', 'stats', 'settings']) assert.equal(Decide.parentOf(tab), null);
});

test('tabOf: the four tabs are screens of their own; a page below one has no tab', () => {
  for (const tab of ['notebook', 'foodList', 'stats', 'settings']) assert.equal(Decide.tabOf(tab), tab);
  for (const page of ['day', 'foods', 'food', 'recipe', 'meal', 'weight', 'toString']) assert.equal(Decide.tabOf(page), null);
});

test('canGoBack: only on a screen that was opened from another one, and never on the notebook', () => {
  assert.equal(Decide.canGoBack({ view: 'food', id: 'egg' }, 'food'), true);
  assert.equal(Decide.canGoBack({ view: 'settings' }, 'settings'), true);
  assert.equal(Decide.canGoBack({ view: 'foods' }, 'food'), false);
  assert.equal(Decide.canGoBack(null, 'food'), false);
  assert.equal(Decide.canGoBack({ view: 'notebook' }, 'notebook'), false);
});

test('ofType: the line when it is of that type', () => {
  const line = ate('a', OATS, 60);
  assert.equal(Decide.ofType(line, 'food'), line);
  assert.equal(Decide.ofType(line, 'date'), null);
  assert.equal(Decide.ofType(null, 'food'), null);
  assert.equal(Decide.ofType(undefined, 'food'), null);
});
