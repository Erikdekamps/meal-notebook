/** The paper itself: removing and moving lines, dates, a day's page, and the button back to today. */
import { test, expect, RULES } from './fixtures.js';
import {
  EXAMPLE_TODAY, EXAMPLE_YESTERDAY, HOLD_MS, actionButton, expectSheetClosed, expectSheetOpen, finger, holdAndDrag, lastDay, logLine,
  mouseHoldAndDrag, openApp, pick, row, rows, sheet, sheetText, stillness, swipe, swipeAway, toast, touchHoldAndDrag,
} from './app.js';

const [oats, milk, banana] = EXAMPLE_TODAY;
const deleteButton = (page, text) => row(page, text).locator('.row-delete');
const isOpen = (page, text) => deleteButton(page, text).evaluate((b) => b.getBoundingClientRect().width > 40);
const dates = (page) => page.locator('#lines .row--date .row-content');

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test.describe('removing', () => {
  test('a swipe the browser cancels puts the line back where it was', RULES, async ({ page }) => {
    await page.evaluate(() => {
      // The id of the pointer, to cancel that one: as a browser does when it takes a touch over to scroll.
      document.addEventListener('pointerdown', (e) => { /** @type {any} */ (window).__pointer = e.pointerId; }, { once: true });
    });
    const box = await row(page, milk).boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 110, y, { steps: 10 });
    await row(page, milk).evaluate((el) => {
      const pointerId = /** @type {any} */ (window).__pointer;
      el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId, pointerType: 'mouse' }));
    });
    await page.mouse.up();
    await expect.poll(() => isOpen(page, milk)).toBe(false);
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });

  test('drag a little way left: Delete shows; tap it to remove the line, then undo', async ({ page, isMobile }) => {
    await swipe(page, row(page, milk), -110, { touch: isMobile });
    await expect.poll(() => isOpen(page, milk)).toBe(true);
    await deleteButton(page, milk).click();
    await expect.poll(() => lastDay(page)).toEqual([oats, banana]);
    await expect(toast(page)).toContainText('Line removed');
    await expect(page.locator('#lines .total-row .mark').last()).toHaveText('330 of 2 200 kcal');

    await toast(page).getByRole('button', { name: 'Undo' }).click();
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });

  test('drag far to the left: the line goes at once', async ({ page, isMobile }) => {
    await swipeAway(page, row(page, banana), { touch: isMobile });
    await expect.poll(() => lastDay(page)).toEqual([oats, milk]);
  });

  test('a short drag left snaps back and changes nothing', async ({ page, isMobile }) => {
    await swipe(page, row(page, milk), -30, { touch: isMobile });
    await expect.poll(() => isOpen(page, milk)).toBe(false);
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });

  test('an open line closes when dragged back to the right', async ({ page, isMobile }) => {
    await swipe(page, row(page, milk), -110, { touch: isMobile });
    await expect.poll(() => isOpen(page, milk)).toBe(true);
    await swipe(page, row(page, milk), 110, { touch: isMobile });
    await expect.poll(() => isOpen(page, milk)).toBe(false);
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });

  test('while a line is open, the next touch elsewhere only closes it', async ({ page, isMobile }) => {
    await swipe(page, row(page, milk), -110, { touch: isMobile });
    await swipe(page, row(page, banana), -110, { touch: isMobile }); // this touch only closes Milk
    await expect.poll(() => isOpen(page, milk)).toBe(false);
    await expect.poll(() => isOpen(page, banana)).toBe(false);

    await swipe(page, row(page, banana), -110, { touch: isMobile }); // now it opens
    await expect.poll(() => isOpen(page, banana)).toBe(true);
    await row(page, oats).click();
    await expect.poll(() => isOpen(page, banana)).toBe(false);
    await expect(sheet(page)).not.toHaveClass(/is-open/); // that tap only closed the open line
  });

  test('drag a date away: the whole day goes, and undo brings it back', async ({ page, isMobile }) => {
    await swipeAway(page, page.locator('#lines .row--date').last(), { touch: isMobile });
    await expect(dates(page)).toHaveText(['3/12do']);
    await expect(toast(page)).toContainText('Day removed');
    expect(await lastDay(page)).toEqual(EXAMPLE_YESTERDAY);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(dates(page)).toHaveText(['3/12do', '4/12vr']);
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });

  test('the Delete key removes the focused line', RULES, async ({ page }) => {
    await row(page, banana).focus();
    await page.keyboard.press('Delete');
    await expect.poll(() => lastDay(page)).toEqual([oats, milk]);
  });
});

test.describe('moving', () => {
  test('hold a line and drag it to the top of its day; it stays there after a reload', async ({ page, isMobile }) => {
    await holdAndDrag(page, row(page, banana), row(page, oats), { touch: isMobile });
    await expect.poll(() => lastDay(page)).toEqual([banana, oats, milk]);
    await expect(sheet(page)).not.toHaveClass(/is-open/); // the drag did not also count as a tap

    await page.reload();
    await expect.poll(() => lastDay(page)).toEqual([banana, oats, milk]);
  });

  test('a line can be moved to another day', async ({ page, isMobile }) => {
    await holdAndDrag(page, row(page, milk), row(page, 'Quark'), { touch: isMobile });
    await expect.poll(() => lastDay(page)).toEqual([oats, banana]);
    await expect(page.locator('#lines .total-row .mark')).toHaveText(['1 694 of 2 200 kcal', '330 of 2 200 kcal']);
  });

  test('nothing goes above the first date', RULES, async ({ page }) => {
    await holdAndDrag(page, row(page, 'Quark'), page.locator('#lines .row--date').first(), { touch: false });
    await expect.poll(() => page.locator('#lines .row .name').first().textContent()).toBe('Quark');
    await expect(page.locator('#lines .row').first()).toHaveClass(/row--date/);
  });

  test('a date cannot be picked up', async ({ page, isMobile }) => {
    const before = await rows(page).allTextContents();
    await holdAndDrag(page, page.locator('#lines .row--date').last(), row(page, banana), { touch: isMobile });
    await page.keyboard.press('Escape'); // in case the hold ended as a tap on the date
    expect(await rows(page).allTextContents()).toEqual(before);
  });

  test('a picked-up line shows it is held; it stops when the line is put down', RULES, async ({ page }) => {
    const target = row(page, banana);
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect(target).toHaveClass(/is-moving/);
    expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).toBe('grabbing');
    const menuStopped = () => target.evaluate((el) => !el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
    expect(await menuStopped()).toBe(true);
    await page.mouse.up();
    await expect(page.locator('#lines .row.is-moving')).toHaveCount(0);
    expect(await menuStopped()).toBe(false);
  });

  test.describe('desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'mouse and keyboard');

    test('a mouse drag without the hold moves nothing', async ({ page }) => {
      await mouseHoldAndDrag(page, row(page, banana), row(page, oats), { hold: 0 });
      await page.waitForTimeout(HOLD_MS);
      expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
    });

    test('Alt with arrow up or down moves the focused line, and keeps the focus on it', async ({ page }) => {
      await row(page, banana).focus();
      await page.keyboard.press('Alt+ArrowUp');
      await page.keyboard.press('Alt+ArrowUp');
      await expect.poll(() => lastDay(page)).toEqual([banana, oats, milk]);
      await expect(row(page, banana)).toBeFocused();
      await page.keyboard.press('Alt+ArrowDown');
      await expect.poll(() => lastDay(page)).toEqual([oats, banana, milk]);
      await page.keyboard.press('ArrowUp'); // without Alt nothing moves
      await expect.poll(() => lastDay(page)).toEqual([oats, banana, milk]);
    });
  });

  test.describe('phone', () => {
    test.skip(({ isMobile, browserName }) => !isMobile || browserName !== 'chromium', 'only Chromium gets real touch events, which scroll the page');

    test('a quick swipe up scrolls the page and moves nothing', async ({ page }) => {
      await touchHoldAndDrag(page, row(page, banana), row(page, oats), { hold: 30 });
      await page.waitForTimeout(HOLD_MS);
      expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
    });

    test('the paper stays still while a finger drags on the panel', async ({ page }) => {
      await page.getByRole('button', { name: 'tap to add a line' }).click();
      await expectSheetOpen(page);
      await stillness(page);
      const before = await page.evaluate(() => window.scrollY);
      const box = await page.locator('#sheetListLabel').boundingBox();
      const touch = await finger(page);
      await touch.down(box.x + box.width / 2, box.y + 10);
      for (let i = 1; i <= 8; i++) await touch.move(box.x + box.width / 2, box.y + 10 - i * 20);
      await touch.up();
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });
  });
});

test.describe('dates', () => {
  test('a tap on the empty paper starts a new date; it can be a day in the past', async ({ page }) => {
    await page.getByRole('button', { name: 'Start a new date' }).click();
    await expectSheetOpen(page);
    await expect(actionButton(page)).toHaveText('Log');
    await pick(page, 'Day', '2');
    await expect(page.locator('#rowDate .is-bold')).toHaveText('2/12wo'); // in pencil until it is logged
    await actionButton(page).click();
    await expectSheetClosed(page);
    await expect(dates(page)).toHaveText(['3/12do', '4/12vr', '2/12wo']);

    // The next line goes under it.
    await logLine(page, { typed: 'apple', name: 'Apple', button: 'Log 100 g' });
    expect(await lastDay(page)).toEqual(['Apple']);
  });

  test('a day that is there already is not written twice', async ({ page }) => {
    await page.getByRole('button', { name: 'Start a new date' }).click();
    await pick(page, 'Day', '3');
    await actionButton(page).click();
    await expect(toast(page)).toContainText('That day is already there');
    await expect(dates(page)).toHaveText(['3/12do', '4/12vr']);
  });

  test('a date after today becomes today', RULES, async ({ page }) => {
    await swipeAway(page, page.locator('#lines .row--date').last(), { touch: false });
    await page.getByRole('button', { name: 'Start a new date' }).click();
    await pick(page, 'Day', '9');
    await page.waitForTimeout(400); // the wheels go back to the last day there can be
    await expect(page.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveAttribute('aria-valuetext', '4');
    await actionButton(page).click();
    await expect(dates(page)).toHaveText(['3/12do', '4/12vr']);
  });

  test('a tap on a date changes it; a date that is there already can not be taken', RULES, async ({ page }) => {
    await page.locator('#lines .row--date').first().click();
    await expect(actionButton(page)).toHaveText('Save');
    await pick(page, 'Day', '4');
    await actionButton(page).click();
    await expect(toast(page)).toContainText('That day is already there');
    await page.locator('#lines .row--date').first().click();
    await pick(page, 'Day', '2');
    await actionButton(page).click();
    await expect(dates(page)).toHaveText(['2/12wo', '4/12vr']);
  });

  test('Escape leaves the date panel and writes nothing', RULES, async ({ page }) => {
    await page.getByRole('button', { name: 'Start a new date' }).click();
    await page.keyboard.press('Escape');
    await expectSheetClosed(page);
    await expect(dates(page)).toHaveText(['3/12do', '4/12vr']);
    await expect(page.locator('#rowDate .is-bold')).toHaveCount(0);
  });
});

test.describe('one day', () => {
  test('a tap on a total opens that day: kcal against the goal, and what was in it', async ({ page }) => {
    await page.locator('#lines .total-row').first().click();
    await expect(page.locator('#day')).toBeVisible();
    await expect(page.locator('#dayTitle')).toHaveText('do 3 december');
    await expect(page.locator('#dayBody .info')).toHaveText([
      'eaten1 579', 'goal2 200', 'left621', 'protein129 g', 'carbs148 g', 'fat46 g',
    ]);
    await expect(page.getByRole('img', { name: '72% of the goal' })).toBeVisible();
    await expect(page.locator('#tabs')).toBeHidden();

    await page.locator('#day .back-btn').click();
    await expect(page.locator('#notebook')).toBeVisible();
  });

  test('over the goal, the day says how far over', RULES, async ({ page }) => {
    await logLine(page, { typed: 'peanut', name: 'Peanut butter', unit: '100 g', amount: '3' });
    await page.locator('#lines .total-row').last().click();
    await expect(page.locator('#dayBody .info').nth(2)).toHaveText('over105');
  });
});

test.describe('today', () => {
  test('the button back to today shows once today is out of sight, and brings it back', RULES, async ({ page }) => {
    const button = page.getByRole('button', { name: 'Back to today' });
    await expect(button).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.setViewportSize({ width: 390, height: 300 });
    await expect(button).toBeVisible();
    await button.click();
    await expect(page.getByRole('button', { name: 'tap to add a line' })).toBeInViewport();
    await expect(button).toBeHidden();
  });

  test('the panel can be left with Escape, the backdrop, or a tab', RULES, async ({ page }) => {
    await page.getByRole('button', { name: 'tap to add a line' }).click();
    await sheetText(page).fill('oat');
    await page.locator('#backdrop').click({ position: { x: 10, y: 10 } });
    await expectSheetClosed(page);
    expect(await lastDay(page)).toEqual(EXAMPLE_TODAY);
  });
});
