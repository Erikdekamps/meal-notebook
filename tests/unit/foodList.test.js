import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { FoodList } = load('foodList');

/* ---- A small food list, as in the example set ---- */

const NAMES = [
  'Apple', 'Banana', 'Bread, wholemeal', 'Broccoli', 'Cheese', 'Chicken breast', 'Egg', 'Kidney beans', 'Milk', 'Minced beef',
  'Oats', 'Olive oil', 'Onion', 'Peanut butter', 'Quark', 'Rice, dry', 'Tomatoes, tinned', 'Cucumber', 'Crème fraîche',
];
const FOODS = NAMES.map((name, i) => ({ id: `f${i + 1}`, name }));
const food = (name) => FOODS.find((f) => f.name === name);
const names = (items) => items.map((item) => item.name);

const chili = { id: 'r1', name: 'Chili con carne', items: [{ foodId: food('Minced beef').id }, { foodId: food('Olive oil').id }, { foodId: food('Onion').id }] };
const chickenRice = { id: 'r2', name: 'Chicken & rice', items: [{ foodId: food('Chicken breast').id }, { foodId: food('Olive oil').id }] };
const soup = { id: 'r3', name: 'Soup', items: [] };
const RECIPES = [chili, chickenRice, soup];

const item = (kind, thing) => ({ kind, id: thing.id, amount: 1, unit: 'x' });
const meal = (id, name, items, lastLoggedAt = null, timesLogged = 0) => ({ id, name, items, lastLoggedAt, timesLogged });
const breakfast = meal('m1', 'Breakfast oats', [item('food', food('Oats')), item('food', food('Milk')), item('food', food('Banana'))], '2026-12-04T07:30:00.000Z', 12);
const chiliWithBread = meal('m2', 'Chili with bread', [item('recipe', chili), item('food', food('Bread, wholemeal'))], '2026-12-02T18:00:00.000Z', 3);
const lunch = meal('m3', 'Lunch bread', [item('food', food('Bread, wholemeal')), item('food', food('Cheese')), item('food', food('Egg'))]);
const nothingYet = meal('m4', 'Nothing yet', [], '2026-12-03T12:00:00.000Z', 1);
const MEALS = [breakfast, chiliWithBread, lunch, nothingYet];

let lineCount = 0;
const dateLine = (date) => ({ id: `d${++lineCount}`, type: 'date', date });
const textLine = (text) => ({ id: `t${++lineCount}`, type: 'text', text });
const ate = (thing, amount, unit, source = 'food') => ({ id: `l${++lineCount}`, type: 'food', source, sourceId: thing.id, name: thing.name, amount, unit, kcal: 100 });
const cooked = (recipe, amount) => ate(recipe, amount, 'x', 'recipe');

// Three days, as on screens 01 and 02: eggs on 2/12, then the two example days.
const LINES = [
  dateLine('2026-12-02'), ate(food('Egg'), 2, 'x'),
  dateLine('2026-12-03'), ate(food('Oats'), 60, 'g'), ate(food('Milk'), 250, 'g'), cooked(chili, 1), cooked(chickenRice, 1), ate(food('Quark'), 300, 'g'),
  dateLine('2026-12-04'), ate(food('Oats'), 60, 'g'), ate(food('Milk'), 250, 'g'), ate(food('Banana'), 120, 'g'),
];
const DATA = { foods: FOODS, recipes: RECIPES, meals: MEALS, lines: LINES };

/* ---- Sorting ---- */

test('compare: -1, 0 or 1, for sorting', () => {
  assert.equal(FoodList.compare('2026-12-03', '2026-12-04'), -1);
  assert.equal(FoodList.compare('2026-12-04', '2026-12-03'), 1);
  assert.equal(FoodList.compare('2026-12-04', '2026-12-04'), 0);
  assert.equal(FoodList.compare(1, 2), -1);
  assert.equal(FoodList.compare(2, 1), 1);
});

test('byName: A to Z; upper and lower case, and accents, are alike', () => {
  assert.ok(FoodList.byName({ name: 'apple' }, { name: 'Banana' }) < 0);
  assert.ok(FoodList.byName({ name: 'Banana' }, { name: 'apple' }) > 0);
  assert.equal(FoodList.byName({ name: 'Egg' }, { name: 'egg' }), 0);
  assert.equal(FoodList.byName({ name: 'Creme' }, { name: 'Crème' }), 0);
});

test('sortAZ: a new list, A to Z, whatever the case; the list given is left alone', () => {
  const items = [{ name: 'banana' }, { name: 'Oats' }, { name: 'apple' }, { name: 'Bread' }];
  assert.deepEqual(names(FoodList.sortAZ(items)), ['apple', 'banana', 'Bread', 'Oats']);
  assert.deepEqual(names(items), ['banana', 'Oats', 'apple', 'Bread']);
  assert.deepEqual(FoodList.sortAZ([]), []);
});

test('sortAZ: names that differ only in case keep their order', () => {
  assert.deepEqual(names(FoodList.sortAZ([{ name: 'Egg' }, { name: 'egg' }])), ['Egg', 'egg']);
  assert.deepEqual(names(FoodList.sortAZ([{ name: 'egg' }, { name: 'Egg' }])), ['egg', 'Egg']);
});

test('nameTaken: another item has the name already, ignoring case and extra spaces', () => {
  assert.equal(FoodList.nameTaken(FOODS, 'Oats'), true);
  assert.equal(FoodList.nameTaken(FOODS, '  bread,   WHOLEMEAL '), true);
  assert.equal(FoodList.nameTaken(FOODS, 'Porridge'), false);
  assert.equal(FoodList.nameTaken([], 'Oats'), false);
});

test('nameTaken: an item does not take its own name, so it can keep it', () => {
  const oats = food('Oats');
  assert.equal(FoodList.nameTaken(FOODS, 'oats', oats.id), false);
  assert.equal(FoodList.nameTaken(FOODS, 'Milk', oats.id), true);
  assert.equal(FoodList.nameTaken(FOODS, 'Porridge', oats.id), false);
  assert.equal(FoodList.nameTaken([oats, { id: 'f99', name: 'OATS' }], 'Oats', oats.id), true);
});

/* ---- Finding by typed letters ---- */

test('plain: lower case, no accents, every run of spaces, commas, hyphens, slashes and ampersands one space', () => {
  assert.equal(FoodList.plain('Crème-fraîche'), 'creme fraiche');
  assert.equal(FoodList.plain('  Bread,  wholemeal '), 'bread wholemeal');
  assert.equal(FoodList.plain('Chicken & rice'), 'chicken rice');
  assert.equal(FoodList.plain('Salt/pepper - mix'), 'salt pepper mix');
  assert.equal(FoodList.plain('OATS'), 'oats');
  assert.equal(FoodList.plain('Ångström Über'), 'angstrom uber');
  assert.equal(FoodList.plain(''), '');
  assert.equal(FoodList.plain(7), '7');
});

test('words: the plain words of a text; none for nothing, or only signs', () => {
  assert.deepEqual(FoodList.words('Bread, wholemeal'), ['bread', 'wholemeal']);
  assert.deepEqual(FoodList.words(' chi  br '), ['chi', 'br']);
  assert.deepEqual(FoodList.words('Oats'), ['oats']);
  assert.deepEqual(FoodList.words(''), []);
  assert.deepEqual(FoodList.words('   '), []);
  assert.deepEqual(FoodList.words(' & - , '), []);
});

test('matches: "br" finds Bread, Broccoli and Chicken breast, and not Cucumber', () => {
  assert.deepEqual(names(FOODS.filter((f) => FoodList.matches(f.name, 'br'))), ['Bread, wholemeal', 'Broccoli', 'Chicken breast']);
  assert.equal(FoodList.matches('Cucumber', 'br'), false);
});

test('matches: every typed word must start a word of the name: "chi br" finds only Chicken breast', () => {
  assert.deepEqual(names(FOODS.filter((f) => FoodList.matches(f.name, 'chi br'))), ['Chicken breast']);
  assert.equal(FoodList.matches('Bread, wholemeal', 'chi br'), false);
  assert.equal(FoodList.matches('Chili con carne', 'chi br'), false);
  assert.equal(FoodList.matches('Chicken breast', 'br chi'), true);
});

test('matches: only the start of a word: "read" finds nothing, "wholemeal" finds Bread, wholemeal', () => {
  assert.deepEqual(FOODS.filter((f) => FoodList.matches(f.name, 'read')), []);
  assert.equal(FoodList.matches('Bread, wholemeal', 'wholemeal'), true);
  assert.equal(FoodList.matches('Bread', 'breads'), false);
  assert.equal(FoodList.matches('Bread', 'bread'), true);
});

test('matches: capitals and accents do not matter: "creme" finds Crème fraîche', () => {
  assert.equal(FoodList.matches('Crème fraîche', 'creme'), true);
  assert.equal(FoodList.matches('creme fraiche', 'CRÈME FR'), true);
  assert.equal(FoodList.matches('Chicken & rice', 'chicken rice'), true);
});

test('matches: with nothing typed, every name matches', () => {
  assert.equal(FoodList.matches('Oats', ''), true);
  assert.equal(FoodList.matches('Oats', '  '), true);
});

test('matchesWords: on words already made plain', () => {
  assert.equal(FoodList.matchesWords(['chicken', 'breast'], ['br']), true);
  assert.equal(FoodList.matchesWords(['chicken', 'breast'], ['br', 'x']), false);
  assert.equal(FoodList.matchesWords(['chicken', 'breast'], []), true);
  assert.equal(FoodList.matchesWords([], ['br']), false);
});

test('startsFirst: 0 when the first word of the name starts with the first typed word, else 1', () => {
  assert.equal(FoodList.startsFirst(['bread', 'wholemeal'], ['br']), 0);
  assert.equal(FoodList.startsFirst(['chicken', 'breast'], ['chi', 'br']), 0);
  assert.equal(FoodList.startsFirst(['chicken', 'breast'], ['br']), 1);
  assert.equal(FoodList.startsFirst(['chicken', 'breast'], ['br', 'chi']), 1);
  assert.equal(FoodList.startsFirst([], ['br']), 1);
  assert.equal(FoodList.startsFirst([], []), 1);
});

test('findOrder: names that start with the letters first, then the most used, then A to Z', () => {
  const entry = (name, first, uses) => ({ item: { name }, first, uses });
  assert.ok(FoodList.findOrder(entry('Zucchini', 0, 0), entry('Apple', 1, 9)) < 0);
  assert.ok(FoodList.findOrder(entry('Apple', 1, 9), entry('Zucchini', 0, 0)) > 0);
  assert.ok(FoodList.findOrder(entry('Zucchini', 1, 3), entry('Apple', 1, 2)) < 0);
  assert.ok(FoodList.findOrder(entry('Apple', 1, 2), entry('Zucchini', 1, 3)) > 0);
  assert.ok(FoodList.findOrder(entry('Apple', 0, 2), entry('Zucchini', 0, 2)) < 0);
  assert.equal(FoodList.findOrder(entry('Egg', 0, 2), entry('egg', 0, 2)), 0);
});

const none = new Map();

test('find: "br" finds three foods, those that start with it first', () => {
  assert.deepEqual(FoodList.find(FOODS, 'br', none), { count: 3, shown: [food('Bread, wholemeal'), food('Broccoli'), food('Chicken breast')] });
});

test('find: names that start with the letters come before names where a later word does, even when A to Z says otherwise', () => {
  const items = [{ id: 'a', name: 'Apple, braeburn' }, ...FOODS];
  assert.deepEqual(names(FoodList.find(items, 'br', none).shown), ['Bread, wholemeal', 'Broccoli', 'Apple, braeburn', 'Chicken breast']);
});

test('find: inside each group, the most lines in the last 60 days first, then A to Z', () => {
  const items = [{ id: 'a', name: 'Apple, braeburn' }, ...FOODS];
  const usage = new Map([[food('Broccoli').id, 3], [food('Bread, wholemeal').id, 1], [food('Chicken breast').id, 5], ['a', 2]]);
  assert.deepEqual(names(FoodList.find(items, 'br', usage).shown), ['Broccoli', 'Bread, wholemeal', 'Chicken breast', 'Apple, braeburn']);
  const some = new Map([[food('Bread, wholemeal').id, 2], [food('Kidney beans').id, 1]]);
  assert.deepEqual(names(FoodList.find(FOODS, 'b', some, Infinity).shown),
    ['Bread, wholemeal', 'Banana', 'Broccoli', 'Kidney beans', 'Chicken breast', 'Minced beef', 'Peanut butter']);
});

test('find: the count is all of them, the list the best five', () => {
  const found = FoodList.find(FOODS, 'b', none);
  assert.equal(found.count, 7);
  assert.deepEqual(names(found.shown), ['Banana', 'Bread, wholemeal', 'Broccoli', 'Chicken breast', 'Kidney beans']);
});

test('find: another number to show, such as all of them on the foods page', () => {
  assert.equal(FoodList.find(FOODS, 'b', none, Infinity).shown.length, 7);
  assert.deepEqual(names(FoodList.find(FOODS, 'b', none, 2).shown), ['Banana', 'Bread, wholemeal']);
});

test('find: no match gives nothing to pick', () => {
  assert.deepEqual(FoodList.find(FOODS, 'oatz', none), { count: 0, shown: [] });
  assert.deepEqual(FoodList.find([], 'oats', none), { count: 0, shown: [] });
});

test('find: capitals, accents and signs do not matter', () => {
  assert.deepEqual(FoodList.find(FOODS, 'CREME', none).shown, [food('Crème fraîche')]);
  assert.deepEqual(FoodList.find(FOODS, 'rice,', none).shown, [food('Rice, dry')]);
});

test('find: with nothing typed every name is found, the most used first, then A to Z', () => {
  const items = [food('Oats'), food('Apple'), food('Milk'), { id: 'x', name: '&' }];
  const usage = new Map([[food('Milk').id, 4]]);
  assert.deepEqual(FoodList.find(items, '', usage), { count: 4, shown: [food('Milk'), { id: 'x', name: '&' }, food('Apple'), food('Oats')] });
});

test('find: the list never shows more than five, also with 1 000 foods, and stays fast', () => {
  const many = Array.from({ length: 1000 }, (_, i) => ({ id: `f${i}`, name: `Bread ${String(999 - i).padStart(3, '0')}` }));
  const started = performance.now();
  const found = FoodList.find(many, 'br', none);
  const took = performance.now() - started;
  assert.equal(found.count, 1000);
  assert.deepEqual(names(found.shown), ['Bread 000', 'Bread 001', 'Bread 002', 'Bread 003', 'Bread 004']);
  assert.ok(took < 500, `finding in 1 000 foods took ${took} ms`);
});

test('find: leaves the list it was given alone', () => {
  const items = [food('Broccoli'), food('Bread, wholemeal')];
  FoodList.find(items, 'br', none);
  assert.deepEqual(names(items), ['Broccoli', 'Bread, wholemeal']);
});

/* ---- What was logged ---- */

test('dated: every food line with the date of its day and its place; lines above the first date are left out', () => {
  const early = ate(food('Apple'), 150, 'g');
  const oats = ate(food('Oats'), 60, 'g');
  const milk = ate(food('Milk'), 250, 'g');
  const lines = [early, dateLine('2026-12-03'), oats, textLine('Biking'), dateLine('2026-12-01'), milk];
  assert.deepEqual(FoodList.dated(lines), [{ line: oats, date: '2026-12-03', order: 2 }, { line: milk, date: '2026-12-01', order: 5 }]);
  assert.deepEqual(FoodList.dated([]), []);
  assert.deepEqual(FoodList.dated([early, textLine('x')]), []);
});

test('newestFirst: newest date first; within one date in the order they are written', () => {
  const entry = (date, order) => ({ line: { id: `${date}/${order}` }, date, order });
  const dated = [entry('2026-12-02', 1), entry('2026-12-04', 2), entry('2026-12-03', 3), entry('2026-12-04', 4), entry('2026-12-02', 5)];
  assert.deepEqual(FoodList.newestFirst(dated).map((e) => e.line.id), ['2026-12-04/2', '2026-12-04/4', '2026-12-03/3', '2026-12-02/1', '2026-12-02/5']);
  assert.deepEqual(dated.map((e) => e.order), [1, 2, 3, 4, 5]); // a new list
});

test('newestFirst: lines of one date given out of order come out in the order they are written', () => {
  const entry = (order) => ({ line: { id: `l${order}` }, date: '2026-12-04', order });
  assert.deepEqual(FoodList.newestFirst([entry(7), entry(2), entry(5)]).map((e) => e.order), [2, 5, 7]);
});

test('newest: the newest line of a food or recipe, by date, with the date of its day', () => {
  const lines = [dateLine('2026-12-04'), ate(food('Oats'), 80, 'g'), dateLine('2026-12-03'), ate(food('Oats'), 60, 'g'), ate(food('Egg'), 2, 'x')];
  const oats = FoodList.newest(lines, food('Oats').id);
  assert.equal(oats.line, lines[1]);
  assert.equal(oats.date, '2026-12-04');
  assert.equal(FoodList.newest(lines, food('Egg').id).line, lines[4]);
  assert.equal(FoodList.newest(LINES, chili.id).date, '2026-12-03');
});

test('newest: null when it was never logged, or only above the first date', () => {
  assert.equal(FoodList.newest(LINES, food('Apple').id), null);
  assert.equal(FoodList.newest([ate(food('Apple'), 150, 'g')], food('Apple').id), null);
  assert.equal(FoodList.newest([], food('Apple').id), null);
});

test('usage: how many lines each food and recipe has in the last 60 days up to today', () => {
  const usage = FoodList.usage(LINES, '2026-12-04');
  assert.deepEqual([...usage].sort(), [
    [food('Banana').id, 1], [food('Egg').id, 1], [food('Milk').id, 2], [food('Oats').id, 2], [food('Quark').id, 1], [chili.id, 1], [chickenRice.id, 1],
  ].sort());
});

test('usage: from 60 days before today up to today; older lines and lines after today do not count', () => {
  const lines = [
    dateLine('2026-10-04'), ate(food('Apple'), 150, 'g'),
    dateLine('2026-10-05'), ate(food('Banana'), 120, 'g'),
    dateLine('2026-12-04'), ate(food('Cheese'), 40, 'g'), ate(food('Cheese'), 20, 'g'),
    dateLine('2026-12-05'), ate(food('Egg'), 2, 'x'),
  ];
  const usage = FoodList.usage(lines, '2026-12-04');
  assert.equal(usage.get(food('Apple').id), undefined);
  assert.equal(usage.get(food('Banana').id), 1);
  assert.equal(usage.get(food('Cheese').id), 2);
  assert.equal(usage.get(food('Egg').id), undefined);
  assert.equal(usage.size, 2);
});

test('usage: nothing logged is an empty map', () => {
  assert.equal(FoodList.usage([], '2026-12-04').size, 0);
  assert.equal(FoodList.usage([dateLine('2026-12-04'), textLine('Biking')], '2026-12-04').size, 0);
});

test('mealUsage: how often each meal was logged; never is 0', () => {
  assert.deepEqual([...FoodList.mealUsage(MEALS)], [['m1', 12], ['m2', 3], ['m3', 0], ['m4', 1]]);
  assert.deepEqual([...FoodList.mealUsage([{ id: 'm9', name: 'Old' }])], [['m9', 0]]);
});

test('pickable: every food; the recipes and meals that hold something', () => {
  assert.equal(FoodList.pickable('food', DATA), FOODS);
  assert.deepEqual(FoodList.pickable('recipe', DATA), [chili, chickenRice]);
  assert.deepEqual(FoodList.pickable('meal', DATA), [breakfast, chiliWithBread, lunch]);
  assert.deepEqual(FoodList.pickable('food', { ...DATA, foods: [] }), []);
});

test('lastLogged: with nothing typed, the five foods logged last, newest first, no name twice, each with its last amount', () => {
  const last = FoodList.lastLogged('food', DATA);
  assert.deepEqual(last.map(({ item: f, amount, unit }) => `${f.name} ${amount} ${unit}`), ['Oats 60 g', 'Milk 250 g', 'Banana 120 g', 'Quark 300 g', 'Egg 2 x']);
  assert.equal(last[0].item, food('Oats'));
});

test('lastLogged: never more than five', () => {
  const lines = [dateLine('2026-11-30'), ate(food('Apple'), 150, 'g'), ate(food('Cheese'), 40, 'g'), ...LINES];
  assert.deepEqual(FoodList.lastLogged('food', { ...DATA, lines }).map((e) => e.item.name), ['Oats', 'Milk', 'Banana', 'Quark', 'Egg']);
});

test('lastLogged: the amount of the newest line; a day written lower on the paper but dated earlier is older', () => {
  const lines = [dateLine('2026-12-04'), ate(food('Oats'), 80, 'g'), dateLine('2026-12-01'), ate(food('Oats'), 40, 'g'), ate(food('Egg'), 1, 'x')];
  assert.deepEqual(FoodList.lastLogged('food', { ...DATA, lines }), [{ item: food('Oats'), amount: 80, unit: 'g' }, { item: food('Egg'), amount: 1, unit: 'x' }]);
});

test('lastLogged: recipes by their lines, in portions; a food or recipe that is gone is left out', () => {
  assert.deepEqual(FoodList.lastLogged('recipe', DATA), [{ item: chili, amount: 1, unit: 'x' }, { item: chickenRice, amount: 1, unit: 'x' }]);
  const gone = { ...DATA, foods: FOODS.filter((f) => f.name !== 'Milk'), recipes: [chickenRice] };
  assert.deepEqual(FoodList.lastLogged('food', gone).map((e) => e.item.name), ['Oats', 'Banana', 'Quark', 'Egg']);
  assert.deepEqual(FoodList.lastLogged('recipe', gone), [{ item: chickenRice, amount: 1, unit: 'x' }]);
});

test('lastLogged: nothing logged yet is an empty list', () => {
  assert.deepEqual(FoodList.lastLogged('food', { ...DATA, lines: [] }), []);
  assert.deepEqual(FoodList.lastLogged('recipe', { ...DATA, lines: [dateLine('2026-12-04'), textLine('Biking')] }), []);
});

test('lastLogged: meals by when they were logged last, newest first; never logged or empty is left out', () => {
  assert.deepEqual(FoodList.lastLogged('meal', DATA), [{ item: breakfast }, { item: chiliWithBread }]);
});

test('lastMeals: the five meals logged last, newest first', () => {
  const meals = ['2026-11-01', '2026-12-01', '2026-10-01', null, '2026-11-15', '2026-12-03', '2026-09-01'].map((day, i) => meal(`m${i}`, `Meal ${i}`, [], day && `${day}T12:00:00.000Z`));
  assert.deepEqual(FoodList.lastMeals(meals).map((e) => e.item.name), ['Meal 5', 'Meal 1', 'Meal 4', 'Meal 0', 'Meal 2']);
  assert.deepEqual(FoodList.lastMeals([]), []);
  assert.deepEqual(meals.map((m) => m.id), ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6']); // the list given is left alone
});

test('lastLines: the five items of the newest lines, each once, with the amount of its newest line', () => {
  const lines = [
    dateLine('2026-12-01'), ...['Apple', 'Banana', 'Cheese', 'Egg', 'Milk', 'Oats'].map((name) => ate(food(name), 1, 'x')),
    dateLine('2026-12-02'), ate(food('Milk'), 300, 'g'),
  ];
  assert.deepEqual(FoodList.lastLines(FOODS, lines).map((e) => `${e.item.name} ${e.amount}`), ['Milk 300', 'Apple 1', 'Banana 1', 'Cheese 1', 'Egg 1']);
  assert.deepEqual(FoodList.lastLines([], lines), []);
});

/* ---- What uses what ---- */

test('usedIn: the recipes and meals that hold a food, A to Z', () => {
  assert.deepEqual(FoodList.usedIn(food('Olive oil').id, RECIPES, MEALS), [{ kind: 'recipe', item: chickenRice }, { kind: 'recipe', item: chili }]);
  assert.deepEqual(FoodList.usedIn(food('Bread, wholemeal').id, RECIPES, MEALS), [{ kind: 'meal', item: chiliWithBread }, { kind: 'meal', item: lunch }]);
  assert.deepEqual(FoodList.usedIn(food('Onion').id, RECIPES, MEALS), [{ kind: 'recipe', item: chili }]);
});

test('usedIn: recipes and meals together, A to Z', () => {
  const zucchini = { id: 'f-z', name: 'Zucchini' };
  const stew = { id: 'r-z', name: 'Zucchini stew', items: [{ foodId: 'f-z' }] };
  const lunchBox = meal('m-z', 'A lunch box', [item('food', food('Apple')), item('food', zucchini)]);
  assert.deepEqual(FoodList.usedIn('f-z', [stew], [lunchBox]), [{ kind: 'meal', item: lunchBox }, { kind: 'recipe', item: stew }]);
});

test('usedIn: the meals that hold a recipe', () => {
  assert.deepEqual(FoodList.usedIn(chili.id, RECIPES, MEALS), [{ kind: 'meal', item: chiliWithBread }]);
});

test('usedIn: nothing uses it', () => {
  assert.deepEqual(FoodList.usedIn(food('Apple').id, RECIPES, MEALS), []);
  assert.deepEqual(FoodList.usedIn(chickenRice.id, RECIPES, MEALS), []);
  assert.deepEqual(FoodList.usedIn(food('Oats').id, [], []), []);
});
