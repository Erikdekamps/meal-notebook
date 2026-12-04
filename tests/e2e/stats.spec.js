/** Statistics: a month of kcal against the goal, a day from its bar, and the weight page below it. */
import { test, expect, RULES } from './fixtures.js';
import {
  actionButton, backTo, caption, expectSheetClosed, expectSheetOpen, expectWheel, openApp, openTab, openWeight, pick, startWith,
  swipeAway, toast,
} from './app.js';

const APPLE = { id: 'f1', name: 'Apple', per: 100, kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, unitGrams: 150 };

/** A date with one line of apple on it. */
const appleDay = (date, grams) => [
  { id: `d${date}`, type: 'date', date },
  { id: `a${date}`, type: 'food', source: 'food', sourceId: 'f1', name: 'Apple', amount: grams, unit: 'g', kcal: (52 * grams) / 100, protein: 0, carbs: 0, fat: 0 },
];

const monthName = (page) => page.locator('#monthNav h1');
const bars = (page) => page.locator('#statsBody .bar-hit');
const weightRow = (page) => page.locator('#statsBody [data-weight]');
const weights = (page) => page.locator('#weightList .row');
const range = (page, name) => page.getByRole('radiogroup', { name: 'Time the chart shows' }).getByRole('radio', { name, exact: true });

test.describe('the month', () => {
  test('a bar for each day with food, the goal across, what the month adds up to, and the newest weight', async ({ page }) => {
    await openApp(page);
    await openTab(page, 'stats');
    await expect(monthName(page)).toHaveText('december 2026');
    await expect(page.getByRole('button', { name: 'Month before' })).toHaveCount(0); // no older month has food
    await expect(page.getByRole('button', { name: 'Month after' })).toHaveCount(0); // this month is the last
    await expect(bars(page)).toHaveCount(2);
    await expect(bars(page).first()).toHaveAttribute('aria-label', 'do 3 december: 1\u00a0579 kcal');
    await expect(bars(page).last()).toHaveAttribute('aria-label', 'vr 4 december: 445 kcal');
    await expect(page.locator('#statsBody .goal-word')).toHaveText('goal');
    // Today is not over yet, so it does not count: one day of the three so far. The average is to 10 kcal.
    await expect(page.locator('#statsBody .info')).toHaveText(['average1 580 kcal', 'logged1 of 3 days', 'goal met1 of 1 day']);
    await expect(weightRow(page)).toHaveText('82.4 kg−0.1 since 1 dec');
  });

  test('a tap on a bar opens that day; back is the month it was on', async ({ page }) => {
    await startWith(page, { foods: [APPLE], lines: [...appleDay('2026-10-15', 300), ...appleDay('2026-11-02', 150)] });
    await openApp(page);
    await openTab(page, 'stats');
    await page.getByRole('button', { name: 'Month before' }).click();
    await page.getByRole('button', { name: 'Month before' }).click();
    await expect(monthName(page)).toHaveText('oktober 2026');
    await bars(page).click();
    await expect(page.locator('#dayTitle')).toHaveText('do 15 oktober');
    await expect(page.locator('#dayBody .info').first()).toHaveText('eaten156');
    await backTo(page, 'stats');
    await expect(monthName(page)).toHaveText('oktober 2026');
  });

  test('the arrows go to the month before, as far as the oldest food, and back to this one', async ({ page }) => {
    await startWith(page, { foods: [APPLE], lines: [...appleDay('2026-10-15', 300), ...appleDay('2026-11-02', 150)] });
    await openApp(page);
    await openTab(page, 'stats');
    await expect(monthName(page)).toHaveText('december 2026');
    await expect(page.locator('#statsBody')).toContainText('nothing logged this month');
    await expect(bars(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Month before' }).click();
    await expect(monthName(page)).toHaveText('november 2026');
    await expect(page.locator('#statsBody .info')).toHaveText(['average80 kcal', 'logged1 of 30 days', 'goal met1 of 1 day']);
    await page.getByRole('button', { name: 'Month before' }).click();
    await expect(monthName(page)).toHaveText('oktober 2026');
    await expect(page.getByRole('button', { name: 'Month before' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Month after' }).click();
    await page.getByRole('button', { name: 'Month after' }).click();
    await expect(monthName(page)).toHaveText('december 2026');
    await expect(page.getByRole('button', { name: 'Month after' })).toHaveCount(0);

    // Another tab and back: this month again.
    await page.getByRole('button', { name: 'Month before' }).click();
    await openTab(page, 'settings');
    await openTab(page, 'stats');
    await expect(monthName(page)).toHaveText('december 2026');
  });

  test('a bar opens its day with the keyboard too', RULES, async ({ page }) => {
    await openApp(page);
    await openTab(page, 'stats');
    await bars(page).first().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#dayTitle')).toHaveText('do 3 december');
    await expect(page.getByRole('button', { name: 'Back to statistics' })).toBeVisible();
  });

  test('no weight yet: the weight row says so, and opens the weight page', RULES, async ({ page }) => {
    await startWith(page, { foods: [APPLE], lines: appleDay('2026-12-01', 100) });
    await openApp(page);
    await openTab(page, 'stats');
    await expect(weightRow(page)).toHaveText('tap to add a weight');
    await weightRow(page).click();
    await expect(page.locator('#weightTitle')).toHaveText('Weight');
    await expect(page.locator('#weightList')).toHaveText('nothing yet');
    await expect(page.locator('#weightChart svg')).toHaveCount(0);
    await expect(page.locator('#weightChart')).not.toContainText('start');
  });
});

test.describe('the weight page', () => {
  test('the chart, where it started, how it changed, and every weight with its change, newest first', async ({ page }) => {
    await openApp(page);
    await openWeight(page);
    await expect(range(page, '3 months')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#weightChart svg')).toHaveAttribute('aria-label', 'Your weight: from 82.5 kg on 1 dec to 82.4 kg on 4 dec');
    await expect(page.locator('#weightChart .axis').first()).toContainText('kg');
    await expect(page.locator('#weightChart .info')).toHaveText(['start82.5 kg1 dec', 'change−0.1 kg']);
    await expect(weights(page).locator('.name')).toHaveText(['4/12 vr', '3/12 do', '1/12 di']);
    await expect(weights(page).locator('.nums')).toHaveText(['82.4 kg', '82.6 kg', '82.5 kg']);
    await expect(weights(page).locator('.mark')).toHaveText(['−0.2', '+0.1', '']); // the oldest has none
  });

  test('the chart shows 3 months, a year or all; it starts on 3 months each time the page opens', async ({ page }) => {
    await startWith(page, {
      weights: [{ date: '2025-11-01', kg: 80 }, { date: '2026-06-01', kg: 81 }, { date: '2026-11-20', kg: 82 }, { date: '2026-12-04', kg: 82.4 }],
    });
    await openApp(page);
    await openWeight(page);
    const start = page.locator('#weightChart .info');
    await expect(start).toHaveText(['start82.0 kg20 nov', 'change+0.4 kg']);
    await range(page, 'year').click();
    await expect(range(page, 'year')).toHaveAttribute('aria-checked', 'true');
    await expect(start).toHaveText(['start81.0 kg1 jun', 'change+1.4 kg']);
    await range(page, 'all').click();
    await expect(start).toHaveText(['start80.0 kg1 nov', 'change+2.4 kg']);
    await expect(weights(page)).toHaveCount(4); // the list always has them all

    await backTo(page, 'stats');
    await openWeight(page);
    await expect(range(page, '3 months')).toHaveAttribute('aria-checked', 'true');
  });

  test("log today's weight: the row follows the wheels in pencil, then Log; Undo takes it back", async ({ page }) => {
    await startWith(page, { weights: [{ date: '2026-12-01', kg: 82.5 }, { date: '2026-12-03', kg: 82.6 }] });
    await openApp(page);
    await openWeight(page);
    await page.getByRole('button', { name: 'tap to add a weight' }).click();
    await expectSheetOpen(page);
    await expect(page.locator('#sheetTitle')).toHaveText('Log your weight');
    await expectWheel(page, 'Kilograms', '82'); // the newest weight
    await expectWheel(page, 'Tenths of a kilogram', '.6');
    await pick(page, 'Tenths of a kilogram', '.4');
    await expect(page.locator('#weightPreview .row-content')).toHaveClass(/is-pencil/);
    await expect(page.locator('#weightPreview .row-content')).toHaveText('4/12 vr82.4 kg−0.2');
    await expect(caption(page)).toHaveText('for today, 4/12 · last time 82.6 kg, on 3/12');
    await expect(actionButton(page)).toHaveText('Log 82.4 kg');
    await actionButton(page).click();
    await expectSheetClosed(page);
    await expect(toast(page)).toContainText('Weight logged');
    await expect(weights(page).first()).toHaveText(/4\/12 vr82.4 kg−0.2/);
    await expect(page.locator('#weightPreview')).toBeHidden();

    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(weights(page).locator('.name')).toHaveText(['3/12 do', '1/12 di']);
  });

  test('today has a weight already: the add row opens on it, and the button says Save', RULES, async ({ page }) => {
    await openApp(page);
    await openWeight(page);
    await page.getByRole('button', { name: 'tap to add a weight' }).click();
    await expect(page.locator('#sheetTitle')).toHaveText('Change this weight');
    await expectWheel(page, 'Kilograms', '82');
    await expectWheel(page, 'Tenths of a kilogram', '.4');
    await expect(actionButton(page)).toHaveText('Save 82.4 kg');
    await page.keyboard.press('Escape');
    await expectSheetClosed(page);
    await expect(weights(page)).toHaveCount(3);
  });

  test('tap a weight to change it; drag it left to remove it, with undo', async ({ page, isMobile }) => {
    await openApp(page);
    await openWeight(page);
    await weights(page).nth(1).click(); // 3/12
    await expect(page.locator('#sheetTitle')).toHaveText('Change this weight');
    await expect(caption(page)).toHaveText('for 3/12 · last time 82.5 kg, on 1/12');
    await pick(page, 'Kilograms', '83');
    await expect(weights(page).nth(1).locator('.row-content')).toHaveText('3/12 do83.6 kg+1.1'); // in pencil, in its own row
    await expect(actionButton(page)).toHaveText('Save 83.6 kg');
    await actionButton(page).click();
    await expect(toast(page)).toContainText('Weight changed');
    await expect(weights(page).locator('.nums')).toHaveText(['82.4 kg', '83.6 kg', '82.5 kg']);
    await expect(weights(page).locator('.mark')).toHaveText(['−1.2', '+1.1', '']);

    await swipeAway(page, weights(page).first(), { touch: isMobile });
    await expect(toast(page)).toContainText('Weight removed');
    await expect(weights(page)).toHaveCount(2);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(weights(page)).toHaveCount(3);
  });

  test('no weight at all: the wheels start on 75.0, and the caption only names the day', RULES, async ({ page }) => {
    await startWith(page, { foods: [APPLE], lines: appleDay('2026-12-01', 100) });
    await openApp(page);
    await openWeight(page);
    await page.getByRole('button', { name: 'tap to add a weight' }).click();
    await expectWheel(page, 'Kilograms', '75');
    await expectWheel(page, 'Tenths of a kilogram', '.0');
    await expect(caption(page)).toHaveText('for today, 4/12');
    await expect(actionButton(page)).toHaveText('Log 75.0 kg');
    await actionButton(page).click();
    await expect(weights(page)).toHaveText(['4/12 vr75.0 kgDelete']);
    await expect(page.locator('#weightChart .info')).toHaveText(['start75.0 kg4 dec']); // one weight: no change yet
  });
});
