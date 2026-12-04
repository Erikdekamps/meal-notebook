import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.js';

const { Notebook } = load('notebook');
const { Nutrition } = load('nutrition');

const TODAY = '2026-12-04';
const LISTS = ['foods', 'recipes', 'meals', 'lines', 'weights'];
/** Notebook data with nothing in it: new lists each time. */
const empty = () => ({ version: 1, foods: [], recipes: [], meals: [], lines: [], weights: [] });

const date = (id, iso) => ({ id, type: 'date', date: iso });
const text = (id, words) => ({ id, type: 'text', text: words });
const OATS_LINE = { type: 'food', source: 'food', sourceId: 'f-oats', name: 'Oats', amount: 60, unit: 'g', kcal: 223, protein: 8.1, carbs: 35.2, fat: 4.2 };
const ids = (notebook) => notebook.lines.map((l) => l.id);
const withoutId = ({ id: _, ...rest }) => rest;

/**
 * The data of a small notebook. None of it is an example.
 *   foods    Oats (only a line has it), Flour, Egg (55 g a piece), Milk, Salt (per 1 g; nothing has it)
 *   recipes  Porridge (nothing in it), Pancakes (Flour, Egg and Milk; 2 portions)
 *   meals    Breakfast (Pancakes and Milk), Snack (nothing in it, logged twice before)
 *   lines    2 Dec: Oats and a walk; 3 Dec: a swim
 *   weights  1 Dec and 3 Dec
 */
function smallData() {
  return {
    version: 1,
    foods: [
      { id: 'f-oats', name: 'Oats', per: 100, kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 },
      { id: 'f-flour', name: 'Flour', per: 100, kcal: 364, protein: 10, carbs: 76, fat: 1 },
      { id: 'f-egg', name: 'Egg', per: 100, kcal: 143, protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55 },
      { id: 'f-milk', name: 'Milk', per: 100, kcal: 46, protein: 3.4, carbs: 4.7, fat: 1.5 },
      { id: 'f-salt', name: 'Salt', per: 1, kcal: 0, protein: 0, carbs: 0, fat: 0 },
    ],
    recipes: [
      { id: 'r-porridge', name: 'Porridge', items: [], portions: 1 },
      {
        id: 'r-pancakes',
        name: 'Pancakes',
        items: [
          { itemId: 'i-flour', foodId: 'f-flour', amount: 100, unit: 'g' },
          { itemId: 'i-egg', foodId: 'f-egg', amount: 2, unit: 'x' },
          { itemId: 'i-milk', foodId: 'f-milk', amount: 200, unit: 'g' },
        ],
        portions: 2,
      },
    ],
    meals: [
      {
        id: 'm-breakfast',
        name: 'Breakfast',
        items: [
          { itemId: 'i-cakes', kind: 'recipe', id: 'r-pancakes', amount: 1, unit: 'x' },
          { itemId: 'i-glass', kind: 'food', id: 'f-milk', amount: 250, unit: 'g' },
        ],
        lastLoggedAt: null,
        timesLogged: 0,
      },
      { id: 'm-snack', name: 'Snack', items: [], lastLoggedAt: '2026-12-01T15:00:00.000Z', timesLogged: 2 },
    ],
    lines: [date('d1', '2026-12-02'), { id: 'l1', ...OATS_LINE }, text('t1', 'Walk'), date('d2', '2026-12-03'), text('t2', 'Swim')],
    weights: [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-03', kg: 82.6 }],
  };
}

/** A small notebook, plus a count of how often it saved. */
function makeNotebook(data = smallData()) {
  const saved = { count: 0 };
  const notebook = new Notebook(data, { onSave: () => { saved.count++; } });
  return { notebook, saved };
}

/* ---- A new notebook ---- */

test('a new notebook: data from an older save gets the lists it lacks; without onSave a change still works', () => {
  const notebook = new Notebook({ version: 1, lines: [text('t1', 'Walk')] });
  assert.deepEqual(notebook.data, { ...empty(), lines: [text('t1', 'Walk')] });
  assert.deepEqual([notebook.foods, notebook.recipes, notebook.meals, notebook.weights], [[], [], [], []]);
  assert.equal(notebook.lines, notebook.data.lines);
  assert.equal(notebook.addFood('Rye').name, 'Rye');
});

test('save: hands the notebook data to onSave', () => {
  const got = [];
  const notebook = new Notebook(smallData(), { onSave: (data) => got.push(data) });
  notebook.save();
  assert.equal(got.length, 1);
  assert.equal(got[0], notebook.data);
});

/* ---- Reading ---- */

test('line, food, recipe and meal: find by id; null when there is none', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.line('t1'), notebook.lines[2]);
  assert.equal(notebook.food('f-egg'), notebook.foods[2]);
  assert.equal(notebook.recipe('r-pancakes'), notebook.recipes[1]);
  assert.equal(notebook.meal('m-snack'), notebook.meals[1]);
  for (const find of ['line', 'food', 'recipe', 'meal']) assert.equal(notebook[find]('nope'), null, find);
  assert.equal(notebook.food('r-pancakes'), null); // a recipe is not a food
});

test('thing: the food or the recipe a line or a meal item points at', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.thing('food', 'f-egg'), notebook.foods[2]);
  assert.equal(notebook.thing('recipe', 'r-pancakes'), notebook.recipes[1]);
  assert.equal(notebook.thing('food', 'r-pancakes'), null);
  assert.equal(notebook.thing('recipe', 'f-egg'), null);
  assert.equal(notebook.thing('recipe', 'nope'), null);
});

test('named: a food, recipe or meal by its kind; null when that kind has none with this id', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.named('food', 'f-milk'), notebook.foods[3]);
  assert.equal(notebook.named('recipe', 'r-pancakes'), notebook.recipes[1]);
  assert.equal(notebook.named('meal', 'm-snack'), notebook.meals[1]);
  assert.equal(notebook.named('meal', 'f-milk'), null);
  assert.equal(notebook.named('food', 'nope'), null);
});

test('item: an item of a recipe or a meal; null when the item, or the recipe or meal, is not there', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.item('recipes', 'r-pancakes', 'i-egg'), notebook.recipes[1].items[1]);
  assert.equal(notebook.item('meals', 'm-breakfast', 'i-glass'), notebook.meals[0].items[1]);
  assert.equal(notebook.item('recipes', 'r-pancakes', 'nope'), null);
  assert.equal(notebook.item('recipes', 'r-porridge', 'i-egg'), null); // an item of another recipe
  assert.equal(notebook.item('recipes', 'nope', 'i-egg'), null);
  assert.equal(notebook.item('meals', 'r-pancakes', 'i-egg'), null); // not a meal
});

test('hasExamples: true while anything of the example set is left, in any of the five lists', () => {
  for (const key of LISTS) {
    const { notebook } = makeNotebook();
    assert.equal(notebook.hasExamples(), false, key);
    notebook.data[key].at(-1).example = true; // one example among things of your own
    assert.equal(notebook.hasExamples(), true, key);
  }
});

test('hasExamples: false when nothing is an example, also with empty lists', () => {
  assert.equal(new Notebook({ version: 1 }).hasExamples(), false);
  assert.equal(new Notebook({ version: 1, foods: [{ id: 'f1', name: 'Oats', example: false }] }).hasExamples(), false);
  assert.equal(new Notebook(Notebook.exampleData(TODAY)).hasExamples(), true);
});

test('usersOf: the recipes and meals that hold a food or a recipe, A to Z; lines do not count', () => {
  const { notebook } = makeNotebook();
  const users = (id) => notebook.usersOf(id).map(({ kind, item }) => `${kind} ${item.name}`);
  assert.deepEqual(users('f-milk'), ['meal Breakfast', 'recipe Pancakes']);
  assert.deepEqual(users('f-egg'), ['recipe Pancakes']);
  assert.deepEqual(users('r-pancakes'), ['meal Breakfast']);
  assert.deepEqual(users('f-oats'), []);
  assert.deepEqual(users('f-salt'), []);
  assert.equal(notebook.usersOf('r-pancakes')[0].item, notebook.meals[0]);
});

/* ---- Foods ---- */

test('addFood: a clean name, per 100 g, all four numbers 0 and no piece size; it goes last, and it saves', () => {
  const { notebook, saved } = makeNotebook();
  const food = notebook.addFood('  Greek   yoghurt ');
  assert.deepEqual(food, { id: food.id, name: 'Greek yoghurt', per: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 });
  assert.match(food.id, /^f/);
  assert.equal(notebook.foods.length, 6);
  assert.equal(notebook.foods.at(-1), food);
  assert.equal(saved.count, 1);
});

test('nameTaken: another one of that kind has the name; case and extra spaces do not count, nor the one itself', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.foodNameTaken('  EGG '), true);
  assert.equal(notebook.foodNameTaken('egg', 'f-egg'), false);
  assert.equal(notebook.foodNameTaken('Milk', 'f-egg'), true);
  assert.equal(notebook.foodNameTaken('Eggs'), false);
  assert.equal(notebook.foodNameTaken('Pancakes'), false); // a recipe, not a food
  assert.equal(notebook.recipeNameTaken('pancakes'), true);
  assert.equal(notebook.recipeNameTaken('Pancakes', 'r-pancakes'), false);
  assert.equal(notebook.recipeNameTaken('Egg'), false);
  assert.equal(notebook.mealNameTaken(' snack  '), true);
  assert.equal(notebook.mealNameTaken('Snack', 'm-snack'), false);
  assert.equal(notebook.mealNameTaken('Pancakes'), false);
  assert.equal(notebook.nameTaken('meal', 'BREAKFAST'), true);
  assert.equal(notebook.nameTaken('recipe', 'Breakfast'), false);
});

test('renameFood: a clean name; an example food becomes yours; false when there is no such food', () => {
  const { notebook, saved } = makeNotebook();
  notebook.food('f-egg').example = true;
  assert.equal(notebook.renameFood('f-egg', '  Egg,   boiled '), true);
  assert.deepEqual(notebook.food('f-egg'), { id: 'f-egg', name: 'Egg, boiled', per: 100, kcal: 143, protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55 });
  assert.equal(saved.count, 1);
  assert.equal(notebook.renameFood('nope', 'Egg'), false);
  assert.equal(saved.count, 1);
});

test('setFoodValue: one number of a food, as typed; the rest stays', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.setFoodValue('f-milk', 'protein', 3.6), true);
  assert.deepEqual(notebook.food('f-milk'), { id: 'f-milk', name: 'Milk', per: 100, kcal: 46, protein: 3.6, carbs: 4.7, fat: 1.5 });
  assert.equal(saved.count, 1);
  assert.equal(notebook.setFoodValue('nope', 'kcal', 1), false);
  assert.equal(saved.count, 1);
});

test('setFoodPer: per 1 g or per 100 g; the four numbers stay as they are', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.setFoodPer('f-oats', 1), true);
  assert.deepEqual(notebook.food('f-oats'), { id: 'f-oats', name: 'Oats', per: 1, kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 });
  assert.equal(saved.count, 1);
  assert.equal(notebook.setFoodPer('nope', 1), false);
  assert.equal(saved.count, 1);
});

test('setFoodPiece: what one piece weighs; 0 or null takes the piece size away', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.setFoodPiece('f-oats', 40), true);
  assert.equal(notebook.food('f-oats').unitGrams, 40);
  assert.equal(notebook.setFoodPiece('f-oats', 0), true);
  assert.deepEqual(notebook.food('f-oats'), smallData().foods[0]);
  assert.equal(notebook.setFoodPiece('f-egg', null), true);
  assert.ok(!('unitGrams' in notebook.food('f-egg')));
  assert.equal(saved.count, 3);
  assert.equal(notebook.setFoodPiece('nope', 40), false);
  assert.equal(saved.count, 3);
});

test('setFoodNumber: kcal, protein, carbs or fat, or "piece" for the grams in one piece', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.setFoodNumber('f-egg', 'kcal', 150), true);
  assert.equal(notebook.setFoodNumber('f-egg', 'fat', 9.5), true);
  assert.equal(notebook.setFoodNumber('f-egg', 'piece', 60), true);
  assert.deepEqual(notebook.food('f-egg'), { id: 'f-egg', name: 'Egg', per: 100, kcal: 150, protein: 12.5, carbs: 0.7, fat: 9.5, unitGrams: 60 });
  assert.equal(notebook.setFoodNumber('f-egg', 'piece', 0), true);
  assert.ok(!('unitGrams' in notebook.food('f-egg')));
  assert.equal(notebook.setFoodNumber('f-oats', 'piece', 40), true);
  assert.equal(notebook.food('f-oats').unitGrams, 40);
  assert.equal(saved.count, 5);
});

test('setFoodNumber: the same number changes nothing, so an example food stays an example; false then, and with no such food', () => {
  const { notebook, saved } = makeNotebook();
  for (const food of notebook.foods) food.example = true;
  assert.equal(notebook.setFoodNumber('f-egg', 'kcal', 143), false);
  assert.equal(notebook.setFoodNumber('f-egg', 'piece', 55), false);
  assert.equal(notebook.setFoodNumber('f-oats', 'piece', 0), false); // no piece size is 0
  assert.equal(notebook.setFoodNumber('nope', 'kcal', 5), false);
  assert.equal(notebook.setFoodNumber('nope', 'piece', 5), false);
  assert.equal(saved.count, 0);
  assert.ok(notebook.foods.every((food) => food.example === true));
  assert.equal(notebook.setFoodNumber('f-egg', 'kcal', 144), true);
  assert.ok(!('example' in notebook.food('f-egg')));
  assert.equal(saved.count, 1);
});

test('removeFood: not while a recipe or a meal holds it, as when there is no such food: null, and nothing changes', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeFood('f-egg'), null); // in Pancakes
  assert.equal(notebook.removeFood('f-milk'), null); // in Pancakes and in Breakfast
  assert.equal(notebook.removeFood('nope'), null);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('removeFood: a food that only lines have goes, the lines keep theirs; the undo puts the food back in its place', () => {
  const { notebook, saved } = makeNotebook();
  const oats = notebook.food('f-oats');
  const undo = notebook.removeFood('f-oats');
  assert.deepEqual(notebook.foods.map((f) => f.id), ['f-flour', 'f-egg', 'f-milk', 'f-salt']);
  assert.deepEqual(notebook.line('l1'), { id: 'l1', ...OATS_LINE });
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.foods.map((f) => f.id), ['f-oats', 'f-flour', 'f-egg', 'f-milk', 'f-salt']);
  assert.equal(notebook.foods[0], oats);
  assert.equal(saved.count, 2);
});

/* ---- Recipes ---- */

test('addRecipe: a clean name, nothing in it, making 1 portion; it goes last, and it saves', () => {
  const { notebook, saved } = makeNotebook();
  const recipe = notebook.addRecipe(' Chili   sin carne ');
  assert.deepEqual(recipe, { id: recipe.id, name: 'Chili sin carne', items: [], portions: 1 });
  assert.match(recipe.id, /^r/);
  assert.equal(notebook.recipes.length, 3);
  assert.equal(notebook.recipes.at(-1), recipe);
  assert.equal(saved.count, 1);
});

test('renameRecipe: a clean name; an example recipe becomes yours; false when there is no such recipe', () => {
  const { notebook, saved } = makeNotebook();
  notebook.recipe('r-pancakes').example = true;
  assert.equal(notebook.renameRecipe('r-pancakes', ' Crepes '), true);
  assert.deepEqual(withoutId(notebook.recipe('r-pancakes')), { ...withoutId(smallData().recipes[1]), name: 'Crepes' });
  assert.equal(notebook.renameRecipe('m-snack', 'Crepes'), false); // a meal, not a recipe
  assert.equal(saved.count, 1);
});

test('addRecipeItem: a food at the end of a recipe, with an item id of its own; null when there is no such recipe', () => {
  const { notebook, saved } = makeNotebook();
  const item = notebook.addRecipeItem('r-pancakes', { foodId: 'f-salt', amount: 2, unit: 'g' });
  assert.deepEqual(item, { itemId: item.itemId, foodId: 'f-salt', amount: 2, unit: 'g' });
  assert.match(item.itemId, /^i/);
  assert.deepEqual(notebook.recipe('r-pancakes').items.map((i) => i.itemId), ['i-flour', 'i-egg', 'i-milk', item.itemId]);
  assert.equal(notebook.recipe('r-pancakes').items.at(-1), item);
  assert.equal(saved.count, 1);
  assert.equal(notebook.addRecipeItem('nope', { foodId: 'f-salt', amount: 2, unit: 'g' }), null);
  assert.equal(notebook.addRecipeItem('m-breakfast', { foodId: 'f-salt', amount: 2, unit: 'g' }), null);
  assert.equal(saved.count, 1);
});

test('changeRecipeItem: rewrites one item in place, keeping its item id; the other items stay as they are', () => {
  const { notebook, saved } = makeNotebook();
  const [flour, , milk] = notebook.recipe('r-pancakes').items;
  notebook.recipe('r-pancakes').example = true;
  assert.equal(notebook.changeRecipeItem('r-pancakes', 'i-egg', { foodId: 'f-oats', amount: 40, unit: 'g' }), true);
  assert.deepEqual(notebook.recipe('r-pancakes').items, [flour, { itemId: 'i-egg', foodId: 'f-oats', amount: 40, unit: 'g' }, milk]);
  assert.equal(notebook.recipe('r-pancakes').items[0], flour);
  assert.equal(notebook.recipe('r-pancakes').items[2], milk);
  assert.ok(!('example' in notebook.recipe('r-pancakes')));
  assert.equal(saved.count, 1);
});

test('changeRecipeItem: false, and nothing changes, when there is no such item or recipe', () => {
  const { notebook, saved } = makeNotebook();
  notebook.recipe('r-pancakes').example = true;
  const before = structuredClone(notebook.data);
  const fields = { foodId: 'f-egg', amount: 3, unit: 'x' };
  assert.equal(notebook.changeRecipeItem('r-pancakes', 'nope', fields), false);
  assert.equal(notebook.changeRecipeItem('r-porridge', 'i-egg', fields), false); // an item of another recipe
  assert.equal(notebook.changeRecipeItem('nope', 'i-egg', fields), false);
  assert.deepEqual(notebook.data, before);
  assert.equal(saved.count, 0);
});

test('moveRecipeItem: to place `to`, 0 is the top, never past the ends', () => {
  const { notebook, saved } = makeNotebook();
  const order = () => notebook.recipe('r-pancakes').items.map((item) => item.itemId);
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'i-milk', 0), true);
  assert.deepEqual(order(), ['i-milk', 'i-flour', 'i-egg']);
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'i-milk', 1), true);
  assert.deepEqual(order(), ['i-flour', 'i-milk', 'i-egg']);
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'i-flour', 99), true);
  assert.deepEqual(order(), ['i-milk', 'i-egg', 'i-flour']);
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'i-flour', -5), true);
  assert.deepEqual(order(), ['i-flour', 'i-milk', 'i-egg']);
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'i-egg', 2), true); // where it is
  assert.deepEqual(order(), ['i-flour', 'i-milk', 'i-egg']);
  assert.equal(saved.count, 5);
});

test('moveRecipeItem: false, and nothing changes, when there is no such item or recipe', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.moveRecipeItem('r-pancakes', 'nope', 0), false);
  assert.equal(notebook.moveRecipeItem('r-porridge', 'i-egg', 0), false);
  assert.equal(notebook.moveRecipeItem('nope', 'i-egg', 0), false);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('removeRecipeItem: takes an item out; the undo puts it back in its place', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.removeRecipeItem('r-pancakes', 'i-egg');
  assert.deepEqual(notebook.recipe('r-pancakes').items.map((item) => item.itemId), ['i-flour', 'i-milk']);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('removeRecipeItem: an example recipe becomes yours, and the undo makes it an example again', () => {
  const { notebook } = makeNotebook();
  notebook.recipe('r-pancakes').example = true;
  const undo = notebook.removeRecipeItem('r-pancakes', 'i-flour');
  assert.ok(!('example' in notebook.recipe('r-pancakes')));
  undo();
  assert.deepEqual(notebook.recipe('r-pancakes'), { ...smallData().recipes[1], example: true });
});

test('removeRecipeItem: null, and nothing changes, when there is no such item or recipe', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeRecipeItem('r-pancakes', 'nope'), null);
  assert.equal(notebook.removeRecipeItem('r-porridge', 'i-egg'), null);
  assert.equal(notebook.removeRecipeItem('nope', 'i-egg'), null);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('setPortions: how many portions a recipe makes, whole, from 1 to 20', () => {
  const { notebook, saved } = makeNotebook();
  const portions = (n) => {
    assert.equal(notebook.setPortions('r-pancakes', n), true);
    return notebook.recipe('r-pancakes').portions;
  };
  assert.deepEqual([4, 2.5, 1.4, 0, -3, 20, 21, 19.6].map(portions), [4, 3, 1, 1, 1, 20, 20, 20]);
  assert.equal(saved.count, 8);
  assert.equal(notebook.setPortions('nope', 2), false);
  assert.equal(saved.count, 8);
});

test('removeRecipe: not while a meal holds it, as when there is no such recipe: null, and nothing changes', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeRecipe('r-pancakes'), null); // in Breakfast
  assert.equal(notebook.removeRecipe('nope'), null);
  assert.equal(notebook.removeRecipe('f-salt'), null); // a food, not a recipe
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('removeRecipe: one no meal holds goes; the undo puts it back in its place', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.removeRecipe('r-porridge');
  assert.deepEqual(notebook.recipes.map((r) => r.id), ['r-pancakes']);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

/* ---- Meals ---- */

test('addMeal: a clean name, nothing in it, never logged; it goes last, and it saves', () => {
  const { notebook, saved } = makeNotebook();
  const meal = notebook.addMeal(' Sunday   lunch ');
  assert.deepEqual(meal, { id: meal.id, name: 'Sunday lunch', items: [], lastLoggedAt: null, timesLogged: 0 });
  assert.match(meal.id, /^m/);
  assert.equal(notebook.meals.length, 3);
  assert.equal(notebook.meals.at(-1), meal);
  assert.equal(saved.count, 1);
});

test('renameMeal: a clean name; false when there is no such meal', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.renameMeal('m-snack', '  Late  snack'), true);
  assert.equal(notebook.meal('m-snack').name, 'Late snack');
  assert.equal(notebook.renameMeal('r-porridge', 'Late snack'), false);
  assert.equal(saved.count, 1);
});

test('the items of a meal: added, changed, moved and taken out as those of a recipe', () => {
  const { notebook, saved } = makeNotebook();
  const order = () => notebook.meal('m-breakfast').items.map((item) => item.itemId);
  const egg = notebook.addMealItem('m-breakfast', { kind: 'food', id: 'f-egg', amount: 2, unit: 'x' });
  assert.deepEqual(egg, { itemId: egg.itemId, kind: 'food', id: 'f-egg', amount: 2, unit: 'x' });
  assert.deepEqual(order(), ['i-cakes', 'i-glass', egg.itemId]);
  assert.equal(notebook.changeMealItem('m-breakfast', 'i-glass', { kind: 'food', id: 'f-milk', amount: 300, unit: 'g' }), true);
  assert.deepEqual(notebook.item('meals', 'm-breakfast', 'i-glass'), { itemId: 'i-glass', kind: 'food', id: 'f-milk', amount: 300, unit: 'g' });
  assert.equal(notebook.moveMealItem('m-breakfast', egg.itemId, 0), true);
  assert.deepEqual(order(), [egg.itemId, 'i-cakes', 'i-glass']);
  const undo = notebook.removeMealItem('m-breakfast', 'i-cakes');
  assert.deepEqual(order(), [egg.itemId, 'i-glass']);
  assert.equal(saved.count, 4);
  undo();
  assert.deepEqual(order(), [egg.itemId, 'i-cakes', 'i-glass']);
  assert.ok(!('example' in notebook.meal('m-breakfast'))); // a meal of your own stays yours
  assert.equal(saved.count, 5);
});

test('the items of a meal: nothing changes when the meal or the item is not there', () => {
  const { notebook, saved } = makeNotebook();
  const fields = { kind: 'food', id: 'f-egg', amount: 2, unit: 'x' };
  assert.equal(notebook.addMealItem('nope', fields), null);
  assert.equal(notebook.changeMealItem('m-breakfast', 'nope', fields), false);
  assert.equal(notebook.changeMealItem('m-snack', 'i-glass', fields), false);
  assert.equal(notebook.moveMealItem('m-snack', 'i-glass', 0), false);
  assert.equal(notebook.removeMealItem('m-breakfast', 'nope'), null);
  assert.equal(notebook.removeMealItem('nope', 'i-glass'), null);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('removeMeal: nothing holds a meal, so it can always go; the undo puts it back in its place', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeMeal('nope'), null);
  assert.equal(notebook.removeMeal('r-porridge'), null);
  assert.equal(saved.count, 0);
  const undo = notebook.removeMeal('m-breakfast');
  assert.deepEqual(notebook.meals.map((m) => m.id), ['m-snack']);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('markMealLogged: the meal counts once more, logged last at `when`; the undo puts back what was there', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.markMealLogged('m-snack', '2026-12-04T08:00:00.000Z');
  assert.deepEqual(notebook.meal('m-snack'), { id: 'm-snack', name: 'Snack', items: [], lastLoggedAt: '2026-12-04T08:00:00.000Z', timesLogged: 3 });
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('markMealLogged: an example meal becomes yours, and the undo makes it an example again', () => {
  const { notebook } = makeNotebook();
  notebook.meal('m-breakfast').example = true;
  const undo = notebook.markMealLogged('m-breakfast', '2026-12-04T08:00:00.000Z');
  assert.deepEqual(notebook.meal('m-breakfast'), { ...smallData().meals[0], lastLoggedAt: '2026-12-04T08:00:00.000Z', timesLogged: 1 });
  undo();
  assert.deepEqual(notebook.meal('m-breakfast'), { ...smallData().meals[0], example: true });
});

test('markMealLogged: a meal saved without a count counts 1', () => {
  const { notebook } = makeNotebook();
  delete notebook.meal('m-breakfast').timesLogged;
  notebook.markMealLogged('m-breakfast', '2026-12-04T08:00:00.000Z');
  assert.equal(notebook.meal('m-breakfast').timesLogged, 1);
});

test('markMealLogged: with no such meal nothing changes or saves, and its undo does nothing', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.markMealLogged('nope', '2026-12-04T08:00:00.000Z');
  assert.equal(typeof undo, 'function');
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

/* ---- Foods, recipes and meals by kind ---- */

test('addNamed: a new food, recipe or meal with this name, made the way its own add makes it', () => {
  const { notebook, saved } = makeNotebook();
  const food = notebook.addNamed('food', ' Rye ');
  const recipe = notebook.addNamed('recipe', 'Stew');
  const meal = notebook.addNamed('meal', 'Lunch');
  assert.deepEqual(withoutId(food), { name: 'Rye', per: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 });
  assert.deepEqual(withoutId(recipe), { name: 'Stew', items: [], portions: 1 });
  assert.deepEqual(withoutId(meal), { name: 'Lunch', items: [], lastLoggedAt: null, timesLogged: 0 });
  assert.equal(notebook.foods.at(-1), food);
  assert.equal(notebook.recipes.at(-1), recipe);
  assert.equal(notebook.meals.at(-1), meal);
  assert.equal(saved.count, 3);
});

test('rename: a food, recipe or meal by its kind, with a clean name; false when that kind has none with this id', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.rename('food', 'f-salt', ' Sea   salt '), true);
  assert.equal(notebook.rename('recipe', 'r-porridge', 'Oat porridge'), true);
  assert.equal(notebook.rename('meal', 'm-snack', 'Treat'), true);
  assert.deepEqual([notebook.food('f-salt').name, notebook.recipe('r-porridge').name, notebook.meal('m-snack').name], ['Sea salt', 'Oat porridge', 'Treat']);
  assert.equal(saved.count, 3);
  assert.equal(notebook.rename('meal', 'f-salt', 'Treat'), false);
  assert.equal(saved.count, 3);
});

test('removeNamed: a food, recipe or meal by its kind, by the rules of its own remove; each with its undo', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeNamed('food', 'f-milk'), null);
  assert.equal(notebook.removeNamed('recipe', 'r-pancakes'), null);
  assert.equal(notebook.removeNamed('meal', 'nope'), null);
  assert.equal(saved.count, 0);
  const undoFood = notebook.removeNamed('food', 'f-salt');
  const undoRecipe = notebook.removeNamed('recipe', 'r-porridge');
  const undoMeal = notebook.removeNamed('meal', 'm-breakfast');
  assert.deepEqual([notebook.foods.length, notebook.recipes.length, notebook.meals.length], [4, 1, 1]);
  assert.equal(saved.count, 3);
  undoMeal();
  undoRecipe();
  undoFood();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 6);
});

/* ---- What foods, recipes and meals share ---- */

test('addTo, change and removeFrom: the steps the changes above are made of', () => {
  const { notebook, saved } = makeNotebook();
  const rye = { id: 'f-rye', name: 'Rye', per: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 };
  assert.equal(notebook.addTo('foods', rye), rye);
  assert.equal(notebook.foods.at(-1), rye);
  notebook.meal('m-snack').example = true;
  assert.equal(notebook.change('meals', 'm-snack', (meal) => { meal.name = 'Treat'; }), true);
  assert.deepEqual(notebook.meal('m-snack'), { ...smallData().meals[1], name: 'Treat' });
  assert.equal(notebook.change('meals', 'nope', () => assert.fail('there is nothing to change')), false);
  assert.equal(notebook.removeFrom('recipes', 'nope'), null);
  assert.equal(saved.count, 2);
  const undo = notebook.removeFrom('recipes', 'r-pancakes'); // removeFrom itself does not look at what holds it
  assert.deepEqual(notebook.recipes.map((r) => r.id), ['r-porridge']);
  undo();
  assert.deepEqual(notebook.recipes.map((r) => r.id), ['r-porridge', 'r-pancakes']);
  assert.equal(saved.count, 4);
});

/* ---- Lines ---- */

test('addLine: writes at the bottom with an id of its own, and saves', () => {
  const { notebook, saved } = makeNotebook();
  const line = notebook.addLine({ type: 'text', text: 'Bike' });
  assert.deepEqual(line, { id: line.id, type: 'text', text: 'Bike' });
  assert.match(line.id, /^l/);
  assert.equal(notebook.lines.length, 6);
  assert.equal(notebook.lines.at(-1), line);
  assert.equal(saved.count, 1);
});

test('addLineAfter: right under a line; at the bottom when there is no such line', () => {
  const { notebook, saved } = makeNotebook();
  const coffee = notebook.addLineAfter('d1', { type: 'text', text: 'Coffee' });
  assert.deepEqual(coffee, { id: coffee.id, type: 'text', text: 'Coffee' });
  assert.match(coffee.id, /^l/);
  assert.deepEqual(ids(notebook), ['d1', coffee.id, 'l1', 't1', 'd2', 't2']);
  const tea = notebook.addLineAfter('t1', { type: 'text', text: 'Tea' });
  assert.deepEqual(ids(notebook), ['d1', coffee.id, 'l1', 't1', tea.id, 'd2', 't2']);
  const juice = notebook.addLineAfter('nope', { type: 'text', text: 'Juice' });
  assert.deepEqual(ids(notebook), ['d1', coffee.id, 'l1', 't1', tea.id, 'd2', 't2', juice.id]);
  assert.equal(notebook.lines.at(-1), juice);
  assert.equal(saved.count, 3);
});

test('moveLine: to place `to` among all lines, so also into another day; never above the first date', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.moveLine('t2', 1), true);
  assert.deepEqual(ids(notebook), ['d1', 't2', 'l1', 't1', 'd2']);
  assert.equal(notebook.moveLine('t2', 0), true); // 1 is the highest place
  assert.deepEqual(ids(notebook), ['d1', 't2', 'l1', 't1', 'd2']);
  assert.equal(notebook.moveLine('l1', 99), true); // to the bottom: under the last date
  assert.deepEqual(ids(notebook), ['d1', 't2', 't1', 'd2', 'l1']);
  assert.equal(notebook.moveLine('t1', -5), true);
  assert.deepEqual(ids(notebook), ['d1', 't1', 't2', 'd2', 'l1']);
  assert.equal(notebook.moveLine('t2', 3), true);
  assert.deepEqual(ids(notebook), ['d1', 't1', 'd2', 't2', 'l1']);
  assert.equal(saved.count, 5);
});

test('moveLine: a date line never moves, nor a line that is not there: false, and nothing changes', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.moveLine('d2', 0), false);
  assert.equal(notebook.moveLine('d1', 3), false);
  assert.equal(notebook.moveLine('nope', 0), false);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('moveLine: lines above the first date can go to the very top; the only line stays where it is', () => {
  const notebook = new Notebook({ version: 1, lines: [text('a', 'A'), text('b', 'B'), date('d1', '2026-12-03'), text('x', 'X')] });
  assert.equal(notebook.moveLine('b', 0), true);
  assert.deepEqual(ids(notebook), ['b', 'a', 'd1', 'x']);
  const alone = new Notebook({ version: 1, lines: [text('a', 'A')] });
  assert.equal(alone.moveLine('a', 3), true);
  assert.deepEqual(ids(alone), ['a']);
});

test('startDay: writes the date line of a new day at the bottom, and returns it', () => {
  const { notebook, saved } = makeNotebook();
  const line = notebook.startDay(TODAY);
  assert.deepEqual(line, { id: line.id, type: 'date', date: TODAY });
  assert.equal(notebook.lines.length, 6);
  assert.equal(notebook.lines.at(-1), line);
  assert.equal(saved.count, 1);
});

test('replaceLine: new contents with the same id, in the same place; an example line becomes yours', () => {
  const { notebook, saved } = makeNotebook();
  notebook.line('l1').example = true;
  assert.equal(notebook.replaceLine('l1', { ...OATS_LINE, amount: 80, kcal: 298 }), true);
  assert.deepEqual(notebook.lines[1], { id: 'l1', ...OATS_LINE, amount: 80, kcal: 298 });
  assert.deepEqual(ids(notebook), ['d1', 'l1', 't1', 'd2', 't2']);
  assert.equal(saved.count, 1);
});

test('replaceLine: false, and nothing changes, when there is no such line', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.replaceLine('nope', { type: 'text', text: 'x' }), false);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

test('removeLine: takes a line out; the undo puts the same line back in its place', () => {
  const { notebook, saved } = makeNotebook();
  const walk = notebook.line('t1');
  const undo = notebook.removeLine('t1');
  assert.deepEqual(ids(notebook), ['d1', 'l1', 'd2', 't2']);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(notebook.lines[2], walk);
  assert.equal(saved.count, 2);
});

test('removeLine: null, and nothing changes, when there is no such line', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeLine('nope'), null);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
});

/** A notebook of three days: 2 Dec with a and b, 3 Dec with c and e, 4 Dec with f. */
function makeThreeDays() {
  const lines = [date('d1', '2026-12-02'), text('a', 'A'), text('b', 'B'), date('d2', '2026-12-03'), text('c', 'C'), text('e', 'E'), date('d3', TODAY), text('f', 'F')];
  return makeNotebook({ ...empty(), lines });
}

test('removeDay: the date line and every line under it, up to the next date; the undo puts the day back in its place', () => {
  const { notebook, saved } = makeThreeDays();
  const before = notebook.lines.slice();
  const undo = notebook.removeDay('d2');
  assert.deepEqual(ids(notebook), ['d1', 'a', 'b', 'd3', 'f']);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.lines, before);
  assert.ok(notebook.lines.every((line, i) => line === before[i]));
  assert.equal(saved.count, 2);
});

test('removeDay: the first day, and the last day, which runs to the bottom', () => {
  const { notebook } = makeThreeDays();
  notebook.removeDay('d3');
  assert.deepEqual(ids(notebook), ['d1', 'a', 'b', 'd2', 'c', 'e']);
  notebook.removeDay('d1');
  assert.deepEqual(ids(notebook), ['d2', 'c', 'e']);
});

test('removeDay: a day with no lines under it is only its date', () => {
  const { notebook } = makeNotebook({ ...empty(), lines: [date('d0', '2026-12-01'), date('d1', '2026-12-02'), text('a', 'A'), date('d2', '2026-12-03')] });
  notebook.removeDay('d1');
  assert.deepEqual(ids(notebook), ['d0', 'd2']);
  notebook.removeDay('d0');
  assert.deepEqual(ids(notebook), ['d2']);
});

test('removeDay: null, and nothing changes, for a line that is not a date or not there', () => {
  const { notebook, saved } = makeThreeDays();
  const before = notebook.lines.slice();
  assert.equal(notebook.removeDay('c'), null);
  assert.equal(notebook.removeDay('a'), null);
  assert.equal(notebook.removeDay('nope'), null);
  assert.deepEqual(notebook.lines, before);
  assert.equal(saved.count, 0);
});

test('logLines: lines at the bottom, each with an id of its own; one undo takes them all back', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.logLines([{ type: 'text', text: 'Coffee' }, OATS_LINE]);
  const [coffee, oats] = notebook.lines.slice(-2);
  assert.deepEqual(coffee, { id: coffee.id, type: 'text', text: 'Coffee' });
  assert.deepEqual(oats, { id: oats.id, ...OATS_LINE });
  assert.notEqual(coffee.id, oats.id);
  assert.equal(notebook.lines.length, 7);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('logLines: with a new date, the date line of that day is written first', () => {
  const { notebook } = makeNotebook();
  notebook.logLines([{ type: 'text', text: 'Coffee' }], TODAY);
  assert.deepEqual(notebook.lines.slice(-2).map(withoutId), [{ type: 'date', date: TODAY }, { type: 'text', text: 'Coffee' }]);
  assert.equal(notebook.lines.length, 7);
});

test('logLines: its undo takes back only its own lines, also when more was written after them', () => {
  const { notebook } = makeNotebook();
  const undo = notebook.logLines([{ type: 'text', text: 'Coffee' }], TODAY);
  const tea = notebook.addLine({ type: 'text', text: 'Tea' });
  undo();
  assert.deepEqual(ids(notebook), ['d1', 'l1', 't1', 'd2', 't2', tea.id]);
});

test('logFood: a line of a food with its name and numbers as they are now; changing the food later leaves the line', () => {
  const { notebook, saved } = makeNotebook();
  const egg = notebook.food('f-egg');
  const undo = notebook.logFood(egg, 2, 'x', TODAY);
  const [day, line] = notebook.lines.slice(-2);
  assert.deepEqual(day, { id: day.id, type: 'date', date: TODAY });
  assert.deepEqual(line, { id: line.id, ...Nutrition.foodLine(egg, 2, 'x') });
  assert.deepEqual(withoutId(line), { type: 'food', source: 'food', sourceId: 'f-egg', name: 'Egg', amount: 2, unit: 'x', kcal: 157, protein: 13.8, carbs: 0.8, fat: 11 });
  notebook.setFoodValue('f-egg', 'kcal', 150);
  notebook.renameFood('f-egg', 'Hen egg');
  assert.deepEqual(notebook.line(line.id), { id: line.id, ...Nutrition.foodLine({ ...smallData().foods[2] }, 2, 'x') });
  assert.equal(saved.count, 3);
  undo();
  assert.deepEqual(ids(notebook), ['d1', 'l1', 't1', 'd2', 't2']);
});

test('logFood: in grams, under the last day', () => {
  const { notebook } = makeNotebook();
  notebook.logFood(notebook.food('f-oats'), 60, 'g');
  assert.deepEqual(withoutId(notebook.lines.at(-1)), OATS_LINE);
  assert.equal(notebook.lines.length, 6);
});

test('logRecipe: a line of portions of a recipe, worked out from the foods it holds now', () => {
  const { notebook, saved } = makeNotebook();
  const pancakes = notebook.recipe('r-pancakes');
  const undo = notebook.logRecipe(pancakes, 1.5);
  const line = notebook.lines.at(-1);
  assert.deepEqual(line, { id: line.id, ...Nutrition.recipeLine(pancakes, notebook.foods, 1.5) });
  assert.deepEqual(withoutId(line), { type: 'food', source: 'recipe', sourceId: 'r-pancakes', name: 'Pancakes', amount: 1.5, unit: 'x', kcal: 460, protein: 22.9, carbs: 64.6, fat: 11.3 });
  assert.equal(notebook.lines.length, 6);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
});

test('logRecipe: with a new date, its date line first', () => {
  const { notebook } = makeNotebook();
  notebook.logRecipe(notebook.recipe('r-pancakes'), 1, TODAY);
  assert.deepEqual(notebook.lines.slice(-2).map((l) => l.type === 'date' ? l.date : `${l.name} ${l.kcal}`), [TODAY, 'Pancakes 307']);
});

test('logText: your own words as a line, with or without a new date', () => {
  const { notebook, saved } = makeNotebook();
  const undo = notebook.logText('Ate out', TODAY);
  assert.deepEqual(notebook.lines.slice(-2).map(withoutId), [{ type: 'date', date: TODAY }, { type: 'text', text: 'Ate out' }]);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  notebook.logText('Coffee');
  assert.deepEqual(withoutId(notebook.lines.at(-1)), { type: 'text', text: 'Coffee' });
  assert.equal(notebook.lines.length, 6);
});

test('logMeal: the lines of a meal as they were picked, and the meal counts as logged at `when`; one undo for all', () => {
  const { notebook } = makeNotebook();
  const picked = Nutrition.mealLines(notebook.meal('m-breakfast'), notebook.foods, notebook.recipes);
  picked[1] = { ...picked[1], amount: 100, kcal: 46 }; // less milk than usual
  const undo = notebook.logMeal('m-breakfast', picked, TODAY, '2026-12-04T08:00:00.000Z');
  assert.deepEqual(notebook.lines.slice(5).map(withoutId), [{ type: 'date', date: TODAY }, ...picked]);
  assert.deepEqual(notebook.lines.slice(6).map((l) => `${l.name} ${l.amount}`), ['Pancakes 1', 'Milk 100']);
  assert.equal(notebook.meal('m-breakfast').timesLogged, 1);
  assert.equal(notebook.meal('m-breakfast').lastLoggedAt, '2026-12-04T08:00:00.000Z');
  undo();
  assert.deepEqual(notebook.data, smallData());
});

test('logMeal: a meal that is gone still logs its lines', () => {
  const { notebook } = makeNotebook();
  const undo = notebook.logMeal('nope', [OATS_LINE], null, '2026-12-04T08:00:00.000Z');
  assert.deepEqual(withoutId(notebook.lines.at(-1)), OATS_LINE);
  assert.deepEqual(notebook.meals, smallData().meals);
  undo();
  assert.deepEqual(notebook.data, smallData());
});

/* ---- Weights ---- */

test('weightOn: the weight of a date, or null', () => {
  const { notebook } = makeNotebook();
  assert.equal(notebook.weightOn('2026-12-03'), notebook.weights[1]);
  assert.equal(notebook.weightOn('2026-12-01'), notebook.weights[0]);
  assert.equal(notebook.weightOn('2026-12-02'), null);
});

test('setWeight: one weight per date, oldest first, kg to one decimal; logging again for that date changes it', () => {
  const { notebook, saved } = makeNotebook();
  notebook.setWeight('2026-12-02', 82.46);
  assert.deepEqual(notebook.weights, [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-02', kg: 82.5 }, { date: '2026-12-03', kg: 82.6 }]);
  notebook.setWeight('2026-12-02', 81.9);
  assert.deepEqual(notebook.weights, [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-02', kg: 81.9 }, { date: '2026-12-03', kg: 82.6 }]);
  notebook.setWeight(TODAY, 82);
  assert.deepEqual(notebook.weights.map((w) => w.date), ['2026-12-01', '2026-12-02', '2026-12-03', TODAY]);
  assert.equal(saved.count, 3);
});

test('setWeight: an example weight logged again becomes yours; the undo puts back the weights as they were', () => {
  const { notebook, saved } = makeNotebook();
  notebook.weights[0].example = true;
  const before = notebook.weights;
  const undo = notebook.setWeight('2026-12-01', 82.3);
  assert.deepEqual(notebook.weights, [{ date: '2026-12-01', kg: 82.3 }, { date: '2026-12-03', kg: 82.6 }]);
  assert.equal(saved.count, 1);
  undo();
  assert.equal(notebook.weights, before);
  assert.deepEqual(notebook.weights, [{ date: '2026-12-01', kg: 82.5, example: true }, { date: '2026-12-03', kg: 82.6 }]);
  assert.equal(saved.count, 2);
});

test('removeWeight: the weight of a date goes; the undo puts it back; null, and nothing changes, when that date has none', () => {
  const { notebook, saved } = makeNotebook();
  assert.equal(notebook.removeWeight('2026-12-02'), null);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 0);
  const undo = notebook.removeWeight('2026-12-01');
  assert.deepEqual(notebook.weights, [{ date: '2026-12-03', kg: 82.6 }]);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('undoWeights: an undo that puts back a list of weights', () => {
  const { notebook, saved } = makeNotebook();
  const before = notebook.weights;
  const undo = notebook.undoWeights(before);
  notebook.data.weights = [];
  undo();
  assert.equal(notebook.weights, before);
  assert.equal(saved.count, 1);
});

/* ---- The whole notebook ---- */

test('removeExamples: on a new notebook all of it goes; the undo brings all of it back, as it was', () => {
  const { notebook, saved } = makeNotebook(Notebook.exampleData(TODAY));
  const before = structuredClone(notebook.data);
  const undo = notebook.removeExamples();
  assert.deepEqual(notebook.data, empty());
  assert.equal(notebook.hasExamples(), false);
  assert.equal(saved.count, 1);
  undo();
  assert.deepEqual(notebook.data, before);
  assert.equal(saved.count, 2);
});

test('removeExamples: what you changed or use stays, and is yours', () => {
  const { notebook } = makeNotebook(Notebook.exampleData(TODAY));
  notebook.logFood(notebook.foods.find((f) => f.name === 'Oats'), 40, 'g'); // under the example date of today
  notebook.renameMeal(notebook.meals[2].id, 'My lunch'); // Bread, Cheese and Egg
  notebook.setWeight(TODAY, 82);
  notebook.removeExamples();
  assert.deepEqual(notebook.foods.map((f) => f.name), ['Bread, wholemeal', 'Cheese', 'Egg', 'Oats']);
  assert.deepEqual(notebook.recipes, []);
  assert.deepEqual(notebook.meals.map((m) => m.name), ['My lunch']);
  assert.deepEqual(notebook.lines.map((l) => (l.type === 'date' ? l.date : `${l.name} ${l.amount}`)), [TODAY, 'Oats 40']);
  assert.deepEqual(notebook.weights, [{ date: TODAY, kg: 82 }]);
  assert.equal(notebook.hasExamples(), false);
});

test('replaceAll: takes the new data, with all five lists; the undo brings the old data back', () => {
  const { notebook, saved } = makeNotebook();
  const before = notebook.data;
  const data = { version: 1, foods: [{ id: 'f-rye', name: 'Rye', per: 100, kcal: 330, protein: 9, carbs: 60, fat: 2 }] };
  const undo = notebook.replaceAll(data);
  assert.equal(notebook.data, data);
  assert.deepEqual(notebook.data, { ...empty(), foods: [{ id: 'f-rye', name: 'Rye', per: 100, kcal: 330, protein: 9, carbs: 60, fat: 2 }] });
  assert.equal(saved.count, 1);
  undo();
  assert.equal(notebook.data, before);
  assert.deepEqual(notebook.data, smallData());
  assert.equal(saved.count, 2);
});

test('reload: takes over data another tab saved, with all five lists, and does not save it again', () => {
  const { notebook, saved } = makeNotebook();
  const data = { version: 1, lines: [text('t1', 'Walk')] };
  notebook.reload(data);
  assert.equal(notebook.data, data);
  assert.deepEqual(notebook.data, { ...empty(), lines: [text('t1', 'Walk')] });
  assert.equal(saved.count, 0);
});

/* ---- Helpers that need no notebook ---- */

test('byId: the thing with this id, or null', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  assert.equal(Notebook.byId(list, 'b'), list[1]);
  assert.equal(Notebook.byId(list, 'c'), null);
  assert.equal(Notebook.byId([], 'a'), null);
});

test('numberOf: a number of a food; "piece" is the grams in one piece, 0 when it has none', () => {
  const egg = { kcal: 143, protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55 };
  assert.deepEqual(['kcal', 'protein', 'carbs', 'fat', 'piece'].map((name) => Notebook.numberOf(egg, name)), [143, 12.5, 0.7, 10, 55]);
  assert.equal(Notebook.numberOf({ kcal: 34 }, 'piece'), 0);
});

test('setPiece: the grams in one piece; 0 or null takes the piece size away', () => {
  const food = { id: 'f', name: 'Egg' };
  Notebook.setPiece(food, 55);
  assert.deepEqual(food, { id: 'f', name: 'Egg', unitGrams: 55 });
  Notebook.setPiece(food, 0);
  assert.deepEqual(food, { id: 'f', name: 'Egg' });
  Notebook.setPiece(food, 60);
  Notebook.setPiece(food, null);
  assert.deepEqual(food, { id: 'f', name: 'Egg' });
});

test('firstPlace: right under the date when the lines start with one; else the very top', () => {
  assert.equal(Notebook.firstPlace([date('d1', TODAY), text('a', 'A')]), 1);
  assert.equal(Notebook.firstPlace([date('d1', TODAY)]), 1);
  assert.equal(Notebook.firstPlace([text('a', 'A'), date('d1', TODAY)]), 0);
  assert.equal(Notebook.firstPlace([]), 0);
});

test('ready: data from an older or broken save gets the lists it lacks, empty; the lists that are there stay', () => {
  const foods = [{ id: 'f1', name: 'Oats' }];
  const data = { version: 1, foods, recipes: null, meals: 'none', lines: {} };
  assert.equal(Notebook.ready(data), data);
  assert.deepEqual(data, { ...empty(), foods: [{ id: 'f1', name: 'Oats' }] });
  assert.equal(data.foods, foods);
  assert.deepEqual(Notebook.ready({}), { foods: [], recipes: [], meals: [], lines: [], weights: [] });
});

test('listsOf: the five lists of notebook data, the very lists, and nothing else', () => {
  const data = smallData();
  const lists = Notebook.listsOf(data);
  assert.deepEqual(Object.keys(lists), LISTS);
  for (const key of LISTS) assert.equal(lists[key], data[key], key);
});

test('start: the saved notebook, made ready; with nothing saved, the example notebook of today', () => {
  const saved = { version: 1, foods: [], lines: [date('d1', '2026-12-02')] };
  assert.equal(Notebook.start(saved, TODAY), saved);
  assert.deepEqual(saved, { ...empty(), lines: [date('d1', '2026-12-02')] });
  const fresh = Notebook.start(null, TODAY);
  const example = Notebook.exampleData(TODAY);
  const shape = (data) => LISTS.map((key) => data[key].map((thing) => thing.name || thing.date));
  assert.deepEqual(shape(fresh), shape(example));
  assert.deepEqual(fresh.weights, example.weights);
});

test('withoutExamples: the example set goes, but what your own lines, recipes and meals use stays, as yours', () => {
  const example = (thing) => ({ ...thing, example: true });
  const food = (id) => ({ id, name: id, per: 100, kcal: 100, protein: 1, carbs: 1, fat: 1 });
  const recipe = (id, foodIds) => ({ id, name: id, items: foodIds.map((foodId) => ({ itemId: `i-${foodId}`, foodId, amount: 100, unit: 'g' })), portions: 1 });
  const meal = (id, items) => ({ id, name: id, items: items.map(([kind, thingId]) => ({ itemId: `i-${thingId}`, kind, id: thingId, amount: 1, unit: 'x' })), lastLoggedAt: null, timesLogged: 0 });
  const eaten = (id, source, sourceId) => ({ ...OATS_LINE, id, source, sourceId });
  const lists = {
    foods: ['f-apple', 'f-oats', 'f-milk', 'f-flour', 'f-egg', 'f-rice', 'f-butter'].map((id) => example(food(id))).concat(food('f-salt')),
    recipes: [example(recipe('r-pancakes', ['f-flour'])), example(recipe('r-risotto', ['f-rice'])), example(recipe('r-chili', [])), recipe('r-omelette', ['f-egg'])],
    meals: [example(meal('m-toast', [['food', 'f-butter']])), meal('m-brunch', [['recipe', 'r-pancakes'], ['food', 'f-milk']])],
    lines: [
      example(date('d1', '2026-12-01')), example(eaten('l1', 'food', 'f-apple')),
      example(date('d2', '2026-12-02')), example(text('t1', 'demo')), text('t2', 'mine'),
      date('d3', '2026-12-03'), eaten('l2', 'food', 'f-oats'), eaten('l3', 'recipe', 'r-chili'),
    ],
    weights: [example({ date: '2026-12-01', kg: 82.5 }), { date: '2026-12-02', kg: 82.4 }],
  };
  const given = structuredClone(lists);
  const kept = Notebook.withoutExamples(lists);
  assert.deepEqual(Object.keys(kept), LISTS);
  assert.deepEqual(kept.foods.map((f) => f.id), ['f-oats', 'f-milk', 'f-flour', 'f-egg', 'f-salt']);
  assert.deepEqual(kept.recipes.map((r) => r.id), ['r-pancakes', 'r-chili', 'r-omelette']);
  assert.deepEqual(kept.meals.map((m) => m.id), ['m-brunch']);
  assert.deepEqual(kept.lines.map((l) => l.id), ['d2', 't2', 'd3', 'l2', 'l3']);
  assert.deepEqual(kept.weights, [{ date: '2026-12-02', kg: 82.4 }]);
  for (const key of LISTS) assert.ok(kept[key].every((thing) => !('example' in thing)), key);
  assert.deepEqual(kept.foods[0], food('f-oats'));
  assert.equal(kept.foods.at(-1), lists.foods.at(-1)); // what was yours is the same thing
  assert.deepEqual(lists, given); // the lists given are left alone
});

test('keep: what is yours or used stays, and none of it is an example any more', () => {
  const own = { id: 'a' };
  const used = { id: 'b', example: true };
  const kept = Notebook.keep([own, used, { id: 'c', example: true }], new Set(['b']));
  assert.deepEqual(kept, [{ id: 'a' }, { id: 'b' }]);
  assert.equal(kept[0], own);
  assert.deepEqual(used, { id: 'b', example: true });
  assert.deepEqual(Notebook.keep([own, used], new Set()), [own]);
});

test('mine: a thing without its example mark, as a new thing; one of your own is the same thing', () => {
  const example = { id: 'a', name: 'Oats', example: true };
  assert.deepEqual(Notebook.mine(example), { id: 'a', name: 'Oats' });
  assert.equal(example.example, true);
  const own = { id: 'b', name: 'Rye' };
  assert.equal(Notebook.mine(own), own);
});

test('usedIds: the foods and recipes that food lines, meals and recipes point at', () => {
  const lines = [date('d1', TODAY), { ...OATS_LINE, id: 'l1' }, { ...OATS_LINE, id: 'l2', source: 'recipe', sourceId: 'r-chili' }, text('t1', 'Walk')];
  const meals = [{ id: 'm1', items: [{ kind: 'food', id: 'f-milk' }, { kind: 'recipe', id: 'r-pancakes' }] }, { id: 'm2', items: [] }];
  const recipes = [{ id: 'r1', items: [{ foodId: 'f-flour' }, { foodId: 'f-egg' }] }, { id: 'r2', items: [{ foodId: 'f-oats' }] }];
  assert.deepEqual(Notebook.usedIds(lines, meals, recipes), new Set(['f-oats', 'r-chili', 'f-milk', 'r-pancakes', 'f-flour', 'f-egg']));
  assert.deepEqual(Notebook.usedIds(lines, [], []), new Set(['f-oats', 'r-chili']));
  assert.deepEqual(Notebook.usedIds([], [], []), new Set());
});

test('exampleDatesInUse: the example dates with a line of your own under them', () => {
  const lines = [
    text('loose', 'above every date'),
    { ...date('d1', '2026-12-01'), example: true }, { ...text('e1', 'demo'), example: true },
    { ...date('d2', '2026-12-02'), example: true }, { ...text('e2', 'demo'), example: true }, text('mine', 'my line'),
    date('d3', '2026-12-03'), text('mine2', 'another'),
    { ...date('d4', TODAY), example: true }, text('mine3', 'and one more'),
  ];
  assert.deepEqual(Notebook.exampleDatesInUse(lines), new Set(['d2', 'd4']));
  assert.deepEqual(Notebook.exampleDatesInUse([]), new Set());
});

test('isOwnUnderExample: a line of your own under an example date', () => {
  const exampleDate = { ...date('d', TODAY), example: true };
  assert.equal(Notebook.isOwnUnderExample(text('a', 'A'), exampleDate), true);
  assert.equal(Notebook.isOwnUnderExample({ ...text('a', 'A'), example: true }, exampleDate), false);
  assert.equal(Notebook.isOwnUnderExample(text('a', 'A'), date('d', TODAY)), false);
  assert.equal(Notebook.isOwnUnderExample(text('a', 'A'), null), false);
});

test('linesWithoutExamples: the example lines go; an example date with lines of your own under it stays, as yours', () => {
  const lines = [
    { ...date('d1', '2026-11-30'), example: true }, { ...text('t1', 'demo'), example: true },
    { ...date('d2', '2026-12-01'), example: true }, { ...text('t2', 'demo'), example: true }, text('mine', 'my line'),
    date('d3', '2026-12-02'), text('mine2', 'another'),
  ];
  const kept = Notebook.linesWithoutExamples(lines);
  assert.deepEqual(kept, [date('d2', '2026-12-01'), text('mine', 'my line'), date('d3', '2026-12-02'), text('mine2', 'another')]);
  assert.equal(kept[1], lines[4]);
  assert.equal(lines[2].example, true);
});

test('exampleFood: one example food from a row of its table; a piece size only when it has one', () => {
  const egg = Notebook.exampleFood(['Egg', 100, 143, 12.5, 0.7, 10, 55]);
  assert.deepEqual(egg, { id: egg.id, name: 'Egg', per: 100, kcal: 143, protein: 12.5, carbs: 0.7, fat: 10, unitGrams: 55, example: true });
  assert.match(egg.id, /^f/);
  assert.deepEqual(withoutId(Notebook.exampleFood(['Olive oil', 1, 8.8, 0, 0, 1, 0])), { name: 'Olive oil', per: 1, kcal: 8.8, protein: 0, carbs: 0, fat: 1, example: true });
});

/* ---- What a new notebook starts with ---- */

/** The plan's table of example foods: name, per, kcal, protein, carbs, fat, one piece in grams (0: none). */
const PLAN_FOODS = [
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
];

test('exampleData: the 17 example foods of the plan, A to Z, each with its piece size when it has one', () => {
  const { foods } = Notebook.exampleData(TODAY);
  const planned = PLAN_FOODS.map(([name, per, kcal, protein, carbs, fat, piece]) => ({ name, per, kcal, protein, carbs, fat, ...(piece ? { unitGrams: piece } : {}), example: true }));
  assert.deepEqual(foods.map(withoutId), planned);
});

test('exampleData: Chili con carne and Chicken & rice, 4 portions each; one portion is 476 and 585 kcal', () => {
  const { foods, recipes } = Notebook.exampleData(TODAY);
  const nameOf = (id) => foods.find((f) => f.id === id).name;
  const ingredients = (recipe) => recipe.items.map((item) => [nameOf(item.foodId), item.amount, item.unit]);
  assert.deepEqual(recipes.map((r) => [r.name, r.portions, r.example]), [['Chili con carne', 4, true], ['Chicken & rice', 4, true]]);
  assert.deepEqual(ingredients(recipes[0]), [['Minced beef', 500, 'g'], ['Kidney beans', 400, 'g'], ['Tomatoes, tinned', 800, 'g'], ['Onion', 2, 'x'], ['Olive oil', 15, 'g']]);
  assert.deepEqual(ingredients(recipes[1]), [['Chicken breast', 700, 'g'], ['Rice, dry', 320, 'g'], ['Broccoli', 400, 'g'], ['Olive oil', 35, 'g']]);
  assert.ok(recipes.every((r) => Object.keys(r).join() === 'id,name,items,portions,example'));
  assert.ok(recipes.flatMap((r) => r.items).every((item) => Object.keys(item).join() === 'itemId,foodId,amount,unit'));
  assert.deepEqual(recipes.map((r) => Nutrition.portionKcal(r, foods)), [476, 585]);
});

test('exampleData: Breakfast oats, Chili with bread and Lunch bread, never logged; 538, 644 and 395 kcal', () => {
  const { foods, recipes, meals } = Notebook.exampleData(TODAY);
  const nameOf = (item) => (item.kind === 'recipe' ? recipes : foods).find((thing) => thing.id === item.id).name;
  const contents = (meal) => meal.items.map((item) => [item.kind, nameOf(item), item.amount, item.unit]);
  assert.deepEqual(meals.map((m) => [m.name, m.lastLoggedAt, m.timesLogged, m.example]), [
    ['Breakfast oats', null, 0, true], ['Chili with bread', null, 0, true], ['Lunch bread', null, 0, true],
  ]);
  assert.deepEqual(contents(meals[0]), [['food', 'Oats', 60, 'g'], ['food', 'Milk', 250, 'g'], ['food', 'Banana', 1, 'x'], ['food', 'Peanut butter', 15, 'g']]);
  assert.deepEqual(contents(meals[1]), [['recipe', 'Chili con carne', 1, 'x'], ['food', 'Bread, wholemeal', 2, 'x']]);
  assert.deepEqual(contents(meals[2]), [['food', 'Bread, wholemeal', 2, 'x'], ['food', 'Cheese', 40, 'g'], ['food', 'Egg', 1, 'x']]);
  assert.ok(meals.every((m) => Object.keys(m).join() === 'id,name,items,lastLoggedAt,timesLogged,example'));
  assert.ok(meals.flatMap((m) => m.items).every((item) => Object.keys(item).join() === 'itemId,kind,id,amount,unit'));
  assert.deepEqual(meals.map((m) => Nutrition.mealTotal(m, foods, recipes).kcal), [538, 644, 395]);
});

test('exampleData: the two days of screen 01, line for line: yesterday and today, 1 579 and 445 kcal', () => {
  const { foods, recipes, lines } = Notebook.exampleData(TODAY);
  const written = lines.map((l) => (l.type === 'date' ? [l.date] : [l.source, l.name, l.amount, l.unit, l.kcal]));
  assert.deepEqual(written, [
    ['2026-12-03'],
    ['food', 'Oats', 60, 'g', 223],
    ['food', 'Milk', 250, 'g', 115],
    ['recipe', 'Chili con carne', 1, 'x', 476],
    ['recipe', 'Chicken & rice', 1, 'x', 585],
    ['food', 'Quark', 300, 'g', 180],
    [TODAY],
    ['food', 'Oats', 60, 'g', 223],
    ['food', 'Milk', 250, 'g', 115],
    ['food', 'Banana', 120, 'g', 107],
  ]);
  for (const line of lines) {
    if (line.type === 'date') {
      assert.deepEqual(line, { id: line.id, type: 'date', date: line.date, example: true });
      continue;
    }
    const recipe = recipes.find((r) => r.id === line.sourceId);
    const food = foods.find((f) => f.id === line.sourceId);
    const logged = line.source === 'recipe' ? Nutrition.recipeLine(recipe, foods, line.amount) : Nutrition.foodLine(food, line.amount, line.unit);
    assert.deepEqual(line, { id: line.id, ...logged, example: true }); // the line logging it now gives
  }
  assert.deepEqual([Nutrition.dayTotals(lines.slice(0, 6)).kcal, Nutrition.dayTotals(lines.slice(6)).kcal], [1579, 445]);
});

test('exampleData: three weights: 82.5 kg three days ago, 82.6 yesterday and 82.4 today', () => {
  assert.deepEqual(Notebook.exampleData(TODAY).weights, [
    { date: '2026-12-01', kg: 82.5, example: true },
    { date: '2026-12-03', kg: 82.6, example: true },
    { date: TODAY, kg: 82.4, example: true },
  ]);
});

test('exampleData: notebook data of version 1, all of it an example, every id its own', () => {
  const data = Notebook.exampleData(TODAY);
  assert.deepEqual(Object.keys(data), ['version', ...LISTS]);
  assert.equal(data.version, 1);
  assert.deepEqual(LISTS.map((key) => data[key].length), [17, 2, 3, 10, 3]);
  for (const key of LISTS) assert.ok(data[key].every((thing) => thing.example === true), key);
  const items = data.recipes.concat(data.meals).flatMap((thing) => thing.items);
  const allIds = [...data.foods, ...data.recipes, ...data.meals, ...data.lines].map((t) => t.id).concat(items.map((item) => item.itemId));
  assert.equal(new Set(allIds).size, allIds.length);
  assert.equal(allIds.length, 17 + 2 + 3 + 10 + 18);
});

test('exampleData: dated back from today, also over the turn of a year', () => {
  const { lines, weights } = Notebook.exampleData('2027-01-01');
  assert.deepEqual(lines.filter((l) => l.type === 'date').map((l) => l.date), ['2026-12-31', '2027-01-01']);
  assert.deepEqual(weights.map((w) => w.date), ['2026-12-29', '2026-12-31', '2027-01-01']);
});

test('exampleData: without a date, today is the date on the clock', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 4, 9, 30) });
  const { lines, weights } = Notebook.exampleData();
  assert.deepEqual(lines.filter((l) => l.type === 'date').map((l) => l.date), ['2026-12-03', TODAY]);
  assert.deepEqual(weights.map((w) => w.date), ['2026-12-01', '2026-12-03', TODAY]);
});

test('new ids start with their kind, whatever the clock says: f, r, m, i and l', (t) => {
  // Date.now() in base 36 starts with "m" until about 2029, which would hide a missing prefix.
  t.mock.method(Date, 'now', () => 0);
  const { notebook } = makeNotebook();
  assert.match(notebook.addFood('Rye').id, /^f0/);
  assert.match(notebook.addRecipe('Stew').id, /^r0/);
  assert.match(notebook.addMeal('Lunch').id, /^m0/);
  assert.match(notebook.addRecipeItem('r-porridge', { foodId: 'f-oats', amount: 50, unit: 'g' }).itemId, /^i0/);
  assert.match(notebook.addMealItem('m-snack', { kind: 'food', id: 'f-egg', amount: 1, unit: 'x' }).itemId, /^i0/);
  assert.match(notebook.addLine({ type: 'text', text: 'Bike' }).id, /^l0/);
  assert.match(notebook.addLineAfter('d1', { type: 'text', text: 'Coffee' }).id, /^l0/);
  notebook.logText('Run', TODAY);
  assert.deepEqual(notebook.lines.slice(-2).map((l) => l.id.slice(0, 2)), ['l0', 'l0']);
  const data = Notebook.exampleData(TODAY);
  const prefixes = (things, key = 'id') => [...new Set(things.map((thing) => thing[key].slice(0, 2)))];
  assert.deepEqual(prefixes(data.foods), ['f0']);
  assert.deepEqual(prefixes(data.recipes), ['r0']);
  assert.deepEqual(prefixes(data.meals), ['m0']);
  assert.deepEqual(prefixes(data.recipes.concat(data.meals).flatMap((thing) => thing.items), 'itemId'), ['i0']);
  assert.deepEqual(prefixes(data.lines), ['l0']);
});

/* ---- Every change is saved ---- */

/**
 * A notebook that remembers what it saved last, as text, so a change made after a save shows up as a difference.
 * Part of it is the example set: Oats and Salt, Pancakes, Breakfast, the first date with its Oats line, the first weight.
 * After every change, and after its undo, what was saved must be the notebook as it now is:
 * a change that is not saved is gone after a reload. An undo puts back exactly what was there, example marks too.
 */
function makeWatched() {
  const data = smallData();
  for (const thing of [data.foods[0], data.foods[4], data.recipes[1], data.meals[0], data.lines[0], data.lines[1], data.weights[0]]) Object.assign(thing, { example: true });
  const watched = { saved: null, notebook: null };
  watched.notebook = new Notebook(data, { onSave: (saved) => { watched.saved = JSON.stringify(saved); } });
  return watched;
}

const CHANGES = {
  addTo: (n) => n.addTo('foods', { id: 'f-rye', name: 'Rye', per: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 }),
  change: (n) => n.change('recipes', 'r-pancakes', (recipe) => { recipe.portions = 3; }),
  removeFrom: (n) => n.removeFrom('foods', 'f-oats'),
  addFood: (n) => n.addFood('Rye'),
  renameFood: (n) => n.renameFood('f-oats', 'Rolled oats'),
  setFoodValue: (n) => n.setFoodValue('f-oats', 'kcal', 380),
  setFoodPer: (n) => n.setFoodPer('f-salt', 100),
  setFoodPiece: (n) => n.setFoodPiece('f-egg', 0),
  setFoodNumber: (n) => n.setFoodNumber('f-oats', 'piece', 40),
  removeFood: (n) => n.removeFood('f-oats'),
  addRecipe: (n) => n.addRecipe('Stew'),
  renameRecipe: (n) => n.renameRecipe('r-pancakes', 'Crepes'),
  addRecipeItem: (n) => n.addRecipeItem('r-porridge', { foodId: 'f-oats', amount: 50, unit: 'g' }),
  changeRecipeItem: (n) => n.changeRecipeItem('r-pancakes', 'i-egg', { foodId: 'f-egg', amount: 3, unit: 'x' }),
  moveRecipeItem: (n) => n.moveRecipeItem('r-pancakes', 'i-milk', 0),
  removeRecipeItem: (n) => n.removeRecipeItem('r-pancakes', 'i-flour'),
  setPortions: (n) => n.setPortions('r-pancakes', 4),
  removeRecipe: (n) => n.removeRecipe('r-porridge'),
  addMeal: (n) => n.addMeal('Lunch'),
  renameMeal: (n) => n.renameMeal('m-snack', 'Treat'),
  addMealItem: (n) => n.addMealItem('m-snack', { kind: 'food', id: 'f-egg', amount: 1, unit: 'x' }),
  changeMealItem: (n) => n.changeMealItem('m-breakfast', 'i-glass', { kind: 'food', id: 'f-milk', amount: 300, unit: 'g' }),
  moveMealItem: (n) => n.moveMealItem('m-breakfast', 'i-glass', 0),
  removeMealItem: (n) => n.removeMealItem('m-breakfast', 'i-cakes'),
  removeMeal: (n) => n.removeMeal('m-breakfast'),
  markMealLogged: (n) => n.markMealLogged('m-breakfast', '2026-12-04T08:00:00.000Z'),
  addNamed: (n) => n.addNamed('recipe', 'Stew'),
  rename: (n) => n.rename('meal', 'm-breakfast', 'Big breakfast'),
  removeNamed: (n) => n.removeNamed('meal', 'm-breakfast'),
  addItem: (n) => n.addItem('meals', 'm-snack', { kind: 'recipe', id: 'r-porridge', amount: 1, unit: 'x' }),
  changeItem: (n) => n.changeItem('recipes', 'r-pancakes', 'i-milk', { foodId: 'f-milk', amount: 250, unit: 'g' }),
  moveItem: (n) => n.moveItem('meals', 'm-breakfast', 'i-cakes', 1),
  removeItem: (n) => n.removeItem('meals', 'm-breakfast', 'i-glass'),
  addLine: (n) => n.addLine({ type: 'text', text: 'Bike' }),
  addLineAfter: (n) => n.addLineAfter('d1', { type: 'text', text: 'Coffee' }),
  moveLine: (n) => n.moveLine('t2', 1),
  startDay: (n) => n.startDay(TODAY),
  replaceLine: (n) => n.replaceLine('l1', { type: 'text', text: 'Oats' }),
  removeLine: (n) => n.removeLine('l1'),
  removeDay: (n) => n.removeDay('d1'),
  logLines: (n) => n.logLines([{ type: 'text', text: 'Coffee' }, OATS_LINE], TODAY),
  logFood: (n) => n.logFood(n.food('f-egg'), 2, 'x'),
  logRecipe: (n) => n.logRecipe(n.recipe('r-pancakes'), 1, TODAY),
  logText: (n) => n.logText('Coffee'),
  logMeal: (n) => n.logMeal('m-breakfast', Nutrition.mealLines(n.meal('m-breakfast'), n.foods, n.recipes), TODAY, '2026-12-04T08:00:00.000Z'),
  setWeight: (n) => n.setWeight('2026-12-01', 82.3),
  removeWeight: (n) => n.removeWeight('2026-12-01'),
  removeExamples: (n) => n.removeExamples(),
  replaceAll: (n) => n.replaceAll({ version: 1 }),
};

/** The changes that return their undo, as their doc comments say. */
const WITH_UNDO = new Set([
  'removeFrom', 'removeFood', 'removeRecipeItem', 'removeRecipe', 'removeMealItem', 'removeMeal', 'markMealLogged', 'removeNamed', 'removeItem',
  'removeLine', 'removeDay', 'logLines', 'logFood', 'logRecipe', 'logText', 'logMeal', 'setWeight', 'removeWeight', 'removeExamples', 'replaceAll',
]);

for (const [name, change] of Object.entries(CHANGES)) {
  test(`${name}: the change is saved${WITH_UNDO.has(name) ? ', and so is its undo, which puts back exactly what was there' : ''}`, () => {
    const watched = makeWatched();
    const { notebook } = watched;
    const before = structuredClone(notebook.data);

    const undo = change(notebook);
    assert.notDeepEqual(notebook.data, before, 'the change changed something');
    assert.equal(watched.saved, JSON.stringify(notebook.data), 'saved after the change');
    assert.equal(typeof undo === 'function', WITH_UNDO.has(name), 'an undo, where there should be one');

    if (typeof undo === 'function') {
      watched.saved = null;
      undo();
      assert.deepEqual(notebook.data, before, 'the undo puts it back');
      assert.equal(watched.saved, JSON.stringify(before), 'saved after the undo');
    }
  });
}

test('every method of Notebook that changes data is in the list of changes above', () => {
  // What only reads; save itself; the undo maker; and reload, which takes over data that is saved already.
  const notChanges = ['constructor', 'foods', 'recipes', 'meals', 'lines', 'weights', 'save', 'line', 'food', 'recipe', 'meal', 'thing', 'hasExamples',
    'usersOf', 'named', 'nameTaken', 'foodNameTaken', 'recipeNameTaken', 'mealNameTaken', 'item', 'weightOn', 'undoWeights', 'reload'];
  const methods = Object.getOwnPropertyNames(Notebook.prototype).filter((key) => !notChanges.includes(key));
  assert.deepEqual(methods.sort(), Object.keys(CHANGES).sort());
});

test('undo after undo: each undo puts back its own change, newest first, back to how it was', () => {
  const watched = makeWatched();
  const { notebook } = watched;
  const before = structuredClone(notebook.data);
  const undos = [
    notebook.removeLine('t1'),
    notebook.removeRecipeItem('r-pancakes', 'i-egg'),
    notebook.logFood(notebook.food('f-milk'), 200, 'g', TODAY),
    notebook.markMealLogged('m-breakfast', '2026-12-04T08:00:00.000Z'),
    notebook.removeDay('d2'),
    notebook.setWeight(TODAY, 82.1),
    notebook.removeWeight('2026-12-01'),
    notebook.removeMeal('m-snack'),
    notebook.removeExamples(),
  ];
  for (const undo of undos.reverse()) undo();
  assert.deepEqual(notebook.data, before);
  assert.equal(watched.saved, JSON.stringify(before));
});
