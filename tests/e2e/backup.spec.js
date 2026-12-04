/** The notebook is kept in the browser, and moves between browsers as a backup: a file, or pasted text. */
import { readFileSync } from 'node:fs';
import { test, expect, RULES } from './fixtures.js';
import { EXAMPLE_TODAY, actionButton, bringBack, lastDay, logLine, openApp, openSettings, openTab, otherButton, sheet, toast } from './app.js';

const MY_DAY = [...EXAMPLE_TODAY, 'Egg'];

/** Logs an egg, so a notebook can be told apart from the example one. */
async function writeMyDay(page) {
  await logLine(page, { typed: 'egg', name: 'Egg' });
  expect(await lastDay(page)).toEqual(MY_DAY);
}

/** Saves a copy from settings and returns the saved file's path. */
async function exportBackup(page, testInfo) {
  await openSettings(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'save a copy' }).click()]);
  expect(download.suggestedFilename()).toBe('meal-notebook-2026-12-04.json');
  await expect(toast(page)).toHaveText(/Saved meal-notebook-2026-12-04\.json/);
  const path = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return path;
}

/** A browser of its own, with its own storage: the example notebook again. */
async function freshBrowser(page) {
  await page.evaluate(() => localStorage.clear());
  await openApp(page);
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
}

test('the notebook is still there after a reload', async ({ page }) => {
  await openApp(page);
  await writeMyDay(page);
  await page.reload();
  await expect.poll(() => lastDay(page)).toEqual(MY_DAY);
});

test('save a copy to a file, bring it back in another browser: the same notebook', async ({ page, browser, watched }, testInfo) => {
  await openApp(page);
  await writeMyDay(page);
  const file = await exportBackup(page, testInfo);
  const backup = JSON.parse(readFileSync(file, 'utf8'));
  expect(backup.app).toBe('meal-notebook');
  expect(backup.version).toBe(1);
  expect(backup.lines.slice(-4).map((l) => l.name)).toEqual(MY_DAY);
  expect(backup.foods).toHaveLength(17);

  const other = await watched(await browser.newPage()); // a browser of its own: its own storage
  await other.goto('/index.html');
  expect(await lastDay(other)).toEqual(EXAMPLE_TODAY);
  await openSettings(other);
  await other.locator('#importFile').setInputFiles(file);
  await expect(other.locator('#sheetInfo')).toContainText('meal-notebook-2026-12-04.json');
  await expect(other.locator('#sheetInfo')).toContainText('17 foods, 2 recipes, 3 meals, 2 days, 3 weights');
  await expect(other.locator('#sheetInfo')).toContainText('This replaces everything in the notebook on this phone.');
  await expect(actionButton(other)).toHaveText('Replace my notebook');
  await actionButton(other).click();
  await expect(toast(other)).toContainText('Notebook replaced');
  await openTab(other, 'notebook');
  await expect.poll(() => lastDay(other)).toEqual(MY_DAY);
});

test('bring a copy back from a file: the file picker opens; a file that is not a backup is refused', async ({ page }) => {
  await openApp(page);
  const chooser = await bringBack(page, 'file');
  await chooser.setFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{ "notes": ["oats"] }') });
  await expect(toast(page)).toContainText('That is not a Meal Notebook backup');
  await expect(sheet(page)).not.toHaveClass(/is-open/);
  await openTab(page, 'notebook');
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
});

test('a backup of the fitness notebook is refused, and says where it goes', RULES, async ({ page }) => {
  await openApp(page);
  await openSettings(page);
  const fitness = JSON.stringify({ app: 'fitness-notebook', version: 1, unit: 'kg', machines: [], plans: [], lines: [] });
  await page.locator('#importFile').setInputFiles({ name: 'fitness-notebook-2026-11-23.json', mimeType: 'application/json', buffer: Buffer.from(fitness) });
  await expect(toast(page)).toContainText('That is a Fitness Notebook backup: bring it back there');
  await expect(sheet(page)).not.toHaveClass(/is-open/);
});

test('Cancel on the import panels changes nothing', async ({ page }, testInfo) => {
  await openApp(page);
  await writeMyDay(page);
  const file = await exportBackup(page, testInfo);
  await freshBrowser(page);
  await openSettings(page);

  // The question after a file: Cancel.
  await page.locator('#importFile').setInputFiles(file);
  await expect(actionButton(page)).toHaveText('Replace my notebook');
  await expect(otherButton(page)).toHaveText('Cancel');
  await otherButton(page).click();
  await expect(sheet(page)).not.toHaveClass(/is-open/);

  // The panel to paste a backup in: Cancel, with a backup in it.
  await bringBack(page, 'text');
  await page.getByRole('textbox', { name: 'Text of a backup' }).fill(readFileSync(file, 'utf8'));
  await expect(otherButton(page)).toHaveText('Cancel');
  await otherButton(page).click();
  await expect(sheet(page)).not.toHaveClass(/is-open/);

  await openTab(page, 'notebook');
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
});

test('Undo after bringing a copy back puts the old notebook back', async ({ page }, testInfo) => {
  await openApp(page);
  await writeMyDay(page);
  const file = await exportBackup(page, testInfo);
  await freshBrowser(page);

  await openSettings(page);
  await page.locator('#importFile').setInputFiles(file);
  await actionButton(page).click();
  await openTab(page, 'notebook');
  await expect.poll(() => lastDay(page)).toEqual(MY_DAY);
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => lastDay(page)).toEqual(EXAMPLE_TODAY);
});

test('bring a copy back from pasted text', RULES, async ({ page }, testInfo) => {
  await openApp(page);
  await writeMyDay(page);
  const text = readFileSync(await exportBackup(page, testInfo), 'utf8');
  await freshBrowser(page);

  await bringBack(page, 'text');
  await page.getByRole('textbox', { name: 'Text of a backup' }).fill(text);
  await expect(actionButton(page)).toHaveText('Check the text');
  await actionButton(page).click();
  await expect(page.locator('#sheetInfo')).toContainText('Pasted text');
  await expect(actionButton(page)).toHaveText('Replace my notebook');
  await actionButton(page).click();
  await openTab(page, 'notebook');
  await expect.poll(() => lastDay(page)).toEqual(MY_DAY);
});

test('text that is not a backup: the panel says so, keeps the text and changes nothing', RULES, async ({ page }) => {
  await openApp(page);
  await bringBack(page, 'text');
  const area = page.getByRole('textbox', { name: 'Text of a backup' });
  await area.fill('my shopping list');
  await actionButton(page).click();
  await expect(page.locator('#sheetError')).toHaveText('That is not a backup');
  await expect(area).toHaveValue('my shopping list');
  await expect(sheet(page)).toHaveClass(/is-open/);

  await area.fill('');
  await actionButton(page).click();
  await expect(page.locator('#sheetError')).toHaveText('There is nothing to bring back');

  await page.keyboard.press('Escape');
  await openTab(page, 'notebook');
  expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
});

test('two tabs: a change in one shows up in the other', async ({ page, newTab }) => {
  await openApp(page);
  const other = await newTab();
  await other.goto('/index.html');
  await writeMyDay(page);
  await expect.poll(() => lastDay(other)).toEqual(MY_DAY);

  // Settings too: the goal changed in one tab is the goal in the other.
  await openSettings(other);
  await openSettings(page);
  await page.getByRole('button', { name: '50 kcal more' }).click();
  await expect(other.locator('#goalValue')).toHaveText('2 250');
});

test('a tab with a panel open is not pulled from under it; a reload shows the change', RULES, async ({ page, newTab }) => {
  await openApp(page);
  const other = await newTab();
  await other.goto('/index.html');
  await other.getByRole('button', { name: 'tap to add a line' }).click();
  await expect(other.locator('#sheet')).toHaveClass(/is-open/);
  await writeMyDay(page);
  await other.waitForTimeout(300);
  expect(await lastDay(other)).toEqual(EXAMPLE_TODAY); // the panel is still open: no change under it
  await other.keyboard.press('Escape');
  await other.reload();
  await expect.poll(() => lastDay(other)).toEqual(MY_DAY);
});

/* ---- Pasting without the keyboard ---- */

test('the panel to paste a copy in has a Paste from clipboard button, so no keyboard is needed', async ({ page }) => {
  await openApp(page);
  await bringBack(page, 'text');
  await expect(page.getByRole('button', { name: 'Paste from clipboard' })).toBeVisible();
});

test.describe('the clipboard', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'only Chromium lets a test give clipboard permission');

  test('Paste from clipboard fills the field; the backup then comes back', async ({ page, browser, watched }, testInfo) => {
    await openApp(page);
    await writeMyDay(page);
    const text = readFileSync(await exportBackup(page, testInfo), 'utf8');

    const fresh = await browser.newContext({ ...testInfo.project.use, permissions: ['clipboard-read', 'clipboard-write'] });
    const other = await watched(await fresh.newPage());
    await openApp(other);
    await bringBack(other, 'text');
    await other.evaluate((t) => navigator.clipboard.writeText(t), text);
    await other.getByRole('button', { name: 'Paste from clipboard' }).click();
    await expect(other.getByRole('textbox', { name: 'Text of a backup' })).toHaveValue(text);

    await actionButton(other).click(); // Check the text
    await actionButton(other).click(); // Replace my notebook
    await openTab(other, 'notebook');
    await expect.poll(() => lastDay(other)).toEqual(MY_DAY);
  });

  test('a clipboard the browser will not read: the panel says what to do instead', async ({ page }) => {
    await openApp(page);
    await bringBack(page, 'text'); // no permission given
    await page.getByRole('button', { name: 'Paste from clipboard' }).click();
    await expect(page.locator('#sheetError')).toHaveText('The clipboard could not be read. Hold the field and choose Paste.');
    await expect(sheet(page)).toHaveClass(/is-open/);
  });
});
