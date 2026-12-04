/**
 * Notebooks that are not the example one: an empty one, a day written twice, a date still to come,
 * a day far over the goal, and a browser that blocks storage.
 */
import { test, expect, RULES } from './fixtures.js';
import {
  actionButton, expectSheetClosed, expectSheetOpen, expectWheel, lastDay, openAddLine, openApp, openTab, sheetText, startWith, toast,
} from './app.js';

const APPLE = { id: 'f1', name: 'Apple', per: 100, kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, unitGrams: 150 };
const date = (id, iso) => ({ id, type: 'date', date: iso });
const apple = (id, grams) => ({ id, type: 'food', source: 'food', sourceId: 'f1', name: 'Apple', amount: grams, unit: 'g', kcal: (52 * grams) / 100, protein: 0, carbs: 0, fat: 0 });

test('an empty notebook: tap to start with a date, then write a line of your own', async ({ page }) => {
  await startWith(page, {});
  await openApp(page);
  await expect(page.locator('#lines .row')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'tap to add a line' })).toBeHidden(); // a line goes under a date
  await page.getByRole('button', { name: 'tap to start with a date' }).click();
  await expectSheetOpen(page);
  await expect(page.locator('#sheetTitle')).toHaveText('Start a new date');
  await expectWheel(page, 'Day', '4');
  await expectWheel(page, 'Month', '12');
  await expectWheel(page, 'Year', '2026');
  await expect(actionButton(page)).toHaveText('Log');
  await actionButton(page).click();
  await expectSheetClosed(page);
  await expect(page.locator('#lines .row--date .row-content')).toHaveText(['4/12vr']);
  await expect(page.getByRole('button', { name: 'Start a new date' })).toHaveText(''); // no words now: a label names it

  await openAddLine(page);
  await expect(page.locator('#sheetListLabel')).toHaveText('nothing logged yet');
  await sheetText(page).fill('walk');
  await expect(page.locator('#sheetListLabel')).toHaveText('no food called that');
  await page.getByRole('button', { name: 'write “walk” as your own line' }).click();
  await page.keyboard.press('Escape');
  expect(await lastDay(page)).toEqual(['walk']);
});

test('a tap on the empty paper below the add line starts a new date', async ({ page }) => {
  await openApp(page);
  await page.locator('#notebookFiller').click();
  await expectSheetOpen(page);
  await expect(page.locator('#sheetTitle')).toHaveText('Start a new date');
  await expectWheel(page, 'Day', '4');
});

test('a day written twice counts as one day, in its page and in statistics', RULES, async ({ page }) => {
  await startWith(page, {
    foods: [APPLE],
    lines: [date('d1', '2026-12-01'), apple('a1', 100), date('d2', '2026-12-02'), apple('a2', 50), date('d3', '2026-12-01'), apple('a3', 200)],
  });
  await openApp(page);
  await page.locator('#lines .total-row').first().click();
  await expect(page.locator('#dayTitle')).toHaveText('di 1 december');
  await expect(page.locator('#dayBody .info').first()).toHaveText('eaten156');
  await page.goBack();
  await openTab(page, 'stats');
  await expect(page.locator('#statsBody .bar-hit')).toHaveCount(2);
  await expect(page.locator('#statsBody .bar-hit').first()).toHaveAttribute('aria-label', 'di 1 december: 156 kcal');
  await expect(page.locator('#statsBody .info').nth(1)).toHaveText('logged2 of 3 days');
});

test('a date still to come, from a phone with its clock wrong: changing it turns it back to today', RULES, async ({ page }) => {
  await startWith(page, { lines: [date('d1', '2027-01-05'), { id: 't1', type: 'text', text: 'walk' }] });
  await openApp(page);
  await page.locator('#lines .row--date').click();
  await expectWheel(page, 'Year', '2026');
  await expectWheel(page, 'Month', '12');
  await expectWheel(page, 'Day', '4');
  await actionButton(page).click();
  await expect(page.locator('#lines .row--date .row-content')).toHaveText(['4/12vr']);
});

test('a day far over the goal: the chart gets a ruled line for each 500 kcal, and the day says how far over', RULES, async ({ page }) => {
  await startWith(page, { foods: [APPLE], lines: [date('d1', '2026-12-01'), apple('a1', 7692)] }); // 4 000 kcal
  await openApp(page);
  await openTab(page, 'stats');
  await expect(page.locator('#statsBody .axis')).toHaveText(['4 000', '3 500', '3 000', '2 500', '2 000', '1 500', '1 000', '500']);
  await page.locator('#statsBody .bar-hit').click();
  await expect(page.locator('#dayBody .info').nth(2)).toHaveText('over1 800');
  await expect(page.locator('#dayBody .day-bar')).toHaveAttribute('aria-label', '100% of the goal'); // never more than full
});

test('a browser that blocks storage: the app works for this visit, and says so once', RULES, async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
  });
  await openApp(page);
  await expect(toast(page)).toContainText('Storage is blocked, so this visit is not saved');
  expect(await lastDay(page)).toEqual(['Oats', 'Milk', 'Banana']);

  await openAddLine(page);
  await sheetText(page).fill('walk');
  await page.getByRole('button', { name: 'write “walk” as your own line' }).click();
  await page.keyboard.press('Escape');
  expect(await lastDay(page)).toEqual(['Oats', 'Milk', 'Banana', 'walk']);
  await expect(toast(page)).not.toContainText('Storage is blocked');
});
