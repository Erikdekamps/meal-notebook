/**
 * Helpers that use the app the way a person does: tap, type, hold, drag, turn a wheel.
 * The tests read like steps; the how lives here.
 */
import { expect } from './fixtures.js';

export const SETTLE_MS = 250; // a bit longer than a wheel takes to settle (160 ms)
export const HOLD_MS = 600; // a bit longer than the app's HOLD_MS (450), so a hold is a hold

/** The example notebook as the app starts it: yesterday (3/12) and today (4/12, a Friday). */
export const EXAMPLE_YESTERDAY = ['Oats', 'Milk', 'Chili con carne', 'Chicken & rice', 'Quark'];
export const EXAMPLE_TODAY = ['Oats', 'Milk', 'Banana'];

export async function openApp(page) {
  await page.goto('/index.html');
  await expect(page.locator('#rowDate .add-btn')).toBeAttached(); // the notebook is drawn, also when it is empty
}

/** The app object on the page, for a look at what it holds. */
export const appData = (page) => page.evaluate(() => /** @type {any} */ (window).MN.app.app.notebook.data);

export const sheet = (page) => page.locator('#sheet');
export const actionButton = (page) => page.locator('#sheetAction');
export const otherButton = (page) => page.locator('#sheetCancel');
export const sheetText = (page) => page.locator('#sheetText');
export const options = (page) => page.locator('#sheetList [role="option"]');
export const caption = (page) => page.locator('#sheetCaption');
export const kindButton = (page, kind) => page.locator(`#sheetKinds [data-kind="${kind}"]`);
export const toast = (page) => page.locator('#toast');

export async function expectSheetOpen(page) {
  await expect(sheet(page)).toHaveClass(/is-open/);
}

export async function expectSheetClosed(page) {
  await expect(sheet(page)).not.toHaveClass(/is-open/);
}

/** Waits until nothing slides or fades any more, so a place measured on the screen is where things stay. */
export const stillness = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

export const rows = (page) => page.locator('#lines .row');
/** The last line on the paper with this text. */
export const row = (page, text) => page.locator('#lines .row').filter({ hasText: text }).last();

/** What each line of the last day says: the food's name, or the text. */
export function lastDay(page) {
  return page.locator('#lines').evaluate((lines) => {
    const all = [...lines.querySelectorAll('.row')];
    const date = all.findLastIndex((r) => r.classList.contains('row--date'));
    return all.slice(date + 1).map((r) => (r.querySelector('.name') || r.querySelector('.row-content')).textContent.trim());
  });
}

/** The pencil total under the last day, such as "445 of 2 200 kcal". */
export const lastTotal = (page) => page.locator('#lines .total-row .mark').last();

/** The text of a line's amount, such as "250 g" or "× 2". */
export const amountOf = (rowLocator) => rowLocator.locator('.nums');

/**
 * Turns a wheel (found by its label) to an item, with the keys, like a keyboard user:
 * Page Down or Page Up while it is 5 items or more away, then the arrows.
 */
export async function pick(page, label, value) {
  const wheel = page.getByRole('spinbutton', { name: label, exact: true });
  const items = await wheel.locator('.wheel-item').allTextContents();
  const target = items.indexOf(value);
  if (target === -1) throw new Error(`The ${label} wheel has no "${value}": ${items.join(', ')}`);
  await wheel.focus();
  for (let i = 0; i < items.length; i++) {
    const now = Number(await wheel.getAttribute('aria-valuenow'));
    if (now === target) break;
    const far = Math.abs(target - now) >= 5;
    const key = now < target ? (far ? 'PageDown' : 'ArrowDown') : far ? 'PageUp' : 'ArrowUp';
    await pressUntilItMoves(wheel, key, now);
  }
  await expect(wheel).toHaveAttribute('aria-valuetext', value);
  // A wheel settles 160 ms after it stops, and that can change the others (the amount follows the unit):
  // wait for it, as a person would, before turning the next wheel.
  await page.waitForTimeout(SETTLE_MS);
}

/**
 * Presses a key on a wheel and waits for it to move. The wheel reports a key at once, so no move means
 * the press was lost: WebKit's scroll snapping sometimes puts the wheel straight back. Then press again.
 */
async function pressUntilItMoves(wheel, key, from) {
  for (let attempt = 1; ; attempt++) {
    await wheel.press(key);
    try {
      await expect(wheel).not.toHaveAttribute('aria-valuenow', String(from), { timeout: 1000 });
      return;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}

/** Waits until a wheel shows a value. */
export const expectWheel = (page, label, value) =>
  expect(page.getByRole('spinbutton', { name: label, exact: true })).toHaveAttribute('aria-valuetext', value);

/* ---- The panel that logs a line ---- */

/** Taps "tap to add a line" and waits for the panel. */
export async function openAddLine(page) {
  await page.getByRole('button', { name: 'tap to add a line' }).click();
  await expectSheetOpen(page);
}

/** Finds a food, recipe or meal by typing, and picks the option with this exact name. */
export async function find(page, kind, typed, name = typed) {
  if (kind !== 'food') await kindButton(page, kind).click();
  await sheetText(page).fill(typed);
  await options(page).filter({ has: page.locator('.option-name').getByText(name, { exact: true }) }).click();
}

/**
 * Logs one food or recipe with the panel that is open: find it, set the wheels, press the big button.
 * `amount` and `unit` as the wheels show them ("1½", "100 g").
 */
export async function logOne(page, { kind = 'food', typed, name = typed, amount, unit, button }) {
  await find(page, kind, typed, name);
  if (unit) await pick(page, 'Unit', unit);
  if (amount) await pick(page, `Amount of ${name}`, amount);
  if (button) await expect(actionButton(page)).toHaveText(button);
  await actionButton(page).click();
}

/** Logs a line from the notebook: opens the panel, logs, closes it with Escape. */
export async function logLine(page, line) {
  await openAddLine(page);
  await logOne(page, line);
  await page.keyboard.press('Escape');
  await expectSheetClosed(page);
}

/* ---- Pointers ---- */

/**
 * Waits until nothing moves, then scrolls the element into view where a finger can reach it:
 * also out from under the title row, which stays at the top of a page and would take the touch.
 */
async function bringIntoReach(locator) {
  await stillness(locator.page()); // a panel that is still closing would take the touch
  await locator.scrollIntoViewIfNeeded();
  const covered = await locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return !el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  });
  if (covered) await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

/** The middle of an element on the screen. `scroll`: bring it into reach first. */
async function middle(locator, scroll = false) {
  if (scroll) await bringIntoReach(locator);
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * After the press: waits until the app has picked the row up (450 ms after the touch), not for a fixed time,
 * which is too short on a busy machine. A row that cannot be picked up (a date) never is: then go on after a while.
 * A hold shorter than HOLD_MS is on purpose too short: that one is just waited out.
 */
async function waitPickedUp(page, from, hold) {
  if (hold < HOLD_MS) {
    await page.waitForTimeout(hold);
    return;
  }
  await from.and(page.locator('.is-moving')).waitFor({ timeout: 2000 }).catch(() => {});
}

/** Mouse: press on a line, hold it still, then drag it onto the place of another line. */
export async function mouseHoldAndDrag(page, from, to, { hold = HOLD_MS } = {}) {
  const a = await middle(from, true); // the row picked up must be on the screen; the place it goes to may be off it
  const b = await middle(to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await waitPickedUp(page, from, hold);
  await page.mouse.move(a.x, b.y, { steps: 12 });
  await page.mouse.up();
}

/**
 * One finger on the screen: down, move, up.
 * Chromium gets real touch events, so the browser also scrolls and cancels the way a phone does.
 * WebKit cannot be sent touch moves by Playwright, so there the finger's pointer events go straight
 * to the page: the app gets the same events, but the browser itself does not scroll.
 */
export async function finger(page) {
  if (realTouch(page)) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
    return {
      down: (x, y) => send('touchStart', { x, y }),
      move: (x, y) => send('touchMove', { x, y }),
      up: async () => {
        await send('touchEnd');
        await cdp.detach();
      },
    };
  }
  let last = { x: 0, y: 0 };
  const fire = (type, x, y) =>
    page.evaluate(([type, x, y]) => {
      // A touch pointer stays with the element it went down on, like a real finger.
      const page = /** @type {any} */ (window); // the finger's element is kept on the page between events
      if (type === 'pointerdown') page.__fingerTarget = document.elementFromPoint(x, y);
      const init = { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true };
      page.__fingerTarget.dispatchEvent(new PointerEvent(type, { ...init, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 }));
    }, [type, x, y]);
  return {
    down: (x, y) => fire('pointerdown', (last = { x, y }).x, y),
    move: (x, y) => fire('pointermove', (last = { x, y }).x, y),
    up: () => fire('pointerup', last.x, last.y),
  };
}

/** Whether this browser gets real touch events (Chromium), so the page scrolls under a finger. */
export const realTouch = (page) => page.context().browser().browserType().name() === 'chromium';

/** Touch: hold a finger still on a line, then drag it onto the place of another line. */
export async function touchHoldAndDrag(page, from, to, { hold = HOLD_MS } = {}) {
  const a = await middle(from, true); // the row picked up must be on the screen; the place it goes to may be off it
  const b = await middle(to);
  const touch = await finger(page);
  await touch.down(a.x, a.y);
  await waitPickedUp(page, from, hold);
  for (let i = 1; i <= 12; i++) {
    await touch.move(a.x, a.y + ((b.y - a.y) * i) / 12);
    await page.waitForTimeout(16);
  }
  await touch.up();
}

/** Hold and drag with what the project has: a finger on the phone (`touch`), else a mouse. */
export const holdAndDrag = (page, from, to, { touch, ...options }) =>
  touch ? touchHoldAndDrag(page, from, to, options) : mouseHoldAndDrag(page, from, to, options);

/** Drags a line sideways by `dx` pixels (negative is left), with a finger or the mouse, without holding first. */
export async function swipe(page, rowLocator, dx, { touch }) {
  await bringIntoReach(rowLocator);
  const box = await rowLocator.boundingBox();
  const y = box.y + box.height / 2;
  // Start in the middle (on an open line the right side is the Delete button), or near the right edge for a long swipe.
  const x = Math.abs(dx) > box.width / 2 ? box.x + box.width - 10 : box.x + box.width / 2;
  if (touch) {
    const f = await finger(page);
    await f.down(x, y);
    for (let i = 1; i <= 10; i++) await f.move(x + (dx * i) / 10, y);
    await f.up();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 10 });
    await page.mouse.up();
  }
}

/** Drags a line most of the way to the left: it goes at once. */
export async function swipeAway(page, rowLocator, { touch }) {
  const { width } = await rowLocator.boundingBox();
  await swipe(page, rowLocator, -Math.round(width * 0.85), { touch });
}

/* ---- Tabs and pages ---- */

/** The tabs at the top, by screen: what each one is called. */
const TAB_NAMES = { notebook: 'Notebook', foodList: 'Food list', stats: 'Statistics', settings: 'Settings' };
export const tab = (page, screen) => page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: TAB_NAMES[screen], exact: true });

/** Taps the tab of a screen: notebook, foodList, stats or settings. */
export async function openTab(page, screen) {
  await tab(page, screen).click();
  await expect(page.locator(`#${screen}`)).toBeVisible();
}

export const openSettings = (page) => openTab(page, 'settings');
export const openFoodList = (page) => openTab(page, 'foodList');

/** Back to a screen with the back arrow of the page that shows. */
export async function backTo(page, screen) {
  await page.locator(`section:not([hidden]) .back-btn[data-back="${screen}"]`).click();
  await expect(page.locator(`#${screen}`)).toBeVisible();
}

/** The food list, then all foods. */
export async function openFoods(page) {
  await openFoodList(page);
  await page.locator('#allFoodsBtn').click();
  await expect(page.locator('#foods')).toBeVisible();
}

/** A food's page: the food list, all foods, then the food. */
export async function openFood(page, name) {
  await openFoods(page);
  await page.locator('#foods .row').filter({ has: page.getByText(name, { exact: true }) }).click();
  await expect(page.locator('#foodTitle')).toHaveText(name);
}

/** A recipe's or a meal's page, from the food list. */
export async function openFromFoodList(page, kind, name) {
  await openFoodList(page);
  await page.locator(`#${kind}List .row`).filter({ has: page.getByText(name, { exact: true }) }).click();
  await expect(page.locator(`#${kind}Title`)).toHaveText(name);
}

/** The statistics tab, then the weight page. */
export async function openWeight(page) {
  await openTab(page, 'stats');
  await page.locator('#statsBody [data-weight]').click();
  await expect(page.locator('#weight')).toBeVisible();
}

/** Settings, "bring a copy back", then the way: 'file' (returns the file picker) or 'text' (the panel to paste in). */
export async function bringBack(page, way) {
  await openSettings(page);
  await page.getByRole('button', { name: 'bring a copy back' }).click();
  await expectSheetOpen(page);
  if (way === 'text') {
    await otherButton(page).click();
    await expect(page.getByRole('textbox', { name: 'Text of a backup' })).toBeVisible();
    return null;
  }
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), actionButton(page).click()]);
  return chooser;
}

/**
 * Starts the app on a notebook of the test's own instead of the example one. Call it before openApp.
 * Only fills an empty browser, so a reload keeps what the test did since.
 */
export async function startWith(page, { foods = [], recipes = [], meals = [], lines = [], weights = [] }) {
  const data = JSON.stringify({ version: 1, foods, recipes, meals, lines, weights });
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('meal-notebook.v1')) localStorage.setItem('meal-notebook.v1', saved);
  }, data);
}

/** Starts the app with these settings (part of { textSize, goalKcal, showMacros, gramStep }). Call it before openApp. */
export async function startWithPrefs(page, prefs) {
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('meal-notebook.prefs.v1')) localStorage.setItem('meal-notebook.prefs.v1', saved);
  }, JSON.stringify(prefs));
}
