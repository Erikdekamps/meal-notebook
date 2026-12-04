# Design screens

Screenshots of the app, one per screen, in the order you meet them. Every screen is 390 × 844 (iPhone 13), taken at 2×.

They are pictures of the real `index.html`, so they show what is built. A new notebook has 17 example foods, 2 recipes, 3 meals and two example days. The numbers and dates are examples: "today" is 4/12. Screens 15, 16 and 17 use a made-up autumn: October and November logged, and a weight about once a week since 1 September.

At the top right of every main screen are four tabs: the notebook, the food list, statistics, settings. The open one is underlined. They stay while the screen scrolls; a page below a tab (one day, all foods, one food, a recipe, a meal, the weight page) has a back arrow instead.

Pen is for what has been logged. Pencil is for hints, totals, and a line that is still being picked.

| Tab | Screen | What it shows |
| --- | --- | --- |
| Notebook | [01-today.png](01-today.png) | Bottom of the page: yesterday and today, each food line with its kcal, the day total against the goal in pencil, and "tap to add a line" |
| Notebook | [02-add-a-line.png](02-add-a-line.png) | The panel: food, recipe or meal, a field to type in, and the foods logged last with their last amount |
| Notebook | [03-type-to-find.png](03-type-to-find.png) | "br" typed: the foods with a word that starts with it, the letters in bold, kcal per 100 g. The link writes "br" as a line of your own |
| Notebook | [04-set-the-amount.png](04-set-the-amount.png) | Bread picked: the amount and unit wheels on 2 and piece. The line and the new total show in pencil. "Log 2 pieces" |
| Notebook | [05-log-a-recipe.png](05-log-a-recipe.png) | On recipe, Chili con carne picked: the unit is portion, the amount starts on 1. "Log 1 portion" |
| Notebook | [06-log-a-meal.png](06-log-a-meal.png) | On meal, Breakfast oats picked: its four lines in pencil, no wheels. Tap one to change its amount, drag it left to leave it out. "Log all 4" |
| Notebook | [07-change-a-line.png](07-change-a-line.png) | Tap a line: Milk 250 g opens on 2½ × 100 g; turned to 3, the line reads 300 g in pencil. "Save 300 g". Drag a line left to delete it |
| Notebook | [08-one-day.png](08-one-day.png) | Tap a day total: kcal eaten, the goal, what is left, a bar of eaten against the goal; then protein, carbs and fat |
| Food list | [09-food-list.png](09-food-list.png) | Recipes with kcal per portion, meals with their number of lines, the row to all foods. Each part has its own "tap here to add" |
| Food list | [10-foods.png](10-foods.png) | All foods A to Z with kcal per 100 g, a row to find one by typing, and "tap here to add a food" |
| Food list | [11-one-food.png](11-one-food.png) | One food: per 1 g or 100 g (the one set is circled), kcal, protein, carbs, fat, one piece in grams. Tap a row to change it. Then where it is used |
| Food list | [12-type-a-number.png](12-type-a-number.png) | A number being typed, on the line. Per 1 g: each row has its per 100 g check in pencil, which follows the typing. Enter saves, Escape leaves it |
| Food list | [13-one-recipe.png](13-one-recipe.png) | What goes in, in grams or pieces; − and + for the portions it makes; then one portion and the whole recipe in kcal |
| Food list | [14-one-meal.png](14-one-meal.png) | The foods and recipes in it, with their usual amount and kcal, the total, and how many lines it writes |
| Statistics | [15-month.png](15-month.png) | An older month: a bar a day against the dashed goal, arrows both ways; the average, the days logged and the days at or under the goal; the newest weight |
| Statistics | [16-weight.png](16-weight.png) | The weight page: the chart over 3 months, a year or all; where it started and how it changed; every weight, newest first, with its change |
| Statistics | [17-log-weight.png](17-log-weight.png) | "tap to add a weight": a kg wheel and a tenths wheel, starting on the last weight. Today's row follows them in pencil; the page scrolls so it stays above the panel. "Log 82.4 kg" |
| Settings | [18-settings.png](18-settings.png) | Each setting changes in place, with a tap: the text size, the daily goal (− and +), the steps of the gram wheel, whether a day shows protein, carbs and fat. Then backup |

The panels to save a copy and to bring one back work as in the fitness notebook, so they have no screen of their own here.

## Look

- Paper `#e8d3bc`, ruled lines `#5a5048`, one line every 44 px (52 px with large text), stopping 20 px short of both edges.
- Pen `#1d3a8a`, pencil `#4d535c`, handwriting font Caveat at 27 px (23 px small, 32 px large).
- The panel `#f6ecdf`, its text in the phone's own font. The big button is pen with white text.
