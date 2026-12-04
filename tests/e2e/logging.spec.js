/** Logging food on the paper: find it by typing, set the amount on the wheels, log; recipes, meals and your own words. */
import { test, expect, RULES } from './fixtures.js';
import {
  EXAMPLE_TODAY, actionButton, amountOf, caption, expectSheetClosed, expectSheetOpen, expectWheel, find, kindButton, lastDay,
  lastTotal, logLine, openAddLine, openApp, options, pick, row, sheetText, startWith, swipeAway, toast,
} from './app.js';

test.describe('the example notebook', () => {
test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('the example notebook: yesterday and today, each with its total against the goal', async ({ page }) => {
  await expect(page.locator('#lines .row--date .row-content')).toHaveText(['3/12do', '4/12vr']);
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  await expect(page.locator('#lines .total-row .mark')).toHaveText(['1 579 of 2 200 kcal', '445 of 2 200 kcal']);
  await expect(page.getByRole('button', { name: 'tap to add a line' })).toBeVisible();
});

test('log a food: type a few letters, pick it, turn the wheels, log', async ({ page }) => {
  await openAddLine(page);
  await expect(page.locator('#sheetListLabel')).toHaveText('last logged');
  await expect(options(page).locator('.option-name')).toHaveText(['Oats', 'Milk', 'Banana', 'Quark']);

  await sheetText(page).fill('br');
  await expect(page.locator('#sheetListLabel')).toHaveText('3 foods');
  await expect(options(page).locator('.option-name')).toHaveText(['Bread, wholemeal', 'Broccoli', 'Chicken breast']);
  await expect(options(page).first().locator('.option-note')).toHaveText('240 kcal per 100 g');
  await options(page).first().click();

  // Never logged: 1 × 100 g. The line shows in pencil on the paper while the wheels turn.
  await expectWheel(page, 'Amount of Bread, wholemeal', '1');
  await expectWheel(page, 'Unit', '100 g');
  await expect(actionButton(page)).toHaveText('Log 100 g');
  await expect(caption(page)).toHaveText('100 g is 240 kcal');
  await expect(page.locator('#previewLines .row')).toContainText(['Bread, wholemeal']);

  await pick(page, 'Unit', 'piece');
  await pick(page, 'Amount of Bread, wholemeal', '2');
  await expect(caption(page)).toHaveText('one piece is 35 g · 2 pieces are 168 kcal');
  await expect(actionButton(page)).toHaveText('Log 2 pieces');
  await expect(page.locator('#previewTotal')).toContainText('613 of 2 200 kcal');
  await actionButton(page).click();

  // Logged in pen; the panel stays open, empty, for the next line.
  await expect(toast(page)).toContainText('Line logged');
  await expectSheetOpen(page);
  await expect(sheetText(page)).toHaveValue('');
  await page.keyboard.press('Escape');
  await expectSheetClosed(page);
  expect(await lastDay(page)).toEqual([...EXAMPLE_TODAY, 'Bread, wholemeal']);
  await expect(amountOf(row(page, 'Bread, wholemeal'))).toHaveText('× 2');
  await expect(lastTotal(page)).toHaveText('613 of 2 200 kcal');
});

test('the wheels start on the amount logged last time; 100 g or more in fifties starts on 100 g', async ({ page }) => {
  await openAddLine(page);
  await find(page, 'food', 'milk', 'Milk');
  await expectWheel(page, 'Amount of Milk', '2½');
  await expectWheel(page, 'Unit', '100 g');
  await sheetText(page).click(); // back to finding
  await sheetText(page).fill('oat');
  await options(page).first().click();
  await expectWheel(page, 'Amount of Oats', '60');
  await expectWheel(page, 'Unit', 'g');
});

test('turning the unit wheel keeps the amount: 2½ of 100 g is 250 g', async ({ page }) => {
  await openAddLine(page);
  await find(page, 'food', 'milk', 'Milk');
  await pick(page, 'Unit', 'g');
  await expectWheel(page, 'Amount of Milk', '250');
  await expect(actionButton(page)).toHaveText('Log 250 g');
});

test('log a recipe in portions', async ({ page }) => {
  await openAddLine(page);
  await kindButton(page, 'recipe').click();
  await expect(kindButton(page, 'recipe')).toHaveAttribute('aria-pressed', 'true');
  await sheetText(page).fill('chi');
  await expect(options(page).locator('.option-name')).toHaveText(['Chicken & rice', 'Chili con carne']);
  await options(page).filter({ hasText: 'Chili con carne' }).click();
  await expectWheel(page, 'Unit', 'portion');
  await expectWheel(page, 'Amount of Chili con carne', '1');
  await expect(caption(page)).toHaveText('a recipe is logged in portions · one is 476 kcal');
  await pick(page, 'Amount of Chili con carne', '½');
  await expect(actionButton(page)).toHaveText('Log ½ portion');
  await actionButton(page).click();
  await page.keyboard.press('Escape');
  await expect(amountOf(row(page, 'Chili con carne'))).toHaveText('× ½');
  await expect(row(page, 'Chili con carne').locator('.mark')).toHaveText('238');
});

test('log a meal: every line of it in one go, and one undo takes them all back', async ({ page }) => {
  await openAddLine(page);
  await find(page, 'meal', 'break', 'Breakfast oats');
  await expect(page.locator('#previewLines .row')).toHaveCount(4);
  await expect(caption(page)).toHaveText('tap a pencil line to change its amount, or drag it left to leave it out');
  await expect(page.locator('#previewTotal')).toContainText('983 of 2 200 kcal');
  await expect(actionButton(page)).toHaveText('Log all 4');
  await actionButton(page).click();
  await expect(toast(page)).toContainText('4 lines logged');
  await page.keyboard.press('Escape');
  expect(await lastDay(page)).toEqual([...EXAMPLE_TODAY, 'Oats', 'Milk', 'Banana', 'Peanut butter']);

  await toast(page).getByRole('button', { name: 'Undo' }).click();
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
});

test('a meal line can get another amount, or be left out, before the meal is logged', async ({ page, isMobile }) => {
  await openAddLine(page);
  await find(page, 'meal', 'break', 'Breakfast oats');
  await page.locator('#previewLines .row').filter({ hasText: 'Milk' }).click();
  await expectWheel(page, 'Amount of Milk', '2½');
  await expect(actionButton(page)).toHaveText('Save 250 g');
  await pick(page, 'Amount of Milk', '3');
  await actionButton(page).click();
  await expect(page.locator('#previewLines .row').filter({ hasText: 'Milk' }).locator('.nums')).toHaveText('300 g');

  const peanut = page.locator('#previewLines .row').filter({ hasText: 'Peanut butter' });
  await swipeAway(page, peanut, { touch: isMobile });
  await expect(actionButton(page)).toHaveText('Log all 3');
  await actionButton(page).click();
  await page.keyboard.press('Escape');
  expect(await lastDay(page)).toEqual([...EXAMPLE_TODAY, 'Oats', 'Milk', 'Banana']);
  await expect(amountOf(row(page, 'Milk'))).toHaveText('300 g');
});

test('words that are no food: write them as a line of your own', async ({ page }) => {
  await openAddLine(page);
  await sheetText(page).fill('coffee with Anna');
  await expect(page.locator('#sheetListLabel')).toHaveText('no food called that');
  await page.getByRole('button', { name: 'write “coffee with Anna” as your own line' }).click();
  await page.keyboard.press('Escape');
  expect(await lastDay(page)).toEqual([...EXAMPLE_TODAY, 'coffee with Anna']);
});

test('Enter picks the first name in the list; with nothing typed it does nothing', RULES, async ({ page }) => {
  await openAddLine(page);
  await sheetText(page).press('Enter');
  await expect(sheetText(page)).toBeFocused();
  await sheetText(page).fill('ban');
  await sheetText(page).press('Enter');
  await expectWheel(page, 'Amount of Banana', '120');
});

test('a tap on a line changes its amount; the button says what is saved', async ({ page }) => {
  await row(page, 'Milk').click();
  await expectSheetOpen(page);
  await expect(page.locator('#sheetKinds')).toBeHidden();
  await expectWheel(page, 'Amount of Milk', '2½');
  await expect(actionButton(page)).toBeDisabled();
  await pick(page, 'Amount of Milk', '3');
  await expect(caption(page)).toHaveText('300 g is 138 kcal · was 250 g, 115 kcal');
  await expect(actionButton(page)).toHaveText('Save 300 g');
  await expect(lastTotal(page)).toHaveText('468 of 2 200 kcal'); // in pencil while the wheels turn
  await actionButton(page).click();
  await expectSheetClosed(page);
  await expect(toast(page)).toContainText('Line changed');
  await expect(amountOf(row(page, 'Milk'))).toHaveText('300 g');

  await toast(page).getByRole('button', { name: 'Undo' }).click();
  await expect(amountOf(row(page, 'Milk'))).toHaveText('250 g');
});

test('a changed line can become another food by typing in the field', RULES, async ({ page }) => {
  await row(page, 'Banana').click();
  await sheetText(page).click();
  await sheetText(page).fill('apple');
  await options(page).first().click();
  await expectWheel(page, 'Amount of Apple', '120'); // the amount is kept: grams still fit
  await actionButton(page).click();
  expect(await lastDay(page)).toEqual(['Oats', 'Milk', 'Apple']);
});

test('a text line: tap it to change the words; Save is off until they change', RULES, async ({ page }) => {
  await logTextLine(page, 'walk to work');
  await row(page, 'walk to work').click();
  await expect(sheetText(page)).toHaveValue('walk to work');
  await expect(actionButton(page)).toBeDisabled();
  await sheetText(page).fill('walk home');
  await expect(actionButton(page)).toBeEnabled();
  await actionButton(page).click();
  await expect(toast(page)).toContainText('Line changed');
  expect(await lastDay(page)).toEqual([...EXAMPLE_TODAY, 'walk home']);
});

async function logTextLine(page, words) {
  await openAddLine(page);
  await sheetText(page).fill(words);
  await page.getByRole('button', { name: `write “${words}” as your own line` }).click();
  await page.keyboard.press('Escape');
}

test('log with only the keyboard', RULES, async ({ page }) => {
  await page.getByRole('button', { name: 'tap to add a line' }).focus();
  await page.keyboard.press('Enter');
  await expectSheetOpen(page);
  await expect(sheetText(page)).toBeFocused();
  await page.keyboard.type('quark');
  await page.keyboard.press('Enter'); // picks Quark; the amount wheel gets the focus
  await expect(page.getByRole('spinbutton', { name: 'Amount of Quark' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expectWheel(page, 'Amount of Quark', '3½');
  await page.keyboard.press('Enter');
  await expect(toast(page)).toContainText('Line logged');
  await page.keyboard.press('Escape');
  await expectSheetClosed(page);
  await expect(amountOf(row(page, 'Quark'))).toHaveText('350 g');
});

test('the arrow keys go through the names found; up from the first is the field again', RULES, async ({ page }) => {
  await openAddLine(page);
  await sheetText(page).fill('br');
  const names = options(page);
  await expect(names).toHaveCount(3);
  await page.keyboard.press('ArrowDown');
  await expect(names.nth(0)).toBeFocused();
  await expect(names.nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(names.nth(1)).toBeFocused();
  await expect(names.nth(0)).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(sheetText(page)).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('x'); // not a key of the list: nothing moves
  await expect(names.nth(1)).toBeFocused();
  const second = await names.nth(1).locator('.option-name').textContent();
  await page.keyboard.press(' '); // Space picks it, as Enter does
  await expect(page.getByRole('spinbutton', { name: `Amount of ${second}` })).toBeVisible();
});

test('a food with a piece size can be logged in pieces', RULES, async ({ page }) => {
  await logLine(page, { typed: 'egg', name: 'Egg', unit: 'piece', amount: '2', button: 'Log 2 pieces' });
  await expect(amountOf(row(page, 'Egg'))).toHaveText('× 2');
  await expect(row(page, 'Egg').locator('.mark')).toHaveText('157');
});
});

test('the first line after an older day writes today\'s date first', RULES, async ({ page }) => {
  await startWith(page, {
    foods: [{ id: 'f1', name: 'Apple', per: 100, kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, unitGrams: 150 }],
    lines: [{ id: 'd1', type: 'date', date: '2026-12-01' }, { id: 't1', type: 'text', text: 'rest day' }],
  });
  await openApp(page);
  await openAddLine(page);
  await find(page, 'food', 'apple', 'Apple');
  await expect(page.locator('#preview .is-bold')).toHaveText('4/12vr'); // today's date, in pencil above the line
  await actionButton(page).click();
  await sheetText(page).fill('words');
  await page.getByRole('button', { name: 'write “words” as your own line' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#lines .row--date .row-content')).toHaveText(['1/12di', '4/12vr']);
  expect(await lastDay(page)).toEqual(['Apple', 'words']);
});
