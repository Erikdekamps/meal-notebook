/** The tabs at the top: notebook, food list, statistics, settings. They stay while you switch and scroll. */
import { test, expect, RULES } from './fixtures.js';
import { openApp, openFood, openWeight, tab } from './app.js';

const SCREENS = [
  ['foodList', 'Food list'],
  ['stats', 'december 2026'],
  ['settings', 'Settings'],
  ['notebook', null],
];
const tabs = (page) => page.getByRole('navigation', { name: 'Pages' });

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('four tabs; a tap on one switches to its screen, and that tab is marked', async ({ page }) => {
  await expect(tabs(page).getByRole('button')).toHaveCount(4);
  // Icons only, so each has a name; in this order.
  expect(await tabs(page).getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))).toEqual(['Notebook', 'Food list', 'Statistics', 'Settings']);
  await expect(tab(page, 'notebook')).toHaveAttribute('aria-current', 'page');
  for (const [screen, title] of SCREENS) {
    await tab(page, screen).click();
    await expect(page.locator(`#${screen}`)).toBeVisible();
    for (const [other] of SCREENS) {
      if (other === screen) await expect(tab(page, other)).toHaveAttribute('aria-current', 'page');
      else await expect(tab(page, other)).not.toHaveAttribute('aria-current', 'page');
    }
    if (title) await expect(page.locator(`#${screen} h1`)).toHaveText(title);
  }
});

test('a tab screen has no back arrow; the tabs stay put while it scrolls', async ({ page }) => {
  for (const [screen] of SCREENS) {
    await tab(page, screen).click();
    await expect(page.locator('section:not([hidden]) .back-btn')).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 500 }); // short, so the notebook scrolls
  await tab(page, 'notebook').click(); // the notebook opens at its bottom
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const before = await tab(page, 'settings').boundingBox();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(tab(page, 'settings')).toBeInViewport();
  expect((await tab(page, 'settings').boundingBox()).y).toBe(before.y);
  await tab(page, 'settings').click();
  await expect(page.locator('#settings')).toBeVisible();
});

test('a page below a tab has a back arrow and no tabs; back is the tab again', async ({ page }) => {
  await openFood(page, 'Oats'); // the food list, all foods, then Oats: two pages down
  await expect(tabs(page)).toBeHidden();
  await page.locator('section:not([hidden]) .back-btn').click();
  await expect(page.locator('#foods')).toBeVisible();
  await expect(tabs(page)).toBeHidden();
  await page.locator('section:not([hidden]) .back-btn').click();
  await expect(page.locator('#foodList')).toBeVisible();
  await expect(tabs(page)).toBeVisible();
  await expect(tab(page, 'foodList')).toHaveAttribute('aria-current', 'page');
});

test("the phone's back goes to the screen before", async ({ page }) => {
  await tab(page, 'stats').click();
  await tab(page, 'settings').click();
  await page.goBack();
  await expect(page.locator('#stats')).toBeVisible();
  await expect(tab(page, 'stats')).toHaveAttribute('aria-current', 'page');

  await openWeight(page);
  await page.goBack();
  await expect(page.locator('#stats')).toBeVisible();
});

test('the notebook keeps its place: back from another tab, it is where it was', RULES, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(120);
  await tab(page, 'settings').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0); // another screen starts at its top
  await tab(page, 'notebook').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(120);
});

test('the title line stays at the top while a page scrolls, and covers what goes under it', async ({ page }) => {
  await openFood(page, 'Oats');
  await page.setViewportSize({ width: 390, height: 400 });
  const title = page.locator('#food .title-row');
  const before = await title.boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await expect(title).toBeInViewport();
  expect((await title.boundingBox()).y).toBe(before.y);
  const covered = await title.evaluate((row) => {
    const box = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint(box.right - 60, box.top + box.height / 2));
  });
  expect(covered).toBe(true);
});
