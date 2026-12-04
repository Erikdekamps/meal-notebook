/** The food list tab, the page of all foods, and the page of one food. */
import { test, expect, RULES } from './fixtures.js';
import {
  appData, backTo, expectSheetOpen, find, logLine, openAddLine, openApp, openFood, openFoodList, openFoods, row, swipeAway, toast,
} from './app.js';

const listRows = (page, id) => page.locator(`#${id} .row .name`);
const foodRows = (page) => page.locator('#foodRows .row .name');
const infoRows = (page) => page.locator('#foodBody .info');
const numberButton = (page, name) => page.locator(`#foodBody [data-edit="${name}"]`);

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test.describe('the food list', () => {
  test('recipes and meals A to Z, and how many foods there are', async ({ page }) => {
    await openFoodList(page);
    await expect(listRows(page, 'recipeList')).toHaveText(['Chicken & rice', 'Chili con carne']);
    await expect(page.locator('#recipeList .mark')).toHaveText(['585', '476']);
    await expect(listRows(page, 'mealList')).toHaveText(['Breakfast oats', 'Chili with bread', 'Lunch bread']);
    await expect(page.locator('#mealList .mark')).toHaveText(['4 lines', '2 lines', '3 lines']);
    await expect(page.locator('#foodCount')).toHaveText('17');
  });

  test('add a recipe: type its name on the line, Enter opens its page', async ({ page }) => {
    await openFoodList(page);
    await page.getByRole('button', { name: 'tap here to add a recipe' }).click();
    await page.getByRole('textbox', { name: 'Name of the new recipe' }).fill('Pancakes');
    await page.keyboard.press('Enter');
    await expect(page.locator('#recipeTitle')).toHaveText('Pancakes');
    await expect(page.locator('#portionsValue')).toHaveText('1');
    await backTo(page, 'foodList');
    await expect(listRows(page, 'recipeList')).toHaveText(['Chicken & rice', 'Chili con carne', 'Pancakes']);
  });

  test('a name that is taken: the field shakes and stays, the toast says why', async ({ page }) => {
    await openFoodList(page);
    await page.getByRole('button', { name: 'tap here to add a meal' }).click();
    const field = page.getByRole('textbox', { name: 'Name of the new meal' });
    await field.fill('lunch BREAD');
    await page.keyboard.press('Enter');
    await expect(toast(page)).toContainText('There is a meal called that already');
    await expect(field).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'tap here to add a meal' })).toBeVisible();
    await expect(listRows(page, 'mealList')).toHaveCount(3);
  });

  test('an empty name makes nothing', RULES, async ({ page }) => {
    await openFoodList(page);
    await page.getByRole('button', { name: 'tap here to add a food' }).click();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'tap here to add a food' })).toBeVisible();
    await expect(page.locator('#foodCount')).toHaveText('17');
  });

  test('a meal can be removed, with undo; a recipe in a meal can not', async ({ page, isMobile }) => {
    await openFoodList(page);
    await swipeAway(page, page.locator('#mealList .row').filter({ hasText: 'Chili with bread' }), { touch: isMobile });
    await expect(toast(page)).toContainText('Meal removed');
    await expect(listRows(page, 'mealList')).toHaveText(['Breakfast oats', 'Lunch bread']);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(listRows(page, 'mealList')).toHaveText(['Breakfast oats', 'Chili with bread', 'Lunch bread']);

    await swipeAway(page, page.locator('#recipeList .row').filter({ hasText: 'Chili con carne' }), { touch: isMobile });
    await expect(toast(page)).toContainText('Chili con carne is in Chili with bread');
    await expect(listRows(page, 'recipeList')).toHaveText(['Chicken & rice', 'Chili con carne']);

    await swipeAway(page, page.locator('#recipeList .row').filter({ hasText: 'Chicken & rice' }), { touch: isMobile });
    await expect(toast(page)).toContainText('Recipe removed');
    await expect(listRows(page, 'recipeList')).toHaveText(['Chili con carne']);
  });

  test('a line logged from a recipe keeps its kcal when the recipe is gone', RULES, async ({ page }) => {
    await openFoodList(page);
    await swipeAway(page, page.locator('#recipeList .row').filter({ hasText: 'Chicken & rice' }), { touch: false });
    await page.getByRole('button', { name: 'Notebook', exact: true }).click();
    await expect(row(page, 'Chicken & rice').locator('.mark')).toHaveText('585');
  });
});

test.describe('all foods', () => {
  test('A to Z with kcal per 100 g; typing finds, Escape shows all again', async ({ page }) => {
    await openFoods(page);
    await expect(page.locator('#foodsHeading')).toHaveText('A to Z');
    await expect(foodRows(page)).toHaveCount(17);
    await expect(page.locator('#foodRows .row').filter({ hasText: 'Olive oil' }).locator('.mark')).toHaveText('880');

    await page.getByRole('button', { name: 'type here to find a food' }).click();
    await page.keyboard.type('br');
    await expect(page.locator('#foodsHeading')).toHaveText('3 foods');
    await expect(foodRows(page)).toHaveText(['Bread, wholemeal', 'Broccoli', 'Chicken breast']);
    await page.keyboard.press('Escape');
    await expect(page.locator('#foodsHeading')).toHaveText('A to Z');
    await expect(foodRows(page)).toHaveCount(17);
  });

  test('what is typed stays after Enter, so a tap on a food opens it', async ({ page }) => {
    await openFoods(page);
    await page.getByRole('button', { name: 'type here to find a food' }).click();
    await page.keyboard.type('chi');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Find a food: chi' })).toBeVisible();
    await expect(foodRows(page)).toHaveText(['Chicken breast']);
    await page.locator('#foodRows .row').first().click();
    await expect(page.locator('#foodTitle')).toHaveText('Chicken breast');
  });

  test('add a food: it starts per 100 g with all numbers 0', async ({ page }) => {
    await openFoods(page);
    await page.getByRole('button', { name: 'tap here to add a food' }).click();
    await page.getByRole('textbox', { name: 'Name of the new food' }).fill('Yoghurt');
    await page.keyboard.press('Enter');
    await expect(page.locator('#foodTitle')).toHaveText('Yoghurt');
    await expect(infoRows(page)).toHaveText(['kcal0', 'protein0 g', 'carbs0 g', 'fat0 g', 'one piecenonegrams only']);
    await expect(page.getByRole('radio', { name: '100 g' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('button', { name: 'remove this food' })).toBeVisible();
  });

  test('a food in a recipe can not be removed; one in nothing can, with undo', async ({ page, isMobile }) => {
    await openFoods(page);
    await swipeAway(page, page.locator('#foodRows .row').filter({ hasText: 'Olive oil' }), { touch: isMobile });
    await expect(toast(page)).toContainText('Olive oil is in Chicken & rice and Chili con carne');
    await expect(foodRows(page)).toHaveCount(17);

    await swipeAway(page, page.locator('#foodRows .row').filter({ hasText: 'Apple' }), { touch: isMobile });
    await expect(toast(page)).toContainText('Food removed');
    await expect(foodRows(page)).toHaveCount(16);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(foodRows(page)).toHaveCount(17);
  });
});

test.describe('one food', () => {
  test('its numbers per 100 g, its piece, what uses it and when it was logged last', async ({ page }) => {
    await logLine(page, { typed: 'egg', name: 'Egg', unit: 'piece', amount: '2' });
    await openFood(page, 'Egg');
    await expect(page.getByRole('radio', { name: '100 g' })).toHaveAttribute('aria-checked', 'true');
    await expect(infoRows(page)).toHaveText(['kcal143', 'protein12.5 g', 'carbs0.7 g', 'fat10 g', 'one piece55 g79 kcal', '4/12 vr× 2']);
    await expect(page.locator('#foodBody .stat-link')).toHaveText(['Lunch breadmeal']);
    await expect(page.locator('#foodBody .stat-line')).toHaveText('used in a meal, so it stays');

    await page.locator('#foodBody .stat-link').click();
    await expect(page.locator('#mealTitle')).toHaveText('Lunch bread');
  });

  test('a number: tap it, type, Enter saves; the check shows it per 100 g', async ({ page }) => {
    await openFood(page, 'Olive oil');
    await expect(page.getByRole('radio', { name: '1 g' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#foodBody [data-check="kcal"]')).toHaveText('880 / 100 g');
    await numberButton(page, 'kcal').click();
    const field = page.getByRole('textbox', { name: 'kcal per 1 g' });
    await expect(page.locator('#foodBody .stat-line').last()).toHaveText('Enter saves, Escape leaves it');
    await field.fill('9');
    await expect(page.locator('#foodBody [data-check="kcal"]')).toHaveText('900 / 100 g');
    await page.keyboard.press('Enter');
    await expect(numberButton(page, 'kcal')).toHaveText('9');
    expect((await appData(page)).foods.find((f) => f.name === 'Olive oil').kcal).toBe(9);
  });

  test('Escape leaves a number as it was; a number out of range is refused', async ({ page }) => {
    await openFood(page, 'Banana');
    await numberButton(page, 'protein').click();
    await page.getByRole('textbox', { name: 'protein per 100 g' }).fill('7');
    await page.keyboard.press('Escape');
    await expect(numberButton(page, 'protein')).toHaveText('1.1 g');

    await numberButton(page, 'fat').click();
    await page.getByRole('textbox', { name: 'fat per 100 g' }).fill('150');
    await page.keyboard.press('Enter');
    await expect(toast(page)).toBeVisible();
    await expect(numberButton(page, 'fat')).toHaveText('0.3 g');
  });

  test('the piece size: set one, or empty it for grams only', RULES, async ({ page }) => {
    await openFood(page, 'Cheese');
    await expect(numberButton(page, 'piece')).toHaveText('none');
    await numberButton(page, 'piece').click();
    await page.getByRole('textbox', { name: 'Grams in one piece' }).fill('20');
    await page.keyboard.press('Enter');
    await expect(numberButton(page, 'piece')).toHaveText('20 g');
    await expect(page.locator('#foodBody [data-check="piece"]')).toHaveText('74 kcal');

    await numberButton(page, 'piece').click();
    await page.getByRole('textbox', { name: 'Grams in one piece' }).fill('');
    await page.keyboard.press('Enter');
    await expect(numberButton(page, 'piece')).toHaveText('none');
  });

  test('per 1 g or per 100 g: the numbers stay, what they mean changes', RULES, async ({ page }) => {
    await openFood(page, 'Apple');
    await page.getByRole('radio', { name: '1 g' }).click();
    await expect(page.getByRole('radio', { name: '1 g' })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#foodBody [data-check="kcal"]')).toHaveText('5200 / 100 g');
    await page.getByRole('radio', { name: '100 g' }).click();
    await expect(page.locator('#foodBody [data-check="kcal"]')).toHaveText('');
  });

  test('rename: tap the title; a taken name is refused', RULES, async ({ page }) => {
    await openFood(page, 'Apple');
    await page.getByRole('button', { name: 'Apple: tap to change the name' }).click();
    const field = page.getByRole('textbox', { name: 'Name of the food' });
    await field.fill('Banana');
    await page.keyboard.press('Enter');
    await expect(toast(page)).toContainText('There is a food called that already');
    await field.fill('Green apple');
    await page.keyboard.press('Enter');
    await expect(page.locator('#foodTitle')).toHaveText('Green apple');
    await backTo(page, 'foods');
    await expect(foodRows(page).first()).toHaveText('Banana');
    await expect(page.locator('#foodRows .row').filter({ hasText: 'Green apple' })).toHaveCount(1);
  });

  test('remove this food: back to all foods, with undo', async ({ page }) => {
    await openFood(page, 'Apple');
    await page.getByRole('button', { name: 'remove this food' }).click();
    await expect(page.locator('#foods')).toBeVisible();
    await expect(toast(page)).toContainText('Food removed');
    await expect(foodRows(page)).toHaveCount(16);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(foodRows(page)).toHaveCount(17);
  });

  test('a food page that is gone shows the page above it', RULES, async ({ page }) => {
    await openFood(page, 'Apple');
    await page.evaluate(() => {
      const app = /** @type {any} */ (window).MN.app.app;
      app.notebook.removeFood(app.current.id);
      app.show(app.current);
    });
    await expect(page.locator('#foods')).toBeVisible();
  });

  test('a new food can be logged at once', RULES, async ({ page }) => {
    await openFoods(page);
    await page.getByRole('button', { name: 'tap here to add a food' }).click();
    await page.getByRole('textbox', { name: 'Name of the new food' }).fill('Soup');
    await page.keyboard.press('Enter');
    await numberButton(page, 'kcal').click();
    await page.getByRole('textbox', { name: 'kcal per 100 g' }).fill('50');
    await page.keyboard.press('Enter');
    await backTo(page, 'foods');
    await backTo(page, 'foodList');
    await page.getByRole('button', { name: 'Notebook', exact: true }).click();
    await openAddLine(page);
    await find(page, 'food', 'soup', 'Soup');
    await expectSheetOpen(page);
    await expect(page.locator('#sheetCaption')).toHaveText('100 g is 50 kcal');
  });
});
