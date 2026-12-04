/** The picker wheels: besides the arrow keys, tap an item, or drag the wheel with the mouse or a finger. */
import { test, expect, RULES } from './fixtures.js';
import { expectSheetOpen, finger, openApp, row, stillness } from './app.js';

const amount = (page) => page.getByRole('spinbutton', { name: 'Amount of Oats', exact: true });
const item = (page, text) => amount(page).locator('.wheel-item').filter({ hasText: new RegExp(`^${text}$`) });
const oats = (page) => row(page, 'Oats').locator('.nums');

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await row(page, 'Oats').click(); // today's oats: 60 g, on the unit g
  await expectSheetOpen(page);
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '60');
  await stillness(page); // the panel has slid up: the wheels are where they stay
});

test('tap an item on a wheel to pick it; the line in pencil follows', async ({ page }) => {
  await item(page, '61').click();
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '61');
  await expect(oats(page)).toHaveText('61 g');
  await item(page, '59').click();
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '59');
});

test('the keys: arrows one step, Page Up and Down five, Home and End the ends', RULES, async ({ page }) => {
  await amount(page).focus();
  await page.keyboard.press('ArrowDown');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '61');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '59');
  await page.keyboard.press('PageDown');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '64');
  await page.keyboard.press('PageUp');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '59');
  await page.keyboard.press('Home');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '1');
  await page.keyboard.press('End');
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '999');
  await page.keyboard.press('a'); // not a key of the wheel: nothing happens
  await expect(amount(page)).toHaveAttribute('aria-valuetext', '999');
});

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'a finger scrolls the wheel itself');

  test('drag a wheel up to turn it; letting go on an item does not also tap it', async ({ page }) => {
    const box = await amount(page).boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 72, { steps: 6 }); // two items of 36 px
    await expect(amount(page)).toHaveClass(/is-dragging/);
    await page.mouse.up();
    await expect(amount(page)).not.toHaveClass(/is-dragging/);
    await expect(amount(page)).toHaveAttribute('aria-valuetext', '62');
    await page.waitForTimeout(300); // a tap on the item under the mouse would have turned it on
    await expect(amount(page)).toHaveAttribute('aria-valuetext', '62');
    await expect(oats(page)).toHaveText('62 g');
  });

  test('a press without a drag changes nothing', async ({ page }) => {
    const box = await amount(page).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // the middle item: the picked one
    await expect(amount(page)).toHaveAttribute('aria-valuetext', '60');
  });
});

test.describe('with a finger', () => {
  test.skip(({ isMobile, browserName }) => !isMobile || browserName !== 'chromium', 'only Chromium gets real touch events, which scroll the wheel');

  test('drag a wheel up to turn it; the line in pencil follows', async ({ page }) => {
    const box = await amount(page).boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const touch = await finger(page);
    await touch.down(x, y);
    for (let i = 1; i <= 12; i++) {
      await touch.move(x, y - i * 6); // 72 px: two items of 36 px
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(200); // hold still before letting go, so the wheel does not fly on
    await touch.up();
    await expect(amount(page)).toHaveAttribute('aria-valuetext', '62');
    await expect(oats(page)).toHaveText('62 g');
  });

  test('tap an item to pick it', async ({ page }) => {
    const box = await item(page, '61').boundingBox();
    const touch = await finger(page);
    await touch.down(box.x + box.width / 2, box.y + box.height / 2);
    await touch.up();
    await expect(amount(page)).toHaveAttribute('aria-valuetext', '61');
  });
});
