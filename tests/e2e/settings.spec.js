/** Settings: the text size, the daily goal, the steps of the gram wheel, what one day shows, and the example lines. */
import { test, expect, RULES } from './fixtures.js';
import { expectSheetOpen, lastDay, logLine, openApp, openSettings, openTab, row, rows, startWithPrefs, toast } from './app.js';

const choice = (page, group, name) => page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true });
const totals = (page) => page.locator('#lines .total-row .mark');

test.describe('the example notebook', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await openSettings(page);
  });

  test('the sections, in this order', async ({ page }) => {
    await expect(page.locator('#settings h2')).toHaveText(['text', 'daily goal', 'gram wheel', 'one day shows', 'backup']);
    await expect(page.locator('#settings')).not.toContainText('weight'); // weight lives on its own page
  });

  /** The size of the handwriting and the room between the ruled lines. */
  const look = (page) => page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { text: body.fontSize, line: body.lineHeight };
  });

  test('text size: small, normal or large; the paper and its lines grow with it; kept after a reload', async ({ page }) => {
    const size = (name) => choice(page, 'Text size', name);
    await expect(size('Normal')).toHaveAttribute('aria-checked', 'true');
    expect(await look(page)).toEqual({ text: '27px', line: '44px' });

    await size('Small').click();
    expect(await look(page)).toEqual({ text: '23px', line: '44px' }); // a line stays big enough for a finger
    await size('Large').click();
    await expect(size('Large')).toHaveAttribute('aria-checked', 'true');
    await expect(size('Normal')).toHaveAttribute('aria-checked', 'false');
    expect(await look(page)).toEqual({ text: '32px', line: '52px' });

    await page.reload();
    expect(await look(page)).toEqual({ text: '32px', line: '52px' });
    expect((await row(page, 'Banana').boundingBox()).height).toBe(52);
  });

  test('large text: the kcal chart stands on the wider lines', RULES, async ({ page }) => {
    await choice(page, 'Text size', 'Large').click();
    await openTab(page, 'stats');
    const chart = await page.locator('#statsBody .chart').boundingBox();
    expect(chart.height % 52).toBe(0);
  });

  test('the daily goal: 50 kcal less or more a tap; every total and the statistics follow it', async ({ page }) => {
    await expect(page.locator('#goalValue')).toHaveText('2 200');
    await page.getByRole('button', { name: '50 kcal more' }).click();
    await page.getByRole('button', { name: '50 kcal more' }).click();
    await expect(page.locator('#goalValue')).toHaveText('2 300');
    await page.getByRole('button', { name: '50 kcal less' }).click();
    await expect(page.locator('#goalValue')).toHaveText('2 250');

    await openTab(page, 'notebook');
    await expect(totals(page)).toHaveText(['1 579 of 2 250 kcal', '445 of 2 250 kcal']);
    await openTab(page, 'stats');
    await expect(page.locator('#statsBody .info').last()).toHaveText('goal met1 of 1 day');

    await page.reload();
    await expect(totals(page)).toHaveText(['1 579 of 2 250 kcal', '445 of 2 250 kcal']);
  });

  test('the gram wheel: steps of 1 or 5 g; kept after a reload', async ({ page }) => {
    const step = (g) => choice(page, 'Steps on the gram wheel', `${g} g`);
    await expect(step(1)).toHaveAttribute('aria-checked', 'true');
    await step(5).click();
    await expect(step(5)).toHaveAttribute('aria-checked', 'true');
    await expect(step(1)).toHaveAttribute('aria-checked', 'false');

    await page.reload(); // opens on the notebook
    await row(page, 'Oats').click(); // 60 g: on the unit g
    await expectSheetOpen(page);
    const amounts = page.getByRole('spinbutton', { name: 'Amount of Oats' });
    await expect(amounts).toHaveAttribute('aria-valuetext', '60');
    expect((await amounts.locator('.wheel-item').allTextContents()).slice(0, 4)).toEqual(['5', '10', '15', '20']);
  });

  test('one day shows protein, carbs and fat; switched off, it shows only the kcal', async ({ page }) => {
    const macros = page.getByRole('switch', { name: 'protein, carbs and fat' });
    await expect(macros).toHaveAttribute('aria-checked', 'true');
    await macros.click();
    await expect(macros).toHaveAttribute('aria-checked', 'false');

    await openTab(page, 'notebook');
    await page.locator('#lines .total-row').first().click();
    await expect(page.locator('#dayTitle')).toHaveText('do 3 december');
    await expect(page.locator('#dayBody h2')).toHaveText(['kcal']);
    await expect(page.locator('#dayBody')).not.toContainText('protein');
  });

  test('remove the example lines: the days, foods, recipes, meals and weights go; Undo puts them back', async ({ page }) => {
    await page.getByRole('button', { name: 'remove the example lines' }).click();
    await expect(toast(page)).toContainText('Example lines removed');
    await expect(page.getByRole('button', { name: 'remove the example lines' })).toBeHidden();
    await openTab(page, 'notebook');
    await expect(rows(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'tap to start with a date' })).toBeVisible();
    await openTab(page, 'foodList');
    await expect(page.locator('#recipeList .row, #mealList .row')).toHaveCount(0);
    await openTab(page, 'stats');
    await expect(page.locator('#statsBody')).toContainText('nothing logged this month');
    await expect(page.locator('#statsBody [data-weight]')).toHaveText('tap to add a weight');

    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await openTab(page, 'notebook');
    await expect(page.locator('#lines .row--date')).toHaveCount(2);
  });

  test('what you logged yourself stays: the line, its date and its food', RULES, async ({ page }) => {
    await openTab(page, 'notebook');
    await logLine(page, { typed: 'apple', name: 'Apple' });
    await openSettings(page);
    await page.getByRole('button', { name: 'remove the example lines' }).click();
    await openTab(page, 'notebook');
    await expect(page.locator('#lines .row--date .row-content')).toHaveText(['4/12vr']);
    expect(await lastDay(page)).toEqual(['Apple']);
    await openTab(page, 'foodList');
    await page.locator('#allFoodsBtn').click();
    await expect(page.locator('#foods .row .name')).toHaveText(['Apple']);
  });
});

test('the lowest and the highest goal: the step past it is turned off', RULES, async ({ page }) => {
  await startWithPrefs(page, { goalKcal: 1000 });
  await openApp(page);
  await openSettings(page);
  await expect(page.locator('#goalValue')).toHaveText('1 000');
  await expect(page.getByRole('button', { name: '50 kcal less' })).toBeDisabled();
  await page.getByRole('button', { name: '50 kcal more' }).click();
  await expect(page.getByRole('button', { name: '50 kcal less' })).toBeEnabled();
});

test('the highest goal: no step past it', RULES, async ({ page }) => {
  await startWithPrefs(page, { goalKcal: 5000 });
  await openApp(page);
  await openSettings(page);
  await expect(page.locator('#goalValue')).toHaveText('5 000');
  await expect(page.getByRole('button', { name: '50 kcal more' })).toBeDisabled();
});
