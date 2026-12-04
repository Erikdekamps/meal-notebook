/** The page of a recipe (what goes in, how many portions) and of a meal (the lines it writes). */
import { test, expect, RULES } from './fixtures.js';
import {
  actionButton, backTo, caption, expectSheetClosed, expectSheetOpen, expectWheel, find, holdAndDrag, kindButton, lastDay,
  openApp, openFood, openFoodList, openFromFoodList, options, pick, sheetText, swipeAway, toast,
} from './app.js';

const recipeItems = (page) => page.locator('#recipeItems .row .name');
const mealItems = (page) => page.locator('#mealItems .row .name');
const item = (page, list, name) => page.locator(`#${list} .row`).filter({ has: page.getByText(name, { exact: true }) });

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test.describe('a recipe', () => {
  test('what goes in, how many portions, and what one portion is worth', async ({ page }) => {
    await openFromFoodList(page, 'recipe', 'Chili con carne');
    await expect(recipeItems(page)).toHaveText(['Minced beef', 'Kidney beans', 'Tomatoes, tinned', 'Onion', 'Olive oil']);
    await expect(page.locator('#recipeItems .mark')).toHaveText(['500 g', '400 g', '800 g', '× 2', '15 g']);
    await expect(page.locator('#portionsValue')).toHaveText('4');
    await expect(page.locator('#recipeWorked .stat-line')).toHaveText(['one portion476 kcal', 'the whole recipe1 904 kcal']);
  });

  test('more or fewer portions change what one portion is worth', async ({ page }) => {
    await openFromFoodList(page, 'recipe', 'Chili con carne');
    await page.getByRole('button', { name: 'One portion more' }).click();
    await expect(page.locator('#portionsValue')).toHaveText('5');
    await expect(page.locator('#recipeWorked .stat-line').first()).toHaveText('one portion381 kcal');
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'One portion less' }).click();
    await expect(page.locator('#portionsValue')).toHaveText('1');
    await expect(page.getByRole('button', { name: 'One portion less' })).toBeDisabled();
    await backTo(page, 'foodList');
    await expect(item(page, 'recipeList', 'Chili con carne').locator('.mark')).toHaveText('1 904');
  });

  test('add an ingredient: find the food, set the amount, Add', async ({ page }) => {
    await openFromFoodList(page, 'recipe', 'Chicken & rice');
    await page.getByRole('button', { name: 'tap to add an ingredient' }).click();
    await expectSheetOpen(page);
    await expect(page.locator('#sheetKinds')).toBeHidden(); // only foods go in a recipe
    await find(page, 'food', 'onion', 'Onion');
    await pick(page, 'Unit', 'piece');
    await expectWheel(page, 'Amount of Onion', '1½'); // 100 g is about 1½ onions of 75 g
    await pick(page, 'Amount of Onion', '1');
    await expect(actionButton(page)).toHaveText('Add 1 piece');
    await expect(page.locator('#recipeAddRow .is-pencil')).toContainText('Onion'); // in pencil until it is added
    await actionButton(page).click();
    await expectSheetOpen(page); // ready for the next one
    await page.keyboard.press('Escape');
    await expectSheetClosed(page);
    await expect(recipeItems(page)).toHaveText(['Chicken breast', 'Rice, dry', 'Broccoli', 'Olive oil', 'Onion']);
    await expect(page.locator('#recipeWorked .stat-line').first()).toHaveText('one portion593 kcal');
  });

  test('tap an ingredient to change its amount; drag it left to take it out, with undo', async ({ page, isMobile }) => {
    await openFromFoodList(page, 'recipe', 'Chili con carne');
    await item(page, 'recipeItems', 'Olive oil').click();
    await expectWheel(page, 'Amount of Olive oil', '15');
    await pick(page, 'Amount of Olive oil', '20');
    await expect(actionButton(page)).toHaveText('Save 20 g');
    await actionButton(page).click();
    await expectSheetClosed(page);
    await expect(item(page, 'recipeItems', 'Olive oil').locator('.mark')).toHaveText('20 g');

    await swipeAway(page, item(page, 'recipeItems', 'Kidney beans'), { touch: isMobile });
    await expect(toast(page)).toContainText('Taken out');
    await expect(recipeItems(page)).toHaveText(['Minced beef', 'Tomatoes, tinned', 'Onion', 'Olive oil']);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(recipeItems(page)).toHaveText(['Minced beef', 'Kidney beans', 'Tomatoes, tinned', 'Onion', 'Olive oil']);
  });

  test('hold an ingredient to move it', async ({ page, isMobile }) => {
    await openFromFoodList(page, 'recipe', 'Chili con carne');
    await holdAndDrag(page, item(page, 'recipeItems', 'Olive oil'), item(page, 'recipeItems', 'Minced beef'), { touch: isMobile });
    await expect(recipeItems(page)).toHaveText(['Olive oil', 'Minced beef', 'Kidney beans', 'Tomatoes, tinned', 'Onion']);
  });

  test('rename a recipe: tap the title', RULES, async ({ page }) => {
    await openFromFoodList(page, 'recipe', 'Chili con carne');
    await page.getByRole('button', { name: 'Chili con carne: tap to change the name' }).click();
    await page.getByRole('textbox', { name: 'Name of the recipe' }).fill('Chili sin carne');
    await page.keyboard.press('Enter');
    await expect(page.locator('#recipeTitle')).toHaveText('Chili sin carne');
  });

  test('pieces of a food that lost its piece size count as nothing, and say so', RULES, async ({ page }) => {
    await openFood(page, 'Onion');
    await page.locator('#foodBody [data-edit="piece"]').click();
    await page.getByRole('textbox', { name: 'Grams in one piece' }).fill('');
    await page.keyboard.press('Enter');
    await page.locator('#foodBody .stat-link').filter({ hasText: 'Chili con carne' }).click();
    await expect(item(page, 'recipeItems', 'Onion')).toContainText('no piece size');
    await expect(page.locator('#recipeWorked .stat-line').first()).toHaveText('one portion461 kcal');
  });

  test('a new recipe can be logged once it holds something', RULES, async ({ page }) => {
    await openFoodList(page);
    await page.getByRole('button', { name: 'tap here to add a recipe' }).click();
    await page.getByRole('textbox', { name: 'Name of the new recipe' }).fill('Porridge');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'tap to add an ingredient' }).click();
    await find(page, 'food', 'oats', 'Oats');
    await actionButton(page).click();
    await page.keyboard.press('Escape');
    await backTo(page, 'foodList');
    await page.getByRole('button', { name: 'Notebook', exact: true }).click();
    await page.getByRole('button', { name: 'tap to add a line' }).click();
    await kindButton(page, 'recipe').click();
    await sheetText(page).fill('porr');
    await expect(options(page).first()).toContainText('223 kcal per portion'); // 60 g of oats: the amount oats were logged with last
  });
});

test.describe('a meal', () => {
  test('the lines it writes, their total, and how many', async ({ page }) => {
    await openFromFoodList(page, 'meal', 'Breakfast oats');
    await expect(mealItems(page)).toHaveText(['Oats', 'Milk', 'Banana', 'Peanut butter']);
    await expect(page.locator('#mealItems .nums')).toHaveText(['60 g', '250 g', '× 1', '15 g']);
    await expect(page.locator('#mealItems .mark')).toHaveText(['223', '115', '107', '93']);
    await expect(page.locator('#mealTotal')).toHaveText('total538 kcal');
    await expect(page.locator('#mealCount')).toHaveText('logged as 4 lines');
  });

  test('add a recipe to a meal, change it, take it out', async ({ page, isMobile }) => {
    await openFromFoodList(page, 'meal', 'Lunch bread');
    await expect(page.locator('#mealTotal')).toHaveText('total395 kcal');
    await page.getByRole('button', { name: 'tap to add a food or a recipe' }).click();
    await find(page, 'recipe', 'chick', 'Chicken & rice');
    await expect(actionButton(page)).toHaveText('Add 1 portion');
    await actionButton(page).click();
    await page.keyboard.press('Escape');
    await expect(mealItems(page)).toHaveText(['Bread, wholemeal', 'Cheese', 'Egg', 'Chicken & rice']);
    await expect(page.locator('#mealTotal')).toHaveText('total980 kcal');
    await expect(page.locator('#mealCount')).toHaveText('logged as 4 lines');

    await item(page, 'mealItems', 'Chicken & rice').click();
    await pick(page, 'Amount of Chicken & rice', '½');
    await expect(caption(page)).toHaveText('a recipe is logged in portions · one is 585 kcal · was 1 portion, 585 kcal');
    await expect(actionButton(page)).toHaveText('Save ½ portion');
    await actionButton(page).click();
    await expect(page.locator('#mealTotal')).toHaveText('total688 kcal');

    await swipeAway(page, item(page, 'mealItems', 'Chicken & rice'), { touch: isMobile });
    await expect(toast(page)).toContainText('Taken out');
    await expect(page.locator('#mealTotal')).toHaveText('total395 kcal');
  });

  test('hold a line to move it; a meal is logged in this order', async ({ page, isMobile }) => {
    await openFromFoodList(page, 'meal', 'Lunch bread');
    await holdAndDrag(page, item(page, 'mealItems', 'Egg'), item(page, 'mealItems', 'Bread, wholemeal'), { touch: isMobile });
    await expect(mealItems(page)).toHaveText(['Egg', 'Bread, wholemeal', 'Cheese']);
    await backTo(page, 'foodList');
    await page.getByRole('button', { name: 'Notebook', exact: true }).click();
    await page.getByRole('button', { name: 'tap to add a line' }).click();
    await find(page, 'meal', 'lunch', 'Lunch bread');
    await actionButton(page).click();
    await page.keyboard.press('Escape');
    expect((await lastDay(page)).slice(-3)).toEqual(['Egg', 'Bread, wholemeal', 'Cheese']);
  });

  test('rename a meal: tap the title; a tap on the paper keeps the new name', RULES, async ({ page }) => {
    await openFromFoodList(page, 'meal', 'Breakfast oats');
    await page.getByRole('button', { name: 'Breakfast oats: tap to change the name' }).click();
    await page.getByRole('textbox', { name: 'Name of the meal' }).fill('Big breakfast');
    await page.locator('#mealCount').click(); // the paper: the field closes and keeps what it says
    await expect(page.locator('#mealTitle')).toHaveText('Big breakfast');
    await expect(page.getByRole('textbox', { name: 'Name of the meal' })).toHaveCount(0);
  });

  test('an empty meal says so, and can not be logged', RULES, async ({ page }) => {
    await openFoodList(page);
    await page.getByRole('button', { name: 'tap here to add a meal' }).click();
    await page.getByRole('textbox', { name: 'Name of the new meal' }).fill('Snacks');
    await page.keyboard.press('Enter');
    await expect(page.locator('#mealTitle')).toHaveText('Snacks');
    await expect(page.locator('#mealCount')).toHaveText('nothing in it yet');
    await backTo(page, 'foodList');
    await page.getByRole('button', { name: 'Notebook', exact: true }).click();
    await page.getByRole('button', { name: 'tap to add a line' }).click();
    await kindButton(page, 'meal').click();
    await sheetText(page).fill('snack');
    await expect(page.locator('#sheetListLabel')).toHaveText('no meal called that');
  });
});
