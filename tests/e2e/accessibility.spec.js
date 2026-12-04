/**
 * Accessibility: every screen and panel, and the moments in between (a line about to go, a meal's lines in pencil),
 * checked with axe against WCAG 2.2, levels A and AA. Text contrast is checked by hand, at the end.
 */
import AxeBuilder from '@axe-core/playwright';
import { test, expect, RULES } from './fixtures.js';
import {
  bringBack, find, openAddLine, openApp, openFood, openFoodList, openFoods, openFromFoodList, openSettings, openTab, openWeight, pick,
  row, sheetText, startWith, stillness,
} from './app.js';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

/**
 * Checks the page with axe against WCAG 2.2, levels A and AA. Any violation fails, with what is wrong and where.
 * It waits until the page is still: no panel sliding in, no wheel turning. axe would judge a half-faded frame.
 */
async function expectAccessible(page) {
  await page.evaluate(() => document.fonts.ready);
  await stillness(page);
  // A wheel settles 160 ms after it last scrolled; give it two of those.
  await page.waitForTimeout(350);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const found = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5).join('\n    ')}`);
  expect(found, 'WCAG violations').toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

/** The app again, on an empty notebook: the example one from beforeEach is wiped first. */
async function startEmpty(page) {
  await page.evaluate(() => localStorage.clear());
  await startWith(page, {});
  await openApp(page);
}

/* ---- The notebook and its panels ---- */

test('the notebook', async ({ page }) => {
  await expectAccessible(page);
});

test('the panel to add a line: the last logged, then what is found', async ({ page }) => {
  await openAddLine(page);
  await expectAccessible(page);
  await sheetText(page).fill('br');
  await expectAccessible(page);
});

test('the panel with a food picked: the wheels and the line in pencil', async ({ page }) => {
  await openAddLine(page);
  await find(page, 'food', 'bread', 'Bread, wholemeal');
  await pick(page, 'Unit', 'piece');
  await expectAccessible(page);
});

test("the panel with a meal picked: its lines in pencil", async ({ page }) => {
  await openAddLine(page);
  await find(page, 'meal', 'breakfast', 'Breakfast oats');
  await expectAccessible(page);
});

test('the panel to change a line', async ({ page }) => {
  await row(page, 'Milk').click();
  await pick(page, 'Amount of Milk', '3');
  await expectAccessible(page);
});

test('the panel to start a new date', async ({ page }) => {
  await page.getByRole('button', { name: 'Start a new date' }).click();
  await expectAccessible(page);
});

test('one day', async ({ page }) => {
  await page.locator('#lines .total-row').first().click();
  await expect(page.locator('#dayTitle')).toHaveText('do 3 december');
  await expectAccessible(page);
});

/* ---- The food list ---- */

test('the food list', async ({ page }) => {
  await openFoodList(page);
  await expectAccessible(page);
});

test('all foods, and a filter typed in', async ({ page }) => {
  await openFoods(page);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'type here to find a food' }).click();
  await page.keyboard.type('chi');
  await expectAccessible(page);
});

test('one food, and one of its numbers being changed', async ({ page }) => {
  await openFood(page, 'Egg');
  await expectAccessible(page);
  await page.locator('#foodBody [data-edit="kcal"]').click();
  await expectAccessible(page);
});

test('a recipe, and the panel to add an ingredient', async ({ page }) => {
  await openFromFoodList(page, 'recipe', 'Chili con carne');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'tap to add an ingredient' }).click();
  await find(page, 'food', 'onion', 'Onion');
  await expectAccessible(page);
});

test('a meal', async ({ page }) => {
  await openFromFoodList(page, 'meal', 'Breakfast oats');
  await expectAccessible(page);
});

/* ---- Statistics and settings ---- */

test('statistics: the month', async ({ page }) => {
  await openTab(page, 'stats');
  await expectAccessible(page);
});

test('statistics: a month with nothing logged', RULES, async ({ page }) => {
  await startEmpty(page);
  await openTab(page, 'stats');
  await expect(page.locator('#statsBody')).toContainText('nothing logged this month');
  await expectAccessible(page);
});

test('the weight page, and the panel to log a weight', async ({ page }) => {
  await openWeight(page);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'tap to add a weight' }).click();
  await expectAccessible(page);
});

test('the weight page with no weights', RULES, async ({ page }) => {
  await startEmpty(page);
  await openWeight(page);
  await expect(page.locator('#weightList')).toHaveText('nothing yet');
  await expectAccessible(page);
});

test('settings', async ({ page }) => {
  await openSettings(page);
  await expectAccessible(page);
});

test('large text', RULES, async ({ page }) => {
  await openSettings(page);
  await page.getByRole('radiogroup', { name: 'Text size' }).getByRole('radio', { name: 'Large', exact: true }).click();
  await openTab(page, 'notebook');
  await expectAccessible(page);
});

/* ---- The moments in between ---- */

test('a line ready to be removed, and the message with Undo', async ({ page }) => {
  await row(page, 'Banana').focus();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expectAccessible(page);
});

test('the panel to bring a copy back, and the one to paste its text in', async ({ page }) => {
  await bringBack(page, 'text');
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'bring a copy back' }).click();
  await expectAccessible(page);
});

test('an empty notebook', RULES, async ({ page }) => {
  await startEmpty(page);
  await expectAccessible(page);
});

/**
 * Text contrast, checked by hand: axe cannot judge text on the paper, because the ruled lines are drawn
 * behind it. Every pair of text and background colour the app uses must reach 4.5 : 1 (WCAG AA).
 * The colours are read from the page, so changing one in the CSS is checked too.
 */
test('text colours have enough contrast on their backgrounds', RULES, async ({ page }) => {
  const pairs = await page.evaluate(() => {
    const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const css = (selector, property) => getComputedStyle(document.querySelector(selector))[property];
    return [
      ['pen on paper', token('--pen'), token('--paper')],
      ['pencil on paper', token('--pencil'), token('--paper')],
      ['ink on the panel', token('--ink'), token('--sheet')],
      ['muted on the panel', token('--muted'), token('--sheet')],
      ['pencil on the panel', token('--pencil'), token('--sheet')],
      ['pen on the panel', token('--pen'), token('--sheet')],
      ['an error on the panel', token('--danger'), token('--sheet')],
      ['the big button', css('#sheetAction', 'color'), css('#sheetAction', 'backgroundColor')],
      ['Delete', '#ffffff', token('--danger')],
      ['Delete, about to go', '#ffffff', token('--danger-armed')],
      ['the message', css('#toast', 'color'), css('#toast', 'backgroundColor')],
      ['Undo in the message', css('#toastUndo', 'color'), css('#toast', 'backgroundColor')],
    ];
  });

  const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const rgb = (color) => {
    const hex = color.match(/^#([0-9a-f]{6})$/i);
    const parts = hex ? hex[1].match(/../g).map((h) => parseInt(h, 16)) : color.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    return parts.map((v) => channel(v / 255));
  };
  const luminance = (color) => {
    const [r, g, b] = rgb(color);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  const tooLow = pairs.filter(([, fg, bg]) => contrast(fg, bg) < 4.5).map(([name, fg, bg]) => `${name}: ${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)} : 1`);
  expect(tooLow).toEqual([]);
});
