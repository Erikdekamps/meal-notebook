# Meal Notebook

A food log that looks and feels like a paper notebook. The whole app is `index.html` plus its font in `fonts/`. Your notebook is saved in the browser.

## Use it

Open `index.html` in a browser, or the GitHub Pages site.

## Test it

```sh
npm test                # unit tests (Node 22, nothing to install)
npm ci                  # once, for the checks below
npm run lint            # ESLint: index.html and the tests
npm run types           # type check: the app in index.html, the tests and the tools
npm run test:e2e        # browser tests: Chrome and Safari, desktop and phone, WCAG 2.2 AA
npm run test:crap       # CRAP score, 5 at most per function
npm run test:mutation   # mutation testing, min 95%
npm run test:all        # all of the above
```

Logic lives in `<script data-testable>` blocks of `index.html`; only those are unit and mutation tested. What a screen decides (which key does what, what a button says) is in the `decide` block, so it is tested there too; the page blocks only draw. Known harmless mutants are listed in `tests/mutation/known-survivors.json`.

`overrides` in `package.json` force fixed versions of `qs`, `minimatch` and `glob`. Stryker 10.1.1 still asks for older ones with known security flaws, so Dependabot can not update them. Remove the overrides once a new Stryker asks for fixed versions itself.

## Foods

There is no built-in food list. A new notebook starts with 17 example foods, 2 recipes, 3 meals, two example days and three weights. "remove the example lines" in settings takes them away, but not what you changed or used.

- A food has kcal, protein, carbs and fat per 100 g, or per 1 g. It can have the grams of one piece, so it can be logged in pieces.
- A recipe is foods and the number of portions it makes. It is logged in portions.
- A meal is foods and recipes you often eat together. Logging it writes a line for each.

A line keeps its own numbers: changing a food later does not change the days already logged.

Raw and cooked are not the same food: 100 g of dry rice is about 350 kcal, cooked rice about 130. So the example rice is called "Rice, dry". Pick one for each food, say which in its name, and stick to it.

## Weight

Weight is not in the notebook. It has its own page under statistics: one weight a day, a chart over 3 months, a year or all, and every weight with its change.

The design of every screen is in `design/`.
