import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Backup } = load('backup');
const { Notebook } = load('notebook');

const oats = { id: 'f1', name: 'Oats', per: 100, kcal: 372, protein: 13.5, carbs: 58.7, fat: 7, example: true };
const egg = { id: 'f2', name: 'Egg', per: 100, kcal: 143, protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55 };
const oil = { id: 'f3', name: 'Olive oil', per: 1, kcal: 8.8, protein: 0, carbs: 0, fat: 1 };
const omelette = { id: 'r1', name: 'Omelette', items: [{ itemId: 'i1', foodId: 'f2', amount: 3, unit: 'x' }, { itemId: 'i2', foodId: 'f3', amount: 5, unit: 'g' }], portions: 2 };
const breakfast = {
  id: 'm1', name: 'Breakfast',
  items: [{ itemId: 'i3', kind: 'food', id: 'f1', amount: 60, unit: 'g' }, { itemId: 'i4', kind: 'recipe', id: 'r1', amount: 1, unit: 'x' }],
  lastLoggedAt: '2026-12-04T07:30:00.000Z', timesLogged: 3,
};
const oatsLine = { id: 'b', type: 'food', source: 'food', sourceId: 'f1', name: 'Oats', amount: 60, unit: 'g', kcal: 223, protein: 8.1, carbs: 35.2, fat: 4.2 };
const omeletteLine = { id: 'd', type: 'food', source: 'recipe', sourceId: 'r1', name: 'Omelette', amount: 0.5, unit: 'x', kcal: 130, protein: 10.3, carbs: 0.5, fat: 9.4 };
const data = {
  version: 1,
  foods: [oats, egg, oil],
  recipes: [omelette],
  meals: [breakfast],
  lines: [{ id: 'a', type: 'date', date: '2026-12-04', example: true }, oatsLine, { id: 'c', type: 'text', text: 'Biking' }, omeletteLine],
  weights: [{ date: '2026-12-04', kg: 82.4, example: true }, { date: '2026-12-03', kg: 82.6 }],
};
const NOW = new Date('2026-12-04T18:30:00Z');

/** The text of a backup file with these fields. */
const file = (fields) => JSON.stringify({ app: 'meal-notebook', version: 1, foods: [], lines: [], ...fields });

/* ---- The file ---- */

test('fileName: carries the date', () => {
  assert.equal(Backup.fileName('2026-12-04'), 'meal-notebook-2026-12-04.json');
});

test('APP and VERSION: what a file says it is', () => {
  assert.equal(Backup.APP, 'meal-notebook');
  assert.equal(Backup.VERSION, 1);
});

test('toObject: the header fields, then every list', () => {
  const backup = Backup.toObject(data, NOW);
  assert.deepEqual(Object.keys(backup), ['app', 'version', 'exportedAt', 'foods', 'recipes', 'meals', 'lines', 'weights']);
  assert.equal(backup.app, 'meal-notebook');
  assert.equal(backup.version, 1);
  assert.equal(backup.exportedAt, '2026-12-04T18:30:00.000Z');
  assert.deepEqual(backup.foods, [oats, egg, oil]);
  assert.deepEqual(backup.recipes, [omelette]);
  assert.deepEqual(backup.meals, [breakfast]);
  assert.deepEqual(backup.lines, data.lines);
  assert.deepEqual(backup.weights, [{ date: '2026-12-03', kg: 82.6 }, { date: '2026-12-04', kg: 82.4, example: true }]);
});

test('toJson: the backup object as text, two spaces in', () => {
  const text = Backup.toJson(data, NOW);
  assert.equal(text, JSON.stringify(Backup.toObject(data, NOW), null, 2));
  assert.ok(text.startsWith('{\n  "app": "meal-notebook",\n  "version": 1,\n  "exportedAt": "2026-12-04T18:30:00.000Z",'));
});

test('round trip: a copy brought back gives the same foods, recipes, meals, lines and weights', () => {
  const { data: back, error } = Backup.parse(Backup.toJson(data, NOW));
  assert.equal(error, undefined);
  assert.deepEqual(back, { ...data, weights: [data.weights[1], data.weights[0]] });
});

test('round trip: the example notebook comes back as it was', () => {
  const example = Notebook.exampleData('2026-12-04');
  assert.deepEqual(Backup.parse(Backup.toJson(example, NOW)).data, example);
});

test('parse: pasted text reads the same as a file, also with space around it', () => {
  const pasted = `\n\n  ${Backup.toJson(data, NOW)}  \n`;
  assert.deepEqual(Backup.parse(pasted).data, Backup.parse(Backup.toJson(data, NOW)).data);
});

/* ---- What is refused ---- */

test('parse: nothing to bring back', () => {
  assert.deepEqual(Backup.parse(''), { error: 'There is nothing to bring back' });
  assert.deepEqual(Backup.parse('  \n '), { error: 'There is nothing to bring back' });
});

test('parse: broken JSON is not a backup', () => {
  assert.deepEqual(Backup.parse('hello'), { error: 'That is not a backup' });
  assert.deepEqual(Backup.parse('{"app": "meal-notebook", "foods": ['), { error: 'That is not a backup' }); // cut off while copying
});

test('parse: a file of another kind is not a Meal Notebook backup', () => {
  const notOurs = 'That is not a Meal Notebook backup';
  assert.deepEqual(Backup.parse('null'), { error: notOurs });
  assert.deepEqual(Backup.parse('42'), { error: notOurs });
  assert.deepEqual(Backup.parse('"meal-notebook"'), { error: notOurs });
  assert.equal(Backup.parse(JSON.stringify({ version: 1, foods: [], lines: [] })).error, notOurs);
  assert.equal(Backup.parse(file({ app: 'other-notebook' })).error, notOurs);
});

test('parse: a file without its lists of foods and lines is refused', () => {
  const notOurs = 'That is not a Meal Notebook backup';
  assert.equal(Backup.parse(file({ foods: undefined })).error, notOurs);
  assert.equal(Backup.parse(file({ lines: undefined })).error, notOurs);
  assert.equal(Backup.parse(file({ foods: {} })).error, notOurs);
  assert.equal(Backup.parse(file({ lines: 'none' })).error, notOurs);
});

test('parse: a fitness-notebook file is refused with a clear line', () => {
  const fitness = JSON.stringify({ app: 'fitness-notebook', version: 1, unit: 'kg', machines: [], plans: [], lines: [] });
  assert.deepEqual(Backup.parse(fitness), { error: 'That is a Fitness Notebook backup: bring it back there' });
  assert.equal(Backup.parse(file({ app: 'fitness-notebook' })).error, 'That is a Fitness Notebook backup: bring it back there');
});

test('parse: a newer version is refused, never half-read', () => {
  assert.deepEqual(Backup.parse(file({ version: 2 })), { error: 'That backup is from a newer version of the app' });
  assert.deepEqual(Backup.parse(file({ version: 1.5 })), { error: 'That backup is from a newer version of the app' });
});

test('parse: a file without a version number is refused too', () => {
  assert.equal(Backup.parse(file({ version: undefined })).error, 'That backup is from a newer version of the app');
  assert.equal(Backup.parse(file({ version: '1' })).error, 'That backup is from a newer version of the app');
  assert.equal(Backup.parse(file({ version: null })).data, undefined);
});

test('parse: this version is read; the lists it may leave out are empty', () => {
  assert.deepEqual(Backup.parse(file({})), { data: { version: 1, foods: [], recipes: [], meals: [], lines: [], weights: [] } });
});

test('parse: fields and line types it does not know are ignored', () => {
  const text = file({
    theme: 'dark',
    foods: [{ ...oats, colour: 'yellow', barcode: '8710' }],
    recipes: [{ ...omelette, items: [], photo: 'x.jpg' }],
    meals: [{ ...breakfast, items: [], icon: 'sun' }],
    lines: [{ id: 'a', type: 'date', date: '2026-12-04', mood: 'good' }, { id: 'p', type: 'photo', url: 'x' }, { ...oatsLine, note: 'with cinnamon' }],
    weights: [{ date: '2026-12-04', kg: 82.4, fat: 20 }],
    goals: [{ kcal: 2200 }],
  });
  assert.deepEqual(Backup.parse(text).data, {
    version: 1,
    foods: [oats],
    recipes: [{ ...omelette, items: [] }],
    meals: [{ ...breakfast, items: [] }],
    lines: [{ id: 'a', type: 'date', date: '2026-12-04' }, oatsLine],
    weights: [{ date: '2026-12-04', kg: 82.4 }],
  });
});

test('problemWith: why a parsed file can not be brought back, or null when it can', () => {
  assert.equal(Backup.problemWith({ app: 'meal-notebook', version: 1, foods: [], lines: [] }), null);
  assert.equal(Backup.problemWith({ app: 'fitness-notebook', version: 1, lines: [] }), 'That is a Fitness Notebook backup: bring it back there');
  assert.equal(Backup.problemWith(null), 'That is not a Meal Notebook backup');
  assert.equal(Backup.problemWith({ app: 'meal-notebook', version: 2, foods: [], lines: [] }), 'That backup is from a newer version of the app');
});

test('isFitnessBackup, isBackup and isNewer', () => {
  assert.equal(Backup.isFitnessBackup({ app: 'fitness-notebook' }), true);
  assert.equal(Backup.isFitnessBackup({ app: 'meal-notebook' }), false);
  assert.equal(Backup.isFitnessBackup(null), false);
  assert.equal(Backup.isFitnessBackup({}), false);
  assert.equal(Backup.isBackup({ app: 'meal-notebook', foods: [], lines: [] }), true);
  assert.equal(Backup.isBackup({ app: 'meal-notebook', foods: [] }), false);
  assert.equal(Backup.isBackup({ app: 'meal-notebook', lines: [] }), false);
  assert.equal(Backup.isBackup({ app: 'fitness-notebook', foods: [], lines: [] }), false);
  assert.equal(Backup.isBackup(null), false);
  assert.equal(Backup.isBackup(0), false);
  assert.equal(Backup.isNewer({ version: 1 }), false);
  assert.equal(Backup.isNewer({ version: 0 }), false);
  assert.equal(Backup.isNewer({ version: 2 }), true);
  assert.equal(Backup.isNewer({ version: '1' }), true);
  assert.equal(Backup.isNewer({}), true);
});

/* ---- Every item is cleaned: foods ---- */

test('cleanFood: keeps a food as it is, per 100 g or per 1 g, with or without a piece size', () => {
  assert.deepEqual(Backup.cleanFood(oats), oats);
  assert.deepEqual(Backup.cleanFood(egg), egg);
  assert.deepEqual(Backup.cleanFood(oil), oil);
});

test('cleanFood: only the fields this app knows; the name cleaned', () => {
  assert.deepEqual(Backup.cleanFood({ ...egg, name: '  Egg,   boiled ', barcode: '8710', updatedAt: 'today' }), { ...egg, name: 'Egg, boiled' });
});

test('cleanFood: needs an id and a name', () => {
  assert.equal(Backup.cleanFood(null), null);
  assert.equal(Backup.cleanFood({ ...oats, id: undefined }), null);
  assert.equal(Backup.cleanFood({ ...oats, id: '' }), null);
  assert.equal(Backup.cleanFood({ ...oats, id: 7 }), null);
  assert.equal(Backup.cleanFood({ ...oats, name: '   ' }), null);
  assert.equal(Backup.cleanFood({ ...oats, name: 42 }), null);
});

test('cleanFood: per is 1 or 100, nothing else', () => {
  assert.equal(Backup.cleanFood({ ...oats, per: 50 }), null);
  assert.equal(Backup.cleanFood({ ...oats, per: '100' }), null);
  assert.equal(Backup.cleanFood({ ...oats, per: undefined }), null);
});

test('cleanFood: kcal, protein, carbs and fat are numbers of 0 or more', () => {
  assert.deepEqual(Backup.cleanFood({ ...oats, kcal: 0, protein: 0, carbs: 0, fat: 0 }), { ...oats, kcal: 0, protein: 0, carbs: 0, fat: 0 });
  assert.equal(Backup.cleanFood({ ...oats, kcal: -1 }), null);
  assert.equal(Backup.cleanFood({ ...oats, protein: '13.5' }), null);
  assert.equal(Backup.cleanFood({ ...oats, carbs: NaN }), null);
  assert.equal(Backup.cleanFood({ ...oats, fat: Infinity }), null);
  assert.equal(Backup.cleanFood({ ...oats, fat: undefined }), null);
});

test('cleanFood: a piece size that is not a number above 0 is left out', () => {
  for (const unitGrams of [0, -55, '55', Infinity, null]) {
    assert.deepEqual(Backup.cleanFood({ ...egg, unitGrams }), { id: 'f2', name: 'Egg', per: 100, kcal: 143, protein: 12.5, carbs: 0.7, fat: 10 }, String(unitGrams));
  }
  assert.equal(Backup.cleanFood({ ...egg, unitGrams: 0.5 }).unitGrams, 0.5);
});

test('cleanFood: the example mark stays only when it is true', () => {
  assert.equal(Backup.cleanFood(oats).example, true);
  assert.equal('example' in Backup.cleanFood({ ...oats, example: 'yes' }), false);
  assert.equal('example' in Backup.cleanFood({ ...oats, example: false }), false);
  assert.equal('example' in Backup.cleanFood(egg), false);
});

/* ---- Recipes ---- */

const FOOD_IDS = new Set(['f1', 'f2', 'f3']);

test('cleanRecipe: keeps a recipe as it is', () => {
  assert.deepEqual(Backup.cleanRecipe(omelette, FOOD_IDS), omelette);
  assert.deepEqual(Backup.cleanRecipe({ ...omelette, example: true }, FOOD_IDS), { ...omelette, example: true });
});

test('cleanRecipe: only the fields this app knows; the name cleaned; never a weight', () => {
  assert.deepEqual(Backup.cleanRecipe({ ...omelette, name: ' Omelette  for two', weight: 400, example: 'yes' }, FOOD_IDS), { ...omelette, name: 'Omelette for two' });
});

test('cleanRecipe: needs an id and a name', () => {
  assert.equal(Backup.cleanRecipe(null, FOOD_IDS), null);
  assert.equal(Backup.cleanRecipe({ ...omelette, id: '' }, FOOD_IDS), null);
  assert.equal(Backup.cleanRecipe({ ...omelette, name: ' ' }, FOOD_IDS), null);
});

test('cleanRecipe: an ingredient of a food that is not in the file, or that can not be used, is left out', () => {
  const items = [
    { itemId: 'a', foodId: 'gone', amount: 100, unit: 'g' },
    null,
    { itemId: 'b', foodId: 'f1', amount: 0, unit: 'g' },
    { itemId: 'c', foodId: 'f1', amount: 50, unit: 'g' },
  ];
  assert.deepEqual(Backup.cleanRecipe({ ...omelette, items }, FOOD_IDS).items, [{ itemId: 'c', foodId: 'f1', amount: 50, unit: 'g' }]);
  assert.deepEqual(Backup.cleanRecipe(omelette, new Set()).items, []);
});

test('cleanRecipe: no list of ingredients is an empty one', () => {
  assert.deepEqual(Backup.cleanRecipe({ id: 'r', name: 'Soup' }, FOOD_IDS), { id: 'r', name: 'Soup', items: [], portions: 1 });
  assert.deepEqual(Backup.cleanRecipe({ id: 'r', name: 'Soup', items: 'none', portions: 3 }, FOOD_IDS), { id: 'r', name: 'Soup', items: [], portions: 3 });
});

test('cleanRecipe: portions must be a number above 0, else the recipe makes 1', () => {
  for (const portions of [0, -2, '4', null, Infinity]) {
    assert.equal(Backup.cleanRecipe({ ...omelette, portions }, FOOD_IDS).portions, 1, String(portions));
  }
  assert.equal(Backup.cleanRecipe({ ...omelette, portions: 4 }, FOOD_IDS).portions, 4);
});

test('cleanRecipeItem: a food id and an amount in grams or units', () => {
  assert.deepEqual(Backup.cleanRecipeItem({ itemId: 'i1', foodId: 'f2', amount: 3, unit: 'x', note: 'large' }), { itemId: 'i1', foodId: 'f2', amount: 3, unit: 'x' });
  assert.deepEqual(Backup.cleanRecipeItem({ itemId: 'i2', foodId: 'f3', amount: 0.5, unit: 'g' }), { itemId: 'i2', foodId: 'f3', amount: 0.5, unit: 'g' });
  assert.equal(Backup.cleanRecipeItem(null), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 7, amount: 3, unit: 'x' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', amount: 3, unit: 'x' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 'f2', amount: 0, unit: 'x' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 'f2', amount: -3, unit: 'x' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 'f2', amount: '3', unit: 'x' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 'f2', amount: 3, unit: 'kg' }), null);
  assert.equal(Backup.cleanRecipeItem({ itemId: 'i', foodId: 'f2', amount: 3 }), null);
});

test('cleanRecipeItem: an ingredient without a usable item id gets a new one', (t) => {
  t.mock.method(Date, 'now', () => 0); // Date.now() in base 36 starts with "m" until about 2029, which would hide a missing prefix
  for (const itemId of [undefined, '', 7]) {
    assert.match(Backup.cleanRecipeItem({ itemId, foodId: 'f2', amount: 3, unit: 'x' }).itemId, /^i0[a-z0-9]+$/);
  }
});

/* ---- Meals ---- */

const IDS = { food: FOOD_IDS, recipe: new Set(['r1']) };

test('cleanMeal: keeps a meal as it is, with foods and recipes in it', () => {
  assert.deepEqual(Backup.cleanMeal(breakfast, IDS), breakfast);
  assert.deepEqual(Backup.cleanMeal({ ...breakfast, example: true }, IDS), { ...breakfast, example: true });
});

test('cleanMeal: only the fields this app knows; the name cleaned', () => {
  assert.deepEqual(Backup.cleanMeal({ ...breakfast, name: ' Big   breakfast ', nutrients: { kcal: 600 } }, IDS), { ...breakfast, name: 'Big breakfast' });
});

test('cleanMeal: needs an id and a name', () => {
  assert.equal(Backup.cleanMeal(null, IDS), null);
  assert.equal(Backup.cleanMeal({ ...breakfast, id: 7 }, IDS), null);
  assert.equal(Backup.cleanMeal({ ...breakfast, name: '' }, IDS), null);
});

test('cleanMeal: an item whose food or recipe is not in the file, or that can not be used, is left out', () => {
  const items = [
    { itemId: 'a', kind: 'food', id: 'r1', amount: 1, unit: 'x' }, // a recipe's id, said to be a food
    { itemId: 'b', kind: 'recipe', id: 'f1', amount: 1, unit: 'x' }, // and the other way round
    { itemId: 'c', kind: 'recipe', id: 'gone', amount: 1, unit: 'x' },
    { itemId: 'd', kind: 'drink', id: 'f1', amount: 1, unit: 'x' },
    null,
    { itemId: 'e', kind: 'food', id: 'f2', amount: 2, unit: 'x' },
  ];
  assert.deepEqual(Backup.cleanMeal({ ...breakfast, items }, IDS).items, [{ itemId: 'e', kind: 'food', id: 'f2', amount: 2, unit: 'x' }]);
  assert.deepEqual(Backup.cleanMeal({ id: 'm', name: 'Empty' }, IDS).items, []);
});

test('cleanMeal: when it was logged last is text or none; how often a whole number of 0 or more', () => {
  const clean = (fields) => Backup.cleanMeal({ ...breakfast, ...fields }, IDS);
  assert.equal(clean({ lastLoggedAt: 1733300000000 }).lastLoggedAt, null);
  assert.equal(clean({ lastLoggedAt: undefined }).lastLoggedAt, null);
  assert.equal(clean({ timesLogged: 2.6 }).timesLogged, 3);
  assert.equal(clean({ timesLogged: 0 }).timesLogged, 0);
  assert.equal(clean({ timesLogged: -1 }).timesLogged, 0);
  assert.equal(clean({ timesLogged: '3' }).timesLogged, 0);
  assert.equal(clean({ timesLogged: undefined }).timesLogged, 0);
  assert.deepEqual(Backup.cleanMeal({ id: 'm', name: 'New' }, IDS), { id: 'm', name: 'New', items: [], lastLoggedAt: null, timesLogged: 0 });
});

test('cleanMealItem: a food or a recipe, its id, and an amount in grams or units', () => {
  assert.deepEqual(Backup.cleanMealItem({ itemId: 'i3', kind: 'food', id: 'f1', amount: 60, unit: 'g', name: 'Oats' }), { itemId: 'i3', kind: 'food', id: 'f1', amount: 60, unit: 'g' });
  assert.deepEqual(Backup.cleanMealItem({ itemId: 'i4', kind: 'recipe', id: 'r1', amount: 0.5, unit: 'x' }), { itemId: 'i4', kind: 'recipe', id: 'r1', amount: 0.5, unit: 'x' });
  assert.equal(Backup.cleanMealItem(null), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', kind: 'meal', id: 'm1', amount: 1, unit: 'x' }), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', id: 'f1', amount: 1, unit: 'x' }), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', kind: 'food', id: 7, amount: 1, unit: 'x' }), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', kind: 'food', amount: 1, unit: 'x' }), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', kind: 'food', id: 'f1', amount: 0, unit: 'g' }), null);
  assert.equal(Backup.cleanMealItem({ itemId: 'i', kind: 'food', id: 'f1', amount: 60, unit: 'ml' }), null);
});

test('cleanMealItem: an item without a usable item id gets a new one', (t) => {
  t.mock.method(Date, 'now', () => 0);
  assert.match(Backup.cleanMealItem({ kind: 'food', id: 'f1', amount: 60, unit: 'g' }).itemId, /^i0[a-z0-9]+$/);
});

/* ---- Lines ---- */

test('cleanLine: a date line is a date, exactly YYYY-MM-DD', () => {
  assert.deepEqual(Backup.cleanLine({ id: 'x', type: 'date', date: '2026-12-04', plan: 'Leg day' }), { id: 'x', type: 'date', date: '2026-12-04' });
  for (const date of ['4/12', '2026-12-4', '2026-1-04', '226-12-04', '20266-12-04', '2026-012-04', '2026-12-004', '2026/12/04', 'on 2026-12-04', '2026-12-04T10:00', 'yyyy-mm-dd', '2026-12-0x', 20261204, undefined]) {
    assert.equal(Backup.cleanLine({ id: 'x', type: 'date', date }), null, String(date));
  }
});

test('cleanLine: a text line keeps its words, trimmed', () => {
  assert.deepEqual(Backup.cleanLine({ id: 'x', type: 'text', text: '  Pizza at  Mario’s ' }), { id: 'x', type: 'text', text: 'Pizza at  Mario’s' });
  assert.equal(Backup.cleanLine({ id: 'x', type: 'text', text: '   ' }), null);
  assert.equal(Backup.cleanLine({ id: 'x', type: 'text', text: 42 }), null);
  assert.equal(Backup.cleanLine({ id: 'x', type: 'text' }), null);
});

test('cleanLine: a food line keeps what it is, its amount and its own numbers; the name cleaned', () => {
  assert.deepEqual(Backup.cleanLine(oatsLine), oatsLine);
  assert.deepEqual(Backup.cleanLine(omeletteLine), omeletteLine);
  assert.deepEqual(Backup.cleanLine({ ...oatsLine, name: '  Oats,   rolled ', kcalPer100: 372 }), { ...oatsLine, name: 'Oats, rolled' });
});

test('cleanLine: a food line whose food or recipe is gone stays: it carries its own numbers', () => {
  const orphan = { ...oatsLine, sourceId: 'f-gone' };
  assert.deepEqual(Backup.parse(file({ lines: [orphan] })).data.lines, [orphan]);
});

test('cleanLine: a food line needs a food or recipe, a name, an amount in g or x, and its four numbers', () => {
  const broken = [
    { source: 'drink' }, { source: undefined }, { sourceId: 7 }, { sourceId: undefined }, { name: '  ' }, { name: 5 },
    { amount: 0 }, { amount: -60 }, { amount: '60' }, { amount: Infinity }, { unit: 'kg' }, { unit: '100 g' }, { unit: undefined },
    { kcal: -1 }, { kcal: '223' }, { protein: undefined }, { carbs: NaN }, { fat: -0.1 },
  ];
  for (const fields of broken) assert.equal(Backup.cleanLine({ ...oatsLine, ...fields }), null, JSON.stringify(fields));
  assert.deepEqual(Backup.cleanLine({ ...oatsLine, kcal: 0, protein: 0, carbs: 0, fat: 0 }), { ...oatsLine, kcal: 0, protein: 0, carbs: 0, fat: 0 });
});

test('cleanLine: the type decides what a line is, not the fields it happens to carry', () => {
  assert.equal(Backup.cleanLine({ id: 'x', type: 'photo', date: '2026-12-04' }), null);
  assert.equal(Backup.cleanLine({ ...oatsLine, type: 'meal' }), null);
  assert.equal(Backup.cleanLine({ ...oatsLine, type: undefined }), null);
  assert.equal(Backup.cleanLine({ id: 'x', type: 'toString', text: 'hi' }), null); // a name every object has is no type
  assert.equal(Backup.cleanLine({ id: 'x', type: 'hasOwnProperty', date: '2026-12-04' }), null);
  assert.deepEqual(Backup.cleanLine({ id: 'x', type: 'text', text: 'Biking', date: '2026-12-04', kcal: 300 }), { id: 'x', type: 'text', text: 'Biking' });
  assert.deepEqual(Backup.cleanLine({ ...oatsLine, text: 'note', date: '2026-12-04' }), oatsLine);
});

test('cleanLine: no line is no line', () => {
  assert.equal(Backup.cleanLine(null), null);
  assert.equal(Backup.cleanLine(undefined), null);
});

test('cleanLine: the example mark stays only when it is true', () => {
  assert.deepEqual(Backup.cleanLine({ id: 'x', type: 'text', text: 'hi', example: true }), { id: 'x', type: 'text', text: 'hi', example: true });
  assert.deepEqual(Backup.cleanLine({ id: 'x', type: 'text', text: 'hi', example: 1 }), { id: 'x', type: 'text', text: 'hi' });
});

test('cleanLine: an id that is not text, or is empty, is replaced by a new one that starts with l', (t) => {
  t.mock.method(Date, 'now', () => 0); // Date.now() in base 36 would otherwise start with "m"
  for (const id of [undefined, '', 7, null]) {
    assert.match(Backup.cleanLine({ id, type: 'text', text: 'hi' }).id, /^l0[a-z0-9]+$/, String(id));
  }
  assert.equal(Backup.lineId({ id: 'l1' }), 'l1');
});

/* ---- Weights ---- */

test('cleanWeight: a date and a weight above 0, to one decimal', () => {
  assert.deepEqual(Backup.cleanWeight({ date: '2026-12-04', kg: 82.4, bmi: 24 }), { date: '2026-12-04', kg: 82.4 });
  assert.deepEqual(Backup.cleanWeight({ date: '2026-12-04', kg: 82.44 }), { date: '2026-12-04', kg: 82.4 });
  assert.deepEqual(Backup.cleanWeight({ date: '2026-12-04', kg: 82.45, example: true }), { date: '2026-12-04', kg: 82.5, example: true });
  assert.equal(Backup.cleanWeight(null), null);
  assert.equal(Backup.cleanWeight({ date: '4/12', kg: 82.4 }), null);
  assert.equal(Backup.cleanWeight({ kg: 82.4 }), null);
  for (const kg of [0, -82.4, '82.4', Infinity, undefined]) assert.equal(Backup.cleanWeight({ date: '2026-12-04', kg }), null, String(kg));
});

test('cleanWeights: one weight per date, the last one of a date wins, oldest first', () => {
  const weights = [
    { date: '2026-12-04', kg: 82.4 }, { date: '2026-12-01', kg: 82.5 }, { date: 'never', kg: 80 }, null,
    { date: '2026-12-03', kg: 82.6 }, { date: '2026-12-04', kg: 82.2 }, { date: '2026-11-30', kg: 0 },
  ];
  assert.deepEqual(Backup.cleanWeights(weights), [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-03', kg: 82.6 }, { date: '2026-12-04', kg: 82.2 }]);
  assert.deepEqual(Backup.cleanWeights(undefined), []);
  assert.deepEqual(Backup.cleanWeights({ date: '2026-12-04', kg: 82.4 }), []);
});

/* ---- Checking one item ---- */

test('isNamed: an id of text and a name that is not blank', () => {
  assert.equal(Backup.isNamed({ id: 'f1', name: 'Oats' }), true);
  assert.equal(Backup.isNamed({ id: 'f1', name: ' Oats ' }), true);
  assert.equal(Backup.isNamed(null), false);
  assert.equal(Backup.isNamed({ id: '', name: 'Oats' }), false);
  assert.equal(Backup.isNamed({ id: 7, name: 'Oats' }), false);
  assert.equal(Backup.isNamed({ name: 'Oats' }), false);
  assert.equal(Backup.isNamed({ id: 'f1', name: '  ' }), false);
  assert.equal(Backup.isNamed({ id: 'f1', name: ['Oats'] }), false);
  assert.equal(Backup.isNamed({ id: 'f1' }), false);
});

test('hasAmount: more than 0, in grams or units', () => {
  assert.equal(Backup.hasAmount({ amount: 60, unit: 'g' }), true);
  assert.equal(Backup.hasAmount({ amount: 0.5, unit: 'x' }), true);
  assert.equal(Backup.hasAmount({ amount: 0, unit: 'g' }), false);
  assert.equal(Backup.hasAmount({ amount: 60, unit: 'kg' }), false);
  assert.equal(Backup.hasAmount({ amount: Infinity, unit: 'g' }), false);
  assert.equal(Backup.hasAmount({ amount: '60', unit: 'g' }), false);
});

test('hasNumbers: kcal, protein, carbs and fat are numbers of 0 or more', () => {
  assert.equal(Backup.hasNumbers({ kcal: 0, protein: 0, carbs: 0, fat: 0 }), true);
  assert.equal(Backup.hasNumbers({ kcal: 223, protein: 8.1, carbs: 35.2, fat: 4.2 }), true);
  assert.equal(Backup.hasNumbers({ kcal: 223, protein: 8.1, carbs: 35.2 }), false);
  assert.equal(Backup.hasNumbers({ kcal: -223, protein: 8.1, carbs: 35.2, fat: 4.2 }), false);
  assert.equal(Backup.hasNumbers({}), false);
});

test('numbersOf: the four numbers, nothing else', () => {
  assert.deepEqual(Backup.numbersOf(oatsLine), { kcal: 223, protein: 8.1, carbs: 35.2, fat: 4.2 });
});

test('itemIdOf: the id of an item, or a new one', () => {
  assert.equal(Backup.itemIdOf({ itemId: 'i9' }), 'i9');
  assert.notEqual(Backup.itemIdOf({ itemId: '' }), '');
  assert.equal(typeof Backup.itemIdOf({ itemId: 9 }), 'string');
});

test('isFoodLine, knowsSource and foodLineFields', () => {
  assert.equal(Backup.isFoodLine(oatsLine), true);
  assert.equal(Backup.isFoodLine({ ...oatsLine, unit: 'kg' }), false);
  assert.equal(Backup.isFoodLine({ ...oatsLine, fat: -1 }), false);
  assert.equal(Backup.isFoodLine({ ...oatsLine, source: 'meal' }), false);
  assert.equal(Backup.knowsSource({ source: 'recipe', sourceId: 'r1', name: 'Omelette' }), true);
  assert.equal(Backup.knowsSource({ source: 'recipe', sourceId: 'r1', name: '' }), false);
  assert.equal(Backup.knowsSource({ source: 'recipe', sourceId: null, name: 'Omelette' }), false);
  assert.equal(Backup.knowsSource({ source: 'Food', sourceId: 'f1', name: 'Oats' }), false);
  const { id: _id, type: _type, ...fields } = oatsLine;
  assert.deepEqual(Backup.foodLineFields({ ...oatsLine, example: true }), fields);
});

/* ---- The whole file ---- */

test('cleanData: broken foods, recipes, meals, lines and weights are left out, the good ones kept', () => {
  const messy = {
    foods: [oats, { id: 'f9', name: 'Broken', per: 100, kcal: 'lots', protein: 0, carbs: 0, fat: 0 }, null, egg],
    recipes: [{ ...omelette, items: [...omelette.items, { itemId: 'i9', foodId: 'f9', amount: 10, unit: 'g' }] }, { id: 'r9' }, null],
    meals: [{ ...breakfast, items: [...breakfast.items, { itemId: 'i8', kind: 'recipe', id: 'r9', amount: 1, unit: 'x' }] }, { name: 'No id' }, null],
    lines: [{ id: 'a', type: 'text', text: 'hi' }, { id: 'b', type: 'photo' }, null, { ...oatsLine, sourceId: 'f9' }],
    weights: [{ date: '2026-12-04', kg: 82.4 }, { date: '2026-12-04T08:00', kg: 82 }, null],
  };
  assert.deepEqual(Backup.cleanData(messy), {
    version: 1,
    foods: [oats, egg],
    recipes: [{ ...omelette, items: [omelette.items[0]] }], // olive oil is not in the file, and f9 was broken
    meals: [breakfast],
    lines: [{ id: 'a', type: 'text', text: 'hi' }, { ...oatsLine, sourceId: 'f9' }],
    weights: [{ date: '2026-12-04', kg: 82.4 }],
  });
});

test('cleanData: a meal keeps its recipes, a recipe its foods, also when the file lists them later', () => {
  const back = Backup.cleanData({ meals: [breakfast], recipes: [omelette], foods: [oil, egg, oats], lines: [] });
  assert.deepEqual(back.meals, [breakfast]);
  assert.deepEqual(back.recipes, [omelette]);
});

test('cleanData: missing or broken lists are empty', () => {
  const empty = { version: 1, foods: [], recipes: [], meals: [], lines: [], weights: [] };
  assert.deepEqual(Backup.cleanData({}), empty);
  assert.deepEqual(Backup.cleanData({ foods: 'x', recipes: 5, meals: {}, lines: null, weights: 'none' }), empty);
});

test('toObject: what is broken in the notebook is left out of the copy, as when it is brought back', () => {
  const messy = { ...data, foods: [...data.foods, { id: 'f9' }], lines: [...data.lines, { id: 'z', type: 'photo' }] };
  const exported = Backup.toObject(messy, NOW);
  assert.deepEqual(exported.foods, data.foods);
  assert.deepEqual(exported.lines, data.lines);
});

/* ---- What is in it ---- */

const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));

test('summary: "42 foods, 6 recipes, 3 meals, 118 days, 40 weights"', () => {
  const day = (i) => `${2026 - Math.floor(i / 28)}-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`;
  const lines = many(118, (i) => [{ type: 'date', date: day(i) }, { type: 'text', text: 'x' }]).flat();
  const backup = { foods: many(42, () => ({})), recipes: many(6, () => ({})), meals: many(3, () => ({})), lines, weights: many(40, () => ({})) };
  assert.equal(new Set(lines.filter((l) => l.type === 'date').map((l) => l.date)).size, 118);
  assert.equal(Backup.summary(backup), '42 foods, 6 recipes, 3 meals, 118 days, 40 weights');
});

test('summary: one of each is singular; none is plural', () => {
  const one = { foods: [oats], recipes: [omelette], meals: [breakfast], lines: [{ type: 'date', date: '2026-12-04' }, oatsLine], weights: [{ date: '2026-12-04', kg: 82.4 }] };
  assert.equal(Backup.summary(one), '1 food, 1 recipe, 1 meal, 1 day, 1 weight');
  assert.equal(Backup.summary({ foods: [], recipes: [], meals: [], lines: [], weights: [] }), '0 foods, 0 recipes, 0 meals, 0 days, 0 weights');
});

test('summary: a date written twice is one day; food and text lines are no days', () => {
  const lines = [{ type: 'date', date: '2026-12-03' }, oatsLine, { type: 'date', date: '2026-12-04' }, { type: 'text', text: 'x' }, { type: 'date', date: '2026-12-03' }];
  assert.equal(Backup.summary({ ...data, lines }), '3 foods, 1 recipe, 1 meal, 2 days, 2 weights');
  assert.equal(Backup.summary(Notebook.exampleData('2026-12-04')), '17 foods, 2 recipes, 3 meals, 2 days, 3 weights');
});
