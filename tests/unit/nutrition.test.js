import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Nutrition } = load('nutrition');

/* ---- The example set of a new notebook, from the plan ---- */

// name, per, kcal, protein, carbs, fat, one piece in grams (0: none)
const FOODS = [
  ['Apple', 100, 52, 0.3, 14, 0.2, 150],
  ['Banana', 100, 89, 1.1, 20.3, 0.3, 120],
  ['Bread, wholemeal', 100, 240, 11, 40, 3, 35],
  ['Broccoli', 100, 34, 2.8, 4, 0.4, 0],
  ['Cheese', 100, 370, 24, 0, 30, 0],
  ['Chicken breast', 100, 110, 23, 0, 1.5, 0],
  ['Egg', 100, 143, 12.5, 0.7, 10, 55],
  ['Kidney beans', 100, 105, 7, 13, 0.6, 0],
  ['Milk', 100, 46, 3.4, 4.7, 1.5, 0],
  ['Minced beef', 100, 220, 19, 0, 16, 0],
  ['Oats', 100, 372, 13.5, 58.7, 7, 0],
  ['Olive oil', 1, 8.8, 0, 0, 1, 0],
  ['Onion', 100, 40, 1.1, 8, 0.1, 75],
  ['Peanut butter', 100, 620, 25, 12, 51, 0],
  ['Quark', 100, 60, 10, 4, 0.2, 0],
  ['Rice, dry', 100, 352, 7, 78, 0.6, 0],
  ['Tomatoes, tinned', 100, 24, 1.2, 3.5, 0.2, 0],
].map(([name, per, kcal, protein, carbs, fat, unitGrams], i) => ({ id: `f${i + 1}`, name, per, kcal, protein, carbs, fat, ...(unitGrams ? { unitGrams } : {}) }));

const food = (name) => FOODS.find((f) => f.name === name);
const ingredient = (name, amount, unit) => ({ itemId: `i-${name}`, foodId: food(name).id, amount, unit });

const chili = {
  id: 'r1', name: 'Chili con carne', portions: 4,
  items: [ingredient('Minced beef', 500, 'g'), ingredient('Kidney beans', 400, 'g'), ingredient('Tomatoes, tinned', 800, 'g'), ingredient('Onion', 2, 'x'), ingredient('Olive oil', 15, 'g')],
};
const chickenRice = {
  id: 'r2', name: 'Chicken & rice', portions: 4,
  items: [ingredient('Chicken breast', 700, 'g'), ingredient('Rice, dry', 320, 'g'), ingredient('Broccoli', 400, 'g'), ingredient('Olive oil', 35, 'g')],
};
const RECIPES = [chili, chickenRice];

const eat = (name, amount, unit) => ({ itemId: `i-${name}`, kind: 'food', id: food(name).id, amount, unit });
const cook = (recipe, amount) => ({ itemId: `i-${recipe.name}`, kind: 'recipe', id: recipe.id, amount, unit: 'x' });
const breakfastOats = { id: 'm1', name: 'Breakfast oats', items: [eat('Oats', 60, 'g'), eat('Milk', 250, 'g'), eat('Banana', 1, 'x'), eat('Peanut butter', 15, 'g')] };
const chiliWithBread = { id: 'm2', name: 'Chili with bread', items: [cook(chili, 1), eat('Bread, wholemeal', 2, 'x')] };
const lunchBread = { id: 'm3', name: 'Lunch bread', items: [eat('Bread, wholemeal', 2, 'x'), eat('Cheese', 40, 'g'), eat('Egg', 1, 'x')] };

const values = (kcal, protein, carbs, fat) => ({ kcal, protein, carbs, fat });

/** Numbers that are not rounded may carry a slip of floating point (8.8 × 100 is 880.0000000000001). */
function assertClose(actual, expected) {
  if (typeof expected === 'number') return assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
  assert.deepEqual(Object.keys(actual), Object.keys(expected));
  for (const key of Object.keys(expected)) assertClose(actual[key], expected[key]);
}

const dateLine = (date) => ({ id: `d-${date}`, type: 'date', date });
const textLine = (text) => ({ id: `t-${text}`, type: 'text', text });

/* ---- Four numbers at a time ---- */

test('ZERO: nothing of anything, and it can not be changed', () => {
  assert.deepEqual(Nutrition.ZERO, values(0, 0, 0, 0));
  assert.ok(Object.isFrozen(Nutrition.ZERO));
});

test('times: each of the four numbers times the factor', () => {
  assert.deepEqual(Nutrition.times(values(2, 3, 4, 5), 3), values(6, 9, 12, 15));
  assert.deepEqual(Nutrition.times(values(2, 3, 4, 5), 0), values(0, 0, 0, 0));
});

test('plus: the four numbers added up, one by one', () => {
  assert.deepEqual(Nutrition.plus(values(1, 2, 3, 4), values(10, 20, 30, 40)), values(11, 22, 33, 44));
  assert.deepEqual(Nutrition.plus(Nutrition.ZERO, values(1, 2, 3, 4)), values(1, 2, 3, 4));
});

test('rounded: kcal to a whole number, the others to one decimal, half up', () => {
  assert.deepEqual(Nutrition.rounded(values(222.5, 13.75, 0.05, 4.24)), values(223, 13.8, 0.1, 4.2));
  assert.deepEqual(Nutrition.rounded(values(223.2, 8.100000000000001, 35.220000000000006, 4.2)), values(223, 8.1, 35.2, 4.2));
  // A slip of floating point does not count: 13.35 is kept as 13.3499… but is still 13.4.
  assert.deepEqual(Nutrition.rounded(values(0.4, 13.35, 1.45, 0.15)), values(0, 13.4, 1.5, 0.2));
});

/* ---- One food ---- */

test('perGram: a food typed per 100 g, for one gram', () => {
  assert.deepEqual(Nutrition.perGram(food('Quark')), values(0.6, 0.1, 0.04, 0.002));
});

test('perGram: a food typed per 1 g is already for one gram', () => {
  assert.deepEqual(Nutrition.perGram(food('Olive oil')), values(8.8, 0, 0, 1));
});

test('gramsOf: grams are grams; pieces are times the piece size', () => {
  assert.equal(Nutrition.gramsOf(food('Oats'), 60, 'g'), 60);
  assert.equal(Nutrition.gramsOf(food('Egg'), 60, 'g'), 60);
  assert.equal(Nutrition.gramsOf(food('Egg'), 2, 'x'), 110);
  assert.equal(Nutrition.gramsOf(food('Bread, wholemeal'), 0.5, 'x'), 17.5);
});

test('gramsOf: pieces of a food with no piece size weigh nothing', () => {
  assert.equal(Nutrition.gramsOf(food('Oats'), 2, 'x'), 0);
  assert.equal(Nutrition.gramsOf({ ...food('Egg'), unitGrams: 0 }, 2, 'x'), 0);
});

test('foodExact: the numbers of an amount, not rounded', () => {
  assert.deepEqual(Nutrition.foodExact(food('Quark'), 250, 'g'), values(150, 25, 10, 0.5));
  assert.deepEqual(Nutrition.foodExact(food('Bread, wholemeal'), 2, 'x'), values(168, 7.7, 28, 2.1));
});

test('foodValues: grams, worked out from per 100 g: 60 g of oats is 60 × 372 / 100 = 223 kcal', () => {
  assert.deepEqual(Nutrition.foodValues(food('Oats'), 60, 'g'), values(223, 8.1, 35.2, 4.2));
});

test('foodValues: units, worked out from the piece size: 2 eggs are 2 × 55 × 143 / 100 = 157 kcal', () => {
  assert.deepEqual(Nutrition.foodValues(food('Egg'), 2, 'x'), values(157, 13.8, 0.8, 11));
});

test('foodValues: 2 eggs of 55 g give the same numbers as 110 g of egg', () => {
  assert.deepEqual(Nutrition.foodValues(food('Egg'), 2, 'x'), Nutrition.foodValues(food('Egg'), 110, 'g'));
  assert.deepEqual(Nutrition.foodValues(food('Banana'), 1, 'x'), Nutrition.foodValues(food('Banana'), 120, 'g'));
});

test('a food typed per 1 g and the same food typed per 100 g give the same line', () => {
  const oatsPerGram = { ...food('Oats'), per: 1, kcal: 3.72, protein: 0.135, carbs: 0.587, fat: 0.07 };
  assert.deepEqual(Nutrition.foodLine(oatsPerGram, 60, 'g'), Nutrition.foodLine(food('Oats'), 60, 'g'));
  const oilPer100 = { ...food('Olive oil'), per: 100, kcal: 880, fat: 100 };
  assert.deepEqual(Nutrition.foodLine(oilPer100, 15, 'g'), Nutrition.foodLine(food('Olive oil'), 15, 'g'));
  assert.deepEqual(Nutrition.foodValues(food('Olive oil'), 15, 'g'), values(132, 0, 0, 15));
});

test('foodValues: pieces of a food that lost its piece size count as nothing', () => {
  assert.deepEqual(Nutrition.foodValues(food('Oats'), 2, 'x'), values(0, 0, 0, 0));
});

test('kcalPer100: the kcal in 100 g, however the food was typed in', () => {
  assert.equal(Nutrition.kcalPer100(food('Oats')), 372);
  assertClose(Nutrition.kcalPer100(food('Olive oil')), 880);
});

/* ---- Recipes ---- */

test('recipeTotals: the whole chili is the sum of its foods: 1 904 kcal', () => {
  assertClose(Nutrition.recipeTotals(chili, FOODS), values(1904, 134.25, 92, 99.15));
});

test('recipeTotals: not rounded, so a recipe adds up exactly', () => {
  const total = Nutrition.recipeTotals(chickenRice, FOODS);
  assertClose(total, values(2340.4, 194.6, 265.6, 49.02));
  assert.equal(Nutrition.rounded(total).kcal, 2340);
});

test('recipeTotals: a recipe with no ingredients is nothing', () => {
  assert.deepEqual(Nutrition.recipeTotals({ ...chili, items: [] }, FOODS), values(0, 0, 0, 0));
});

test('recipeTotals: an ingredient whose food is gone counts for nothing', () => {
  const withGone = { ...chili, items: [...chili.items, { itemId: 'i-x', foodId: 'gone', amount: 500, unit: 'g' }] };
  assert.deepEqual(Nutrition.recipeTotals(withGone, FOODS), Nutrition.recipeTotals(chili, FOODS));
  const onlyOil = FOODS.filter((f) => f.name === 'Olive oil');
  assert.deepEqual(Nutrition.recipeTotals(chili, onlyOil), values(132, 0, 0, 15));
});

test('ingredient: one food of a recipe, in grams or pieces; a food that is gone is nothing', () => {
  assertClose(Nutrition.ingredient(ingredient('Onion', 2, 'x'), FOODS), values(60, 1.65, 12, 0.15));
  assert.deepEqual(Nutrition.ingredient(ingredient('Minced beef', 500, 'g'), FOODS), values(1100, 95, 0, 80));
  assert.deepEqual(Nutrition.ingredient({ itemId: 'i', foodId: 'gone', amount: 500, unit: 'g' }, FOODS), values(0, 0, 0, 0));
});

test('portionsOf: the portions a recipe makes; 0 or less counts as 1', () => {
  assert.equal(Nutrition.portionsOf(chili), 4);
  assert.equal(Nutrition.portionsOf({ ...chili, portions: 1 }), 1);
  assert.equal(Nutrition.portionsOf({ ...chili, portions: 0 }), 1);
  assert.equal(Nutrition.portionsOf({ ...chili, portions: -2 }), 1);
});

test('recipeValues: one portion of chili is 1 904 / 4 = 476 kcal; one of chicken & rice is 585 kcal', () => {
  assert.deepEqual(Nutrition.recipeValues(chili, FOODS, 1), values(476, 33.6, 23, 24.8));
  assert.deepEqual(Nutrition.recipeValues(chickenRice, FOODS, 1), values(585, 48.7, 66.4, 12.3));
});

test('recipeValues: half a portion is half of every number', () => {
  assert.deepEqual(Nutrition.recipeValues(chili, FOODS, 0.5), values(238, 16.8, 11.5, 12.4));
});

test('recipeValues: more portions are worked out before rounding: 2 × 33.5625 g of protein is 67.1 g, not 2 × 33.6', () => {
  assert.deepEqual(Nutrition.recipeValues(chili, FOODS, 2), values(952, 67.1, 46, 49.6));
});

test('recipeValues: a recipe of 0 portions, or less, counts as 1 portion, so nothing divides by zero', () => {
  const whole = Nutrition.rounded(Nutrition.recipeTotals(chili, FOODS));
  assert.deepEqual(Nutrition.recipeValues({ ...chili, portions: 0 }, FOODS, 1), whole);
  assert.deepEqual(Nutrition.recipeValues({ ...chili, portions: -1 }, FOODS, 1), whole);
});

test('portionKcal: the kcal of one portion, as a line keeps it', () => {
  assert.equal(Nutrition.portionKcal(chili, FOODS), 476);
  assert.equal(Nutrition.portionKcal(chickenRice, FOODS), 585);
  assert.equal(Nutrition.portionKcal({ ...chili, items: [] }, FOODS), 0);
});

test('recipes are worked out fresh: changing a food changes the recipes that hold it', () => {
  const leanBeef = FOODS.map((f) => (f.name === 'Minced beef' ? { ...f, kcal: 140 } : f));
  assert.equal(Nutrition.portionKcal(chili, leanBeef), 376);
});

/* ---- Meals ---- */

test('itemValues: a food of a meal, in grams or pieces', () => {
  assert.deepEqual(Nutrition.itemValues(eat('Oats', 60, 'g'), FOODS, RECIPES), values(223, 8.1, 35.2, 4.2));
  assert.deepEqual(Nutrition.itemValues(eat('Banana', 1, 'x'), FOODS, RECIPES), values(107, 1.3, 24.4, 0.4));
});

test('itemValues: a recipe of a meal, in portions', () => {
  assert.deepEqual(Nutrition.itemValues(cook(chickenRice, 1), FOODS, RECIPES), values(585, 48.7, 66.4, 12.3));
  assert.deepEqual(Nutrition.itemValues(cook(chili, 0.5), FOODS, RECIPES), values(238, 16.8, 11.5, 12.4));
});

test('itemValues: a food or recipe that is gone counts for nothing', () => {
  assert.deepEqual(Nutrition.itemValues({ kind: 'food', id: 'gone', amount: 60, unit: 'g' }, FOODS, RECIPES), values(0, 0, 0, 0));
  assert.deepEqual(Nutrition.itemValues({ kind: 'recipe', id: 'gone', amount: 1, unit: 'x' }, FOODS, RECIPES), values(0, 0, 0, 0));
  // A food item is looked up among the foods, a recipe item among the recipes.
  assert.deepEqual(Nutrition.itemValues({ kind: 'food', id: chili.id, amount: 1, unit: 'x' }, FOODS, RECIPES), values(0, 0, 0, 0));
  assert.deepEqual(Nutrition.itemValues({ kind: 'recipe', id: food('Oats').id, amount: 1, unit: 'x' }, FOODS, RECIPES), values(0, 0, 0, 0));
});

test('mealTotal: the example meals are 538, 644 and 395 kcal', () => {
  assert.deepEqual(Nutrition.mealTotal(breakfastOats, FOODS, RECIPES), values(538, 21.7, 73.2, 16.1));
  assert.deepEqual(Nutrition.mealTotal(chiliWithBread, FOODS, RECIPES), values(644, 41.3, 51, 26.9));
  assert.deepEqual(Nutrition.mealTotal(lunchBread, FOODS, RECIPES), values(395, 24.2, 28.4, 19.6));
});

test('mealTotal: the sum of its items as each line would keep them', () => {
  // Three times 0.4 kcal: each line keeps 0, so the meal is 0 kcal too, not 1.
  const crumbs = { id: 'm', name: 'Crumbs', items: [eat('Oats', 0.1, 'g'), eat('Oats', 0.1, 'g'), eat('Oats', 0.1, 'g')] };
  assert.equal(Nutrition.mealTotal(crumbs, FOODS, RECIPES).kcal, 0);
  // 0.1 + 0.2 is kept as 0.3, not 0.30000000000000004.
  const twoBits = { id: 'm', name: 'Bits', items: [eat('Olive oil', 0.1, 'g'), eat('Olive oil', 0.2, 'g')] };
  assert.equal(Nutrition.mealTotal(twoBits, FOODS, RECIPES).fat, 0.3);
});

test('mealTotal: an empty meal, and a meal of things that are gone, are nothing', () => {
  assert.deepEqual(Nutrition.mealTotal({ id: 'm', name: 'Empty', items: [] }, FOODS, RECIPES), values(0, 0, 0, 0));
  assert.deepEqual(Nutrition.mealTotal(chiliWithBread, [], []), values(0, 0, 0, 0));
});

/* ---- Lines ---- */

test('foodLine: the line keeps the name and the numbers of the food as they are now', () => {
  assert.deepEqual(Nutrition.foodLine(food('Milk'), 250, 'g'), {
    type: 'food', source: 'food', sourceId: food('Milk').id, name: 'Milk', amount: 250, unit: 'g', kcal: 115, protein: 8.5, carbs: 11.8, fat: 3.8,
  });
  assert.deepEqual(Nutrition.foodLine(food('Egg'), 2, 'x'), {
    type: 'food', source: 'food', sourceId: food('Egg').id, name: 'Egg', amount: 2, unit: 'x', kcal: 157, protein: 13.8, carbs: 0.8, fat: 11,
  });
});

test('recipeLine: a recipe is logged in portions: Chili con carne × 1 is 476 kcal', () => {
  assert.deepEqual(Nutrition.recipeLine(chili, FOODS, 1), {
    type: 'food', source: 'recipe', sourceId: 'r1', name: 'Chili con carne', amount: 1, unit: 'x', kcal: 476, protein: 33.6, carbs: 23, fat: 24.8,
  });
  assert.equal(Nutrition.recipeLine(chili, FOODS, 1.5).kcal, 714);
});

test('scaledLine: a line at another amount, from its own numbers: Milk 250 g of 115 kcal is 138 kcal at 300 g', () => {
  const milk = { id: 'l1', ...Nutrition.foodLine(food('Milk'), 250, 'g') };
  assert.deepEqual(Nutrition.scaledLine(milk, 300), {
    type: 'food', source: 'food', sourceId: food('Milk').id, name: 'Milk', amount: 300, unit: 'g', kcal: 138, protein: 10.2, carbs: 14.2, fat: 4.6,
  });
});

test('scaledLine: works without the food, also for a recipe line, and keeps its unit', () => {
  const old = { id: 'l2', type: 'food', source: 'recipe', sourceId: 'gone', name: 'Old stew', amount: 2, unit: 'x', kcal: 900, protein: 40, carbs: 70, fat: 30.5 };
  assert.deepEqual(Nutrition.scaledLine(old, 0.5), { type: 'food', source: 'recipe', sourceId: 'gone', name: 'Old stew', amount: 0.5, unit: 'x', kcal: 225, protein: 10, carbs: 17.5, fat: 7.6 });
  assert.deepEqual(Nutrition.scaledLine(old, 2), { type: 'food', source: 'recipe', sourceId: 'gone', name: 'Old stew', amount: 2, unit: 'x', kcal: 900, protein: 40, carbs: 70, fat: 30.5 });
});

test('itemLine: the line one item of a meal logs: a food line or a recipe line', () => {
  assert.deepEqual(Nutrition.itemLine(eat('Banana', 1, 'x'), FOODS, RECIPES), Nutrition.foodLine(food('Banana'), 1, 'x'));
  assert.deepEqual(Nutrition.itemLine(cook(chili, 1), FOODS, RECIPES), Nutrition.recipeLine(chili, FOODS, 1));
});

test('itemLine: null for a food or recipe that is gone', () => {
  assert.equal(Nutrition.itemLine({ kind: 'food', id: 'gone', amount: 60, unit: 'g' }, FOODS, RECIPES), null);
  assert.equal(Nutrition.itemLine({ kind: 'recipe', id: 'gone', amount: 1, unit: 'x' }, FOODS, RECIPES), null);
  assert.equal(Nutrition.itemLine({ kind: 'recipe', id: food('Oats').id, amount: 1, unit: 'x' }, FOODS, RECIPES), null);
});

test('mealLines: one line for each item, in the order of the meal, foods and recipes alike', () => {
  const lines = Nutrition.mealLines(chiliWithBread, FOODS, RECIPES);
  assert.deepEqual(lines, [Nutrition.recipeLine(chili, FOODS, 1), Nutrition.foodLine(food('Bread, wholemeal'), 2, 'x')]);
  assert.deepEqual(Nutrition.mealLines(breakfastOats, FOODS, RECIPES).map((l) => `${l.name} ${l.kcal}`), ['Oats 223', 'Milk 115', 'Banana 107', 'Peanut butter 93']);
});

test('mealLines: an item whose food or recipe is gone is left out; an empty meal logs nothing', () => {
  const lines = Nutrition.mealLines(chiliWithBread, FOODS, [chickenRice]);
  assert.deepEqual(lines, [Nutrition.foodLine(food('Bread, wholemeal'), 2, 'x')]);
  assert.deepEqual(Nutrition.mealLines({ id: 'm', name: 'Empty', items: [] }, FOODS, RECIPES), []);
});

test('the lines of a meal add up to the meal total', () => {
  for (const meal of [breakfastOats, chiliWithBread, lunchBread]) {
    assert.deepEqual(Nutrition.dayTotals(Nutrition.mealLines(meal, FOODS, RECIPES)), Nutrition.mealTotal(meal, FOODS, RECIPES), meal.name);
  }
});

/* ---- Days ---- */

// The two example days of screen 01.
const yesterday = [
  dateLine('2026-12-03'), Nutrition.foodLine(food('Oats'), 60, 'g'), Nutrition.foodLine(food('Milk'), 250, 'g'),
  Nutrition.recipeLine(chili, FOODS, 1), Nutrition.recipeLine(chickenRice, FOODS, 1), Nutrition.foodLine(food('Quark'), 300, 'g'),
];
const today = [dateLine('2026-12-04'), Nutrition.foodLine(food('Oats'), 60, 'g'), Nutrition.foodLine(food('Milk'), 250, 'g'), Nutrition.foodLine(food('Banana'), 120, 'g')];

test('dayTotals: the two example days are 1 579 and 445 kcal', () => {
  assert.deepEqual(Nutrition.dayTotals(yesterday), values(1579, 128.9, 148.4, 45.7));
  assert.deepEqual(Nutrition.dayTotals(today), values(445, 17.9, 71.4, 8.4));
});

test('dayTotals: the sum of the numbers the lines keep, so it always matches the lines you see', () => {
  const crumbs = [Nutrition.foodLine(food('Oats'), 0.1, 'g'), Nutrition.foodLine(food('Oats'), 0.1, 'g'), Nutrition.foodLine(food('Oats'), 0.1, 'g')];
  assert.deepEqual(crumbs.map((l) => l.kcal), [0, 0, 0]);
  assert.equal(Nutrition.dayTotals(crumbs).kcal, 0);
  const kept = [{ type: 'food', kcal: 100, protein: 0.1, carbs: 0.2, fat: 0.7 }, { type: 'food', kcal: 23, protein: 0.2, carbs: 0.1, fat: 0.6 }];
  assert.deepEqual(Nutrition.dayTotals(kept), values(123, 0.3, 0.3, 1.3));
});

test('dayTotals: date and text lines count for nothing; no lines is nothing', () => {
  const lines = [dateLine('2026-12-04'), textLine('Biking'), { type: 'food', kcal: 120, protein: 1, carbs: 2, fat: 3 }, textLine('Walk')];
  assert.deepEqual(Nutrition.dayTotals(lines), values(120, 1, 2, 3));
  assert.deepEqual(Nutrition.dayTotals([dateLine('2026-12-04'), textLine('Pizza')]), values(0, 0, 0, 0));
  assert.deepEqual(Nutrition.dayTotals([]), values(0, 0, 0, 0));
});

test('changing a food later changes no line already logged', () => {
  const line = Nutrition.foodLine(food('Oats'), 60, 'g');
  const fixed = { ...food('Oats'), kcal: 380 };
  assert.equal(Nutrition.foodLine(fixed, 60, 'g').kcal, 228);
  assert.equal(Nutrition.dayTotals([line]).kcal, 223);
});

/* ---- Typing numbers in ---- */

test('asPer100: a number typed per 1 g, as it would be per 100 g; per 100 g stays as it is', () => {
  assertClose(Nutrition.asPer100(8.8, 1), 880);
  assert.equal(Nutrition.asPer100(9, 1), 900);
  assert.equal(Nutrition.asPer100(0, 1), 0);
  assert.equal(Nutrition.asPer100(372, 100), 372);
});

test('validNutrient: kcal 0 to 900 per 100 g, protein, carbs and fat 0 to 100', () => {
  assert.equal(Nutrition.validNutrient('kcal', 0, 100), true);
  assert.equal(Nutrition.validNutrient('kcal', 900, 100), true);
  assert.equal(Nutrition.validNutrient('protein', 100, 100), true);
  assert.equal(Nutrition.validNutrient('carbs', 58.7, 100), true);
  assert.equal(Nutrition.validNutrient('fat', 0, 100), true);
});

test('validNutrient: a number per 1 g is counted per 100 g', () => {
  assert.equal(Nutrition.validNutrient('kcal', 8.8, 1), true);
  assert.equal(Nutrition.validNutrient('kcal', 9, 1), true);
  assert.equal(Nutrition.validNutrient('kcal', 9.001, 1), 'kcal is 0 to 900 per 100 g');
  assert.equal(Nutrition.validNutrient('fat', 1, 1), true);
  assert.equal(Nutrition.validNutrient('fat', 1.5, 1), 'fat is 0 to 100 g per 100 g');
  assert.equal(Nutrition.validNutrient('kcal', 100, 1), 'kcal is 0 to 900 per 100 g');
});

test('validNutrient: anything else gives the words for the toast', () => {
  assert.equal(Nutrition.validNutrient('kcal', 901, 100), 'kcal is 0 to 900 per 100 g');
  assert.equal(Nutrition.validNutrient('kcal', -1, 100), 'kcal is 0 to 900 per 100 g');
  assert.equal(Nutrition.validNutrient('protein', 100.1, 100), 'protein is 0 to 100 g per 100 g');
  assert.equal(Nutrition.validNutrient('carbs', -0.1, 1), 'carbs is 0 to 100 g per 100 g');
  assert.equal(Nutrition.validNutrient('fat', 101, 100), 'fat is 0 to 100 g per 100 g');
  assert.equal(Nutrition.validNutrient('kcal', NaN, 100), 'kcal is 0 to 900 per 100 g');
});
